import { Router } from 'express';
import { and, asc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  bibleBooks,
  bibleChapters,
  bibleStories,
  bibleVerses,
  bibleVersions,
  quizQuestions,
  testaments,
  topics,
  topicVerseMappings,
} from '../db/schema.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import { TOPIC_STUDY_GUIDES } from '../db/topicStudyGuides.ts';
import {
  getChapterVersesFromBundle,
  getSantaliChapterFromBundle,
  hasSantaliBundledBook,
  searchCompleteBibleBundle,
} from '../db/completeBibleData.ts';
import {
  hasServerTranslationSupport,
  isRegionalVersionCode,
  translateChapterVerses,
  type RegionalVersionCode,
} from './regionalBibleTranslator.ts';
import { CAREY_KJV_VERSES_BY_REF } from '../db/seedBooks.ts';

export const bibleRouter = Router();

bibleRouter.use(async (_req, _res, next) => {
  try {
    await ensureDatabaseSeeded();
    next();
  } catch (err) {
    next(err);
  }
});

const hydratingChapterLocks = new Map<number, Promise<void>>();
const regionalHydrationLocks = new Map<
  string,
  Promise<{
    isRegional: boolean;
    available: boolean;
    source: 'bundled' | 'cached' | 'translated' | 'unavailable';
    messageEn?: string;
    messageBn?: string;
  }>
>();

async function ensureChapterVersesHydrated(
  chapter: typeof bibleChapters.$inferSelect,
  book: typeof bibleBooks.$inferSelect,
  allVersions: (typeof bibleVersions.$inferSelect)[]
): Promise<void> {
  const existingLock = hydratingChapterLocks.get(chapter.id);
  if (existingLock) {
    await existingLock;
    return;
  }

  const run = (async () => {
    const bundleCh = getChapterVersesFromBundle(book.bookNumber, chapter.chapterNumber);
    if (!bundleCh || bundleCh.v.length === 0) return;

    const targetVersions = allVersions.filter((v) =>
      ['WEB_BN', 'CAREY', 'KJV'].includes(v.code.toUpperCase())
    );
    const santaliVersion = allVersions.find((v) => v.code.toUpperCase() === 'SANTALI');
    const santaliBundle = getSantaliChapterFromBundle(book.bookNumber, chapter.chapterNumber);
    const santaliMap = santaliBundle ? new Map(santaliBundle) : null;

    if (targetVersions.length === 0 && !santaliVersion) return;

    const existing = await db
      .select({
        versionId: bibleVerses.versionId,
        verseNumber: bibleVerses.verseNumber,
      })
      .from(bibleVerses)
      .where(eq(bibleVerses.chapterId, chapter.id));

    const existingSet = new Set(existing.map((e) => `${e.versionId}:${e.verseNumber}`));
    const expectedStandard = bundleCh.v.length * targetVersions.length;
    const expectedSantali = santaliVersion && santaliBundle ? santaliBundle.length : 0;

    let standardExistingCount = 0;
    for (const tv of targetVersions) {
      for (const [vn] of bundleCh.v) {
        if (existingSet.has(`${tv.id}:${vn}`)) standardExistingCount++;
      }
    }
    let santaliExistingCount = 0;
    if (santaliVersion && santaliBundle) {
      for (const [vn] of santaliBundle) {
        if (existingSet.has(`${santaliVersion.id}:${vn}`)) santaliExistingCount++;
      }
    }

    if (standardExistingCount >= expectedStandard && santaliExistingCount >= expectedSantali) {
      return;
    }

    const refBookName = book.nameEn === 'Psalms' ? 'Psalm' : book.nameEn;
    const rowsToInsert: (typeof bibleVerses.$inferInsert)[] = [];

    for (const ver of targetVersions) {
      const code = ver.code.toUpperCase();
      for (const [vn, webEn, kjvEn, irvBn, ocvBn] of bundleCh.v) {
        if (existingSet.has(`${ver.id}:${vn}`)) continue;
        const reference = `${refBookName} ${chapter.chapterNumber}:${vn}`;
        const careyVariant = code === 'CAREY' ? CAREY_KJV_VERSES_BY_REF[reference] : undefined;

        const textEn =
          code === 'WEB_BN'
            ? webEn
            : code === 'CAREY'
              ? careyVariant?.textEn ?? kjvEn
              : kjvEn;
        const textBn =
          code === 'KJV'
            ? ocvBn
            : code === 'CAREY'
              ? careyVariant?.textBn ?? irvBn
              : irvBn;

        rowsToInsert.push({
          bookId: book.id,
          chapterId: chapter.id,
          versionId: ver.id,
          verseNumber: vn,
          reference,
          textEn,
          textBn,
        });
      }
    }

    // Hydrate bundled CC BY-SA 4.0 Santali verses (Luke & Acts) when available
    if (santaliVersion && santaliMap) {
      for (const [vn, webEn] of bundleCh.v) {
        if (existingSet.has(`${santaliVersion.id}:${vn}`)) continue;
        const satText = santaliMap.get(vn);
        if (!satText) continue;
        rowsToInsert.push({
          bookId: book.id,
          chapterId: chapter.id,
          versionId: santaliVersion.id,
          verseNumber: vn,
          reference: `${refBookName} ${chapter.chapterNumber}:${vn}`,
          textEn: webEn,
          textBn: satText,
        });
      }
    }

    for (let i = 0; i < rowsToInsert.length; i += 500) {
      await db.insert(bibleVerses).values(rowsToInsert.slice(i, i + 500));
    }

    if (chapter.verseCount < bundleCh.v.length) {
      await db
        .update(bibleChapters)
        .set({ verseCount: bundleCh.v.length })
        .where(eq(bibleChapters.id, chapter.id));
    }
  })();

  hydratingChapterLocks.set(chapter.id, run);
  try {
    await run;
  } finally {
    hydratingChapterLocks.delete(chapter.id);
  }
}

async function ensureRegionalChapterHydrated(
  chapter: typeof bibleChapters.$inferSelect,
  book: typeof bibleBooks.$inferSelect,
  targetVersion: typeof bibleVersions.$inferSelect | null
): Promise<{
  isRegional: boolean;
  available: boolean;
  source: 'bundled' | 'cached' | 'translated' | 'unavailable';
  messageEn?: string;
  messageBn?: string;
} | null> {
  if (!targetVersion || !isRegionalVersionCode(targetVersion.code)) {
    return null;
  }

  const versionCode = targetVersion.code.trim().toUpperCase() as RegionalVersionCode;
  const lockKey = `${chapter.id}:${versionCode}`;
  const existingLock = regionalHydrationLocks.get(lockKey);
  if (existingLock) {
    return existingLock;
  }

  const run = (async () => {
    const existingRows = await db
      .select({ verseNumber: bibleVerses.verseNumber })
      .from(bibleVerses)
      .where(
        and(
          eq(bibleVerses.chapterId, chapter.id),
          eq(bibleVerses.versionId, targetVersion.id)
        )
      );

    const bundleCh = getChapterVersesFromBundle(book.bookNumber, chapter.chapterNumber);
    const expectedCount = bundleCh?.v.length ?? 0;

    if (existingRows.length > 0 && (expectedCount === 0 || existingRows.length >= expectedCount)) {
      const hasBundled =
        versionCode === 'SANTALI' &&
        Boolean(getSantaliChapterFromBundle(book.bookNumber, chapter.chapterNumber));
      return {
        isRegional: true,
        available: true,
        source: hasBundled ? ('bundled' as const) : ('cached' as const),
      };
    }

    if (!bundleCh || bundleCh.v.length === 0) {
      return {
        isRegional: true,
        available: false,
        source: 'unavailable' as const,
        messageEn: 'Chapter verses are not yet available for translation.',
        messageBn: 'এই অধ্যায়ের পদসমূহ এখনো অনুবাদের জন্য প্রস্তুত নয়।',
      };
    }

    if (!hasServerTranslationSupport()) {
      return {
        isRegional: true,
        available: false,
        source: 'unavailable' as const,
        messageEn: `On-demand ${targetVersion.nameEn} translation is currently unavailable for this chapter. Showing Bengali & English reference below. (Full Santali Luke & Acts are pre-loaded for offline reading.)`,
        messageBn: `${targetVersion.nameBn} সংস্করণে এই অধ্যায়ের স্বয়ংক্রিয় অনুবাদ সেবা বর্তমানে সক্রিয় নয়, তাই নিচে বাংলা ও English পাঠ প্রদর্শিত হচ্ছে। (সাঁওতালি লূক ও প্রেরিত সম্পূর্ণ অফলাইন পাঠের জন্য প্রস্তুত রয়েছে।)`,
      };
    }

    try {
      const existingSet = new Set(existingRows.map((r) => r.verseNumber));
      const versesToTranslate = bundleCh.v
        .filter(([vn]) => !existingSet.has(vn))
        .map(([vn, webEn, , irvBn]) => ({
          verseNumber: vn,
          textEn: webEn,
          textBn: irvBn,
        }));

      const translated = await translateChapterVerses({
        versionCode,
        bookNameEn: book.nameEn,
        chapterNumber: chapter.chapterNumber,
        verses: versesToTranslate,
      });

      const refBookName = book.nameEn === 'Psalms' ? 'Psalm' : book.nameEn;
      const rowsToInsert: (typeof bibleVerses.$inferInsert)[] = [];
      for (const [vn, webEn] of bundleCh.v) {
        if (existingSet.has(vn)) continue;
        const translatedText = translated.get(vn);
        if (!translatedText) continue;
        rowsToInsert.push({
          bookId: book.id,
          chapterId: chapter.id,
          versionId: targetVersion.id,
          verseNumber: vn,
          reference: `${refBookName} ${chapter.chapterNumber}:${vn}`,
          textEn: webEn,
          textBn: translatedText,
        });
      }

      for (let i = 0; i < rowsToInsert.length; i += 500) {
        await db.insert(bibleVerses).values(rowsToInsert.slice(i, i + 500));
      }

      if (rowsToInsert.length > 0 || existingRows.length > 0) {
        return {
          isRegional: true,
          available: true,
          source: 'translated' as const,
        };
      }
    } catch (err) {
      console.error(`Regional translation failed for ${versionCode} ${book.nameEn} ${chapter.chapterNumber}:`, err);
    }

    return {
      isRegional: true,
      available: false,
      source: 'unavailable' as const,
      messageEn: `Unable to load ${targetVersion.nameEn} for this chapter right now. Showing Bengali & English reference below.`,
      messageBn: `এই মুহূর্তে ${targetVersion.nameBn} অধ্যায়টি লোড করা যায়নি, তাই নিচে বাংলা ও English পাঠ প্রদর্শিত হচ্ছে।`,
    };
  })();

  regionalHydrationLocks.set(lockKey, run);
  try {
    return await run;
  } finally {
    regionalHydrationLocks.delete(lockKey);
  }
}

async function resolveRequestedVersion(versionParam?: string) {
  const allVersions = await db
    .select()
    .from(bibleVersions)
    .where(eq(bibleVersions.isActive, true))
    .orderBy(asc(bibleVersions.id));

  const code = versionParam?.trim().toUpperCase();
  if (code === 'ALL') {
    return { targetVersion: null, allVersions };
  }
  const matched =
    (code ? allVersions.find((v) => v.code.toUpperCase() === code) : undefined) ??
    allVersions.find((v) => v.code === 'WEB_BN') ??
    allVersions[0] ??
    null;

  return { targetVersion: matched, allVersions };
}

bibleRouter.get('/testaments', async (_req, res) => {
  try {
    const rows = await db.select().from(testaments).orderBy(asc(testaments.sortOrder));
    res.json(rows);
  } catch (error) {
    console.error('GET /testaments error:', error);
    res.status(500).json({ error: 'Failed to load testaments' });
  }
});

bibleRouter.get('/versions', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(bibleVersions)
      .where(eq(bibleVersions.isActive, true))
      .orderBy(asc(bibleVersions.id));
    res.json(rows);
  } catch (error) {
    console.error('GET /versions error:', error);
    res.status(500).json({ error: 'Failed to load Bible versions' });
  }
});

bibleRouter.get('/books', async (req, res) => {
  try {
    const testamentCode = req.query.testament?.toString().toUpperCase();
    const allTestaments = await db.select().from(testaments);
    const testamentMap = new Map(allTestaments.map((t) => [t.id, t]));

    let rows = await db.select().from(bibleBooks).orderBy(asc(bibleBooks.bookNumber));
    if (testamentCode === 'OT' || testamentCode === 'NT') {
      const target = allTestaments.find((t) => t.code === testamentCode);
      if (target) {
        rows = rows.filter((b) => b.testamentId === target.id);
      }
    }

    const allChapters = await db
      .select({ bookId: bibleChapters.bookId })
      .from(bibleChapters);
    const allStories = await db
      .select({ bookId: bibleStories.bookId })
      .from(bibleStories);

    const chCountByBook = new Map<number, number>();
    for (const c of allChapters) {
      chCountByBook.set(c.bookId, (chCountByBook.get(c.bookId) ?? 0) + 1);
    }
    const stCountByBook = new Map<number, number>();
    for (const s of allStories) {
      stCountByBook.set(s.bookId, (stCountByBook.get(s.bookId) ?? 0) + 1);
    }

    const enriched = rows.map((b) => ({
      ...b,
      testamentCode: testamentMap.get(b.testamentId)?.code ?? 'OT',
      seededChapterCount: chCountByBook.get(b.id) ?? 0,
      seededStoryCount: stCountByBook.get(b.id) ?? 0,
      hasBundledSantali: hasSantaliBundledBook(b.bookNumber),
    }));
    res.json(enriched);
  } catch (error) {
    console.error('GET /books error:', error);
    res.status(500).json({ error: 'Failed to load books' });
  }
});

bibleRouter.get('/books/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid book ID' });
    const [book] = await db.select().from(bibleBooks).where(eq(bibleBooks.id, id)).limit(1);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const chapters = await db
      .select()
      .from(bibleChapters)
      .where(eq(bibleChapters.bookId, id))
      .orderBy(asc(bibleChapters.chapterNumber));

    const bookVerses = await db
      .select({ chapterId: bibleVerses.chapterId, verseNumber: bibleVerses.verseNumber })
      .from(bibleVerses)
      .where(eq(bibleVerses.bookId, id));

    const verseNumsByChapter = new Map<number, Set<number>>();
    for (const bv of bookVerses) {
      const set = verseNumsByChapter.get(bv.chapterId) ?? new Set<number>();
      set.add(bv.verseNumber);
      verseNumsByChapter.set(bv.chapterId, set);
    }

    const chaptersWithCounts = chapters.map((c) => ({
      ...c,
      verseCount: Math.max(c.verseCount, verseNumsByChapter.get(c.id)?.size ?? 0),
    }));

    const stories = await db
      .select()
      .from(bibleStories)
      .where(eq(bibleStories.bookId, id))
      .orderBy(asc(bibleStories.id));

    const questionCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(quizQuestions)
      .where(eq(quizQuestions.bookId, id));

    res.json({
      book,
      chapters: chaptersWithCounts,
      stories,
      questionCount: questionCountResult[0]?.count ?? 0,
    });
  } catch (error) {
    console.error('GET /books/:id error:', error);
    res.status(500).json({ error: 'Failed to load book details' });
  }
});

bibleRouter.get('/books/:id/chapters', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid book ID' });
    const chapters = await db
      .select()
      .from(bibleChapters)
      .where(eq(bibleChapters.bookId, id))
      .orderBy(asc(bibleChapters.chapterNumber));
    res.json(chapters);
  } catch (error) {
    console.error('GET /books/:id/chapters error:', error);
    res.status(500).json({ error: 'Failed to load chapters' });
  }
});

bibleRouter.get('/chapters/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid chapter ID' });

    const [chapter] = await db
      .select()
      .from(bibleChapters)
      .where(eq(bibleChapters.id, id))
      .limit(1);
    if (!chapter) return res.status(404).json({ error: 'Chapter not found' });

    const [book] = await db
      .select()
      .from(bibleBooks)
      .where(eq(bibleBooks.id, chapter.bookId))
      .limit(1);

    const { targetVersion, allVersions } = await resolveRequestedVersion(
      req.query.version?.toString()
    );
    if (book) {
      await ensureChapterVersesHydrated(chapter, book, allVersions);
    }
    const regionalStatus = book
      ? await ensureRegionalChapterHydrated(chapter, book, targetVersion)
      : null;

    const versionMap = new Map(allVersions.map((v) => [v.id, v]));
    const bundleCh = book
      ? getChapterVersesFromBundle(book.bookNumber, chapter.chapterNumber)
      : undefined;
    const bundleVerseMap = new Map(
      (bundleCh?.v ?? []).map(([vn, webEn, , irvBn]) => [vn, { webEn, irvBn }])
    );

    let rawVerses = await db
      .select()
      .from(bibleVerses)
      .where(
        targetVersion
          ? and(eq(bibleVerses.chapterId, id), eq(bibleVerses.versionId, targetVersion.id))
          : eq(bibleVerses.chapterId, id)
      )
      .orderBy(asc(bibleVerses.verseNumber), asc(bibleVerses.versionId));

    // If regional version has no verses available right now, return WEB_BN as readable fallback
    if (rawVerses.length === 0 && targetVersion && isRegionalVersionCode(targetVersion.code)) {
      const webVersion = allVersions.find((v) => v.code === 'WEB_BN') ?? allVersions[0];
      if (webVersion) {
        rawVerses = await db
          .select()
          .from(bibleVerses)
          .where(and(eq(bibleVerses.chapterId, id), eq(bibleVerses.versionId, webVersion.id)))
          .orderBy(asc(bibleVerses.verseNumber));
      }
    }

    const verses = rawVerses.map((v) => {
      const ver = versionMap.get(v.versionId);
      const isRegional = isRegionalVersionCode(ver?.code);
      const bundlePair = bundleVerseMap.get(v.verseNumber);
      return {
        ...v,
        textNative: isRegional ? v.textBn : undefined,
        parallelBn: bundlePair?.irvBn ?? v.textBn,
        parallelEn: bundlePair?.webEn ?? v.textEn,
        isRegionalVersion: isRegional,
        versionCode: ver?.code ?? 'WEB_BN',
        versionNameEn: ver?.nameEn ?? 'World English Bible',
        versionNameBn: ver?.nameBn ?? 'বাংলা বাইবেল',
      };
    });

    const stories = await db
      .select()
      .from(bibleStories)
      .where(eq(bibleStories.chapterId, id))
      .orderBy(asc(bibleStories.id));

    res.json({ chapter, book, verses, stories, activeVersion: targetVersion, regionalStatus });
  } catch (error) {
    console.error('GET /chapters/:id error:', error);
    res.status(500).json({ error: 'Failed to load chapter' });
  }
});

bibleRouter.get('/chapters/:id/stories', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid chapter ID' });
    const stories = await db
      .select()
      .from(bibleStories)
      .where(eq(bibleStories.chapterId, id))
      .orderBy(asc(bibleStories.id));
    res.json(stories);
  } catch (error) {
    console.error('GET /chapters/:id/stories error:', error);
    res.status(500).json({ error: 'Failed to load stories' });
  }
});

bibleRouter.get('/stories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid story ID' });
    const [story] = await db
      .select()
      .from(bibleStories)
      .where(eq(bibleStories.id, id))
      .limit(1);
    if (!story) return res.status(404).json({ error: 'Story not found' });

    const [book] = await db
      .select()
      .from(bibleBooks)
      .where(eq(bibleBooks.id, story.bookId))
      .limit(1);

    const qCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(quizQuestions)
      .where(eq(quizQuestions.storyId, id));

    res.json({
      story,
      book,
      questionCount: qCount[0]?.count ?? 0,
    });
  } catch (error) {
    console.error('GET /stories/:id error:', error);
    res.status(500).json({ error: 'Failed to load story' });
  }
});

bibleRouter.get('/verses', async (req, res) => {
  try {
    const bookId = req.query.bookId ? Number(req.query.bookId) : null;
    const chapterId = req.query.chapterId ? Number(req.query.chapterId) : null;
    const { targetVersion, allVersions } = await resolveRequestedVersion(req.query.version?.toString());

    if (chapterId && Number.isInteger(chapterId)) {
      const [chapterRow] = await db
        .select()
        .from(bibleChapters)
        .where(eq(bibleChapters.id, chapterId))
        .limit(1);
      if (chapterRow) {
        const [bookRow] = await db
          .select()
          .from(bibleBooks)
          .where(eq(bibleBooks.id, chapterRow.bookId))
          .limit(1);
        if (bookRow) {
          await ensureChapterVersesHydrated(chapterRow, bookRow, allVersions);
        }
      }
      const rows = await db
        .select()
        .from(bibleVerses)
        .where(
          targetVersion
            ? and(eq(bibleVerses.chapterId, chapterId), eq(bibleVerses.versionId, targetVersion.id))
            : eq(bibleVerses.chapterId, chapterId)
        )
        .orderBy(asc(bibleVerses.verseNumber));
      return res.json(rows);
    }
    if (bookId && Number.isInteger(bookId)) {
      const rows = await db
        .select()
        .from(bibleVerses)
        .where(
          targetVersion
            ? and(eq(bibleVerses.bookId, bookId), eq(bibleVerses.versionId, targetVersion.id))
            : eq(bibleVerses.bookId, bookId)
        )
        .orderBy(asc(bibleVerses.chapterId), asc(bibleVerses.verseNumber));
      return res.json(rows);
    }
    const rows = await db
      .select()
      .from(bibleVerses)
      .where(targetVersion ? eq(bibleVerses.versionId, targetVersion.id) : undefined)
      .limit(50);
    res.json(rows);
  } catch (error) {
    console.error('GET /verses error:', error);
    res.status(500).json({ error: 'Failed to load verses' });
  }
});

bibleRouter.get('/topics', async (_req, res) => {
  try {
    const allTopics = await db.select().from(topics).orderBy(asc(topics.id));
    const mappings = await db.select().from(topicVerseMappings);
    const mappedVerseIds = Array.from(new Set(mappings.map((m) => m.verseId)));

    const mappedVerses =
      mappedVerseIds.length > 0
        ? await db.select().from(bibleVerses).where(inArray(bibleVerses.id, mappedVerseIds))
        : [];
    const books = await db.select().from(bibleBooks);
    const allTestaments = await db.select().from(testaments);
    const testamentCodeById = new Map(allTestaments.map((t) => [t.id, t.code]));
    const bookTestamentById = new Map(
      books.map((b) => [b.id, testamentCodeById.get(b.testamentId) ?? 'OT'])
    );
    const verseTestamentById = new Map(
      mappedVerses.map((v) => [v.id, bookTestamentById.get(v.bookId) ?? 'OT'])
    );

    const counts = new Map<number, { total: number; ot: number; nt: number }>();
    for (const m of mappings) {
      const current = counts.get(m.topicId) ?? { total: 0, ot: 0, nt: 0 };
      current.total += 1;
      const tCode = verseTestamentById.get(m.verseId) ?? 'OT';
      if (tCode === 'NT') current.nt += 1;
      else current.ot += 1;
      counts.set(m.topicId, current);
    }

    res.json(
      allTopics.map((t) => {
        const c = counts.get(t.id) ?? { total: 0, ot: 0, nt: 0 };
        return {
          ...t,
          verseCount: c.total,
          otCount: c.ot,
          ntCount: c.nt,
          studyGuide: TOPIC_STUDY_GUIDES[t.slug] ?? null,
        };
      })
    );
  } catch (error) {
    console.error('GET /topics error:', error);
    res.status(500).json({ error: 'Failed to load topics' });
  }
});

bibleRouter.get('/topics/:id/verses', async (req, res) => {
  try {
    const topicId = Number(req.params.id);
    if (!Number.isInteger(topicId)) {
      return res.status(400).json({ error: 'Invalid topic ID' });
    }
    const [topic] = await db.select().from(topics).where(eq(topics.id, topicId)).limit(1);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const mappings = await db
      .select()
      .from(topicVerseMappings)
      .where(eq(topicVerseMappings.topicId, topicId));

    const enrichedTopicBase = {
      ...topic,
      verseCount: mappings.length,
      studyGuide: TOPIC_STUDY_GUIDES[topic.slug] ?? null,
    };

    const verseIds = mappings.map((m) => m.verseId);
    if (verseIds.length === 0) {
      return res.json({
        topic: { ...enrichedTopicBase, otCount: 0, ntCount: 0 },
        results: [],
      });
    }

    const { targetVersion, allVersions } = await resolveRequestedVersion(
      req.query.version?.toString()
    );
    const mappedBaseVerses = await db
      .select()
      .from(bibleVerses)
      .where(inArray(bibleVerses.id, verseIds));

    let verses = mappedBaseVerses;
    const mappingByCoord = new Map<string, typeof mappings[number]>();
    const mappingByVerseId = new Map(mappings.map((m) => [m.verseId, m]));
    for (const bv of mappedBaseVerses) {
      const m = mappingByVerseId.get(bv.id);
      if (m) mappingByCoord.set(`${bv.chapterId}:${bv.verseNumber}`, m);
    }

    if (targetVersion) {
      const chapterIds = Array.from(new Set(mappedBaseVerses.map((v) => v.chapterId)));
      const targetCandidates =
        chapterIds.length > 0
          ? await db
              .select()
              .from(bibleVerses)
              .where(
                and(
                  eq(bibleVerses.versionId, targetVersion.id),
                  inArray(bibleVerses.chapterId, chapterIds)
                )
              )
          : [];
      const candidateByCoord = new Map(
        targetCandidates.map((v) => [`${v.chapterId}:${v.verseNumber}`, v])
      );
      verses = mappedBaseVerses.map(
        (bv) => candidateByCoord.get(`${bv.chapterId}:${bv.verseNumber}`) ?? bv
      );
    }

    const books = await db.select().from(bibleBooks);
    const chapters = await db.select().from(bibleChapters);
    const allTestaments = await db.select().from(testaments);

    const testamentCodeById = new Map(allTestaments.map((t) => [t.id, t.code]));
    const bookMap = new Map(books.map((b) => [b.id, b]));
    const chapterMap = new Map(chapters.map((c) => [c.id, c]));
    const versionMap = new Map(allVersions.map((v) => [v.id, v]));

    let otCount = 0;
    let ntCount = 0;

    const results = verses
      .map((v) => {
        const book = bookMap.get(v.bookId);
        const chapter = chapterMap.get(v.chapterId);
        const version = versionMap.get(v.versionId);
        const testamentCode =
          (book ? testamentCodeById.get(book.testamentId) : undefined) ?? 'OT';
        if (testamentCode === 'NT') ntCount += 1;
        else otCount += 1;

        const mapRow =
          mappingByVerseId.get(v.id) ?? mappingByCoord.get(`${v.chapterId}:${v.verseNumber}`);
        return {
          verseId: v.id,
          reference: v.reference,
          verseNumber: v.verseNumber,
          chapterId: v.chapterId,
          chapterNumber: chapter?.chapterNumber ?? 1,
          bookId: v.bookId,
          bookNumber: book?.bookNumber ?? 1,
          testamentCode,
          bookNameEn: book?.nameEn ?? '',
          bookNameBn: book?.nameBn ?? '',
          textEn: v.textEn,
          textBn: v.textBn,
          versionCode: version?.code ?? 'WEB_BN',
          versionNameEn: version?.nameEn ?? 'World English Bible',
          versionNameBn: version?.nameBn ?? 'বাংলা বাইবেল',
          topicId: topic.id,
          topicNameEn: topic.nameEn,
          topicNameBn: topic.nameBn,
          relevanceNoteEn: mapRow?.relevanceNoteEn ?? '',
          relevanceNoteBn: mapRow?.relevanceNoteBn ?? '',
        };
      })
      .sort((a, b) => a.bookNumber - b.bookNumber || a.chapterNumber - b.chapterNumber || a.verseNumber - b.verseNumber);

    res.json({
      topic: { ...enrichedTopicBase, otCount, ntCount },
      results,
      activeVersion: targetVersion,
    });
  } catch (error) {
    console.error('GET /topics/:id/verses error:', error);
    res.status(500).json({ error: 'Failed to load topic verses' });
  }
});

bibleRouter.get('/bible/search', async (req, res) => {
  try {
    const q = (req.query.q?.toString() || '').trim();
    if (!q) {
      return res.json({ query: '', matchedTopics: [], verses: [] });
    }

    const { targetVersion, allVersions } = await resolveRequestedVersion(
      req.query.version?.toString()
    );

    const pattern = `%${q}%`;
    const matchedTopics = await db
      .select()
      .from(topics)
      .where(
        or(
          ilike(topics.nameEn, pattern),
          ilike(topics.nameBn, pattern),
          ilike(topics.keywordsEn, pattern),
          ilike(topics.keywordsBn, pattern)
        )
      );

    // Collect verse coordinates mapped to matched topics + direct reference/text matches
    const matchedTopicIds = matchedTopics.map((t) => t.id);
    const topicVerseIds = new Set<number>();
    const topicNamesByCoord = new Map<
      string,
      { nameEn: string; nameBn: string; noteEn: string; noteBn: string }
    >();

    if (matchedTopicIds.length > 0) {
      const mappings = await db
        .select()
        .from(topicVerseMappings)
        .where(inArray(topicVerseMappings.topicId, matchedTopicIds));
      const mappedIds = mappings.map((m) => m.verseId);
      const mappedVerses =
        mappedIds.length > 0
          ? await db.select().from(bibleVerses).where(inArray(bibleVerses.id, mappedIds))
          : [];
      const verseCoordById = new Map(
        mappedVerses.map((mv) => [mv.id, `${mv.chapterId}:${mv.verseNumber}`])
      );
      const topicMap = new Map(matchedTopics.map((t) => [t.id, t]));
      for (const m of mappings) {
        topicVerseIds.add(m.verseId);
        const t = topicMap.get(m.topicId);
        const coord = verseCoordById.get(m.verseId);
        if (t && coord && !topicNamesByCoord.has(coord)) {
          topicNamesByCoord.set(coord, {
            nameEn: t.nameEn,
            nameBn: t.nameBn,
            noteEn: m.relevanceNoteEn,
            noteBn: m.relevanceNoteBn,
          });
        }
      }
    }

    // Match books by Bengali or English name too
    const matchedBooks = await db
      .select()
      .from(bibleBooks)
      .where(
        or(
          ilike(bibleBooks.nameEn, pattern),
          ilike(bibleBooks.nameBn, pattern),
          ilike(bibleBooks.abbreviation, pattern)
        )
      );
    const matchedBookIds = matchedBooks.map((b) => b.id);

    // Resolve topic verse IDs into the requested version coordinates as well
    let versionMatchedTopicVerseIds: number[] = [];
    if (topicNamesByCoord.size > 0 && targetVersion) {
      const topicChapterIds = Array.from(
        new Set(Array.from(topicNamesByCoord.keys()).map((k) => Number(k.split(':')[0])))
      );
      const versionVerses =
        topicChapterIds.length > 0
          ? await db
              .select()
              .from(bibleVerses)
              .where(
                and(
                  eq(bibleVerses.versionId, targetVersion.id),
                  inArray(bibleVerses.chapterId, topicChapterIds)
                )
              )
          : [];
      versionMatchedTopicVerseIds = versionVerses
        .filter((vv) => topicNamesByCoord.has(`${vv.chapterId}:${vv.verseNumber}`))
        .map((vv) => vv.id);
    }
    const allTopicMatchIds = Array.from(
      new Set([...Array.from(topicVerseIds), ...versionMatchedTopicVerseIds])
    );

    const searchFilter = or(
      ilike(bibleVerses.reference, pattern),
      ilike(bibleVerses.textEn, pattern),
      ilike(bibleVerses.textBn, pattern),
      ...(matchedBookIds.length > 0 ? [inArray(bibleVerses.bookId, matchedBookIds)] : []),
      ...(allTopicMatchIds.length > 0 ? [inArray(bibleVerses.id, allTopicMatchIds)] : [])
    );

    const directVerses = await db
      .select()
      .from(bibleVerses)
      .where(
        targetVersion
          ? and(eq(bibleVerses.versionId, targetVersion.id), searchFilter)
          : searchFilter
      )
      .orderBy(asc(bibleVerses.bookId), asc(bibleVerses.chapterId), asc(bibleVerses.verseNumber))
      .limit(80);

    const allBooks = await db.select().from(bibleBooks);
    const allChapters = await db.select().from(bibleChapters);
    const allTestaments = await db.select().from(testaments);
    const testamentCodeById = new Map(allTestaments.map((t) => [t.id, t.code]));
    const bookMap = new Map(allBooks.map((b) => [b.id, b]));
    const bookByNumber = new Map(allBooks.map((b) => [b.bookNumber, b]));
    const chapterMap = new Map(allChapters.map((c) => [c.id, c]));
    const chapterByBookAndNum = new Map(
      allChapters.map((c) => [`${c.bookId}:${c.chapterNumber}`, c])
    );
    const versionMap = new Map(allVersions.map((v) => [v.id, v]));

    const dedupMap = new Map<
      string,
      {
        verseId: number;
        reference: string;
        verseNumber: number;
        chapterId: number;
        chapterNumber: number;
        bookId: number;
        bookNumber: number;
        testamentCode: string;
        bookNameEn: string;
        bookNameBn: string;
        textEn: string;
        textBn: string;
        versionCode: string;
        versionNameEn: string;
        versionNameBn: string;
        topicNameEn: string;
        topicNameBn: string;
        relevanceNoteEn: string;
        relevanceNoteBn: string;
      }
    >();

    for (const v of directVerses) {
      const book = bookMap.get(v.bookId);
      const chapter = chapterMap.get(v.chapterId);
      const version = versionMap.get(v.versionId);
      const topicMeta = topicNamesByCoord.get(`${v.chapterId}:${v.verseNumber}`);
      const testamentCode =
        (book ? testamentCodeById.get(book.testamentId) : undefined) ?? 'OT';
      const versionCode = version?.code ?? 'WEB_BN';
      const dedupKey = `${v.bookId}:${chapter?.chapterNumber ?? 1}:${v.verseNumber}:${versionCode}`;
      dedupMap.set(dedupKey, {
        verseId: v.id,
        reference: v.reference,
        verseNumber: v.verseNumber,
        chapterId: v.chapterId,
        chapterNumber: chapter?.chapterNumber ?? 1,
        bookId: v.bookId,
        bookNumber: book?.bookNumber ?? 1,
        testamentCode,
        bookNameEn: book?.nameEn ?? '',
        bookNameBn: book?.nameBn ?? '',
        textEn: v.textEn,
        textBn: v.textBn,
        versionCode,
        versionNameEn: version?.nameEn ?? 'World English Bible',
        versionNameBn: version?.nameBn ?? 'বাংলা বাইবেল',
        topicNameEn: topicMeta?.nameEn ?? matchedTopics[0]?.nameEn ?? 'Scripture Search',
        topicNameBn: topicMeta?.nameBn ?? matchedTopics[0]?.nameBn ?? 'শাস্ত্রীয় অনুসন্ধান',
        relevanceNoteEn: topicMeta?.noteEn ?? '',
        relevanceNoteBn: topicMeta?.noteBn ?? '',
      });
    }

    // Merge matches from the complete 31,107-verse Bible bundle so un-opened chapters are also searchable
    const activeVer = targetVersion ?? allVersions[0];
    const bundleHits = searchCompleteBibleBundle(q, activeVer?.code ?? 'WEB_BN', 60);
    for (const hit of bundleHits) {
      const book = bookByNumber.get(hit.bookNumber);
      if (!book) continue;
      const chapter = chapterByBookAndNum.get(`${book.id}:${hit.chapterNumber}`);
      if (!chapter) continue;
      const versionCode = activeVer?.code ?? 'WEB_BN';
      const dedupKey = `${book.id}:${hit.chapterNumber}:${hit.verseNumber}:${versionCode}`;
      if (dedupMap.has(dedupKey)) continue;

      const refBookName = book.nameEn === 'Psalms' ? 'Psalm' : book.nameEn;
      const testamentCode = testamentCodeById.get(book.testamentId) ?? 'OT';
      dedupMap.set(dedupKey, {
        verseId: 0,
        reference: `${refBookName} ${hit.chapterNumber}:${hit.verseNumber}`,
        verseNumber: hit.verseNumber,
        chapterId: chapter.id,
        chapterNumber: hit.chapterNumber,
        bookId: book.id,
        bookNumber: book.bookNumber,
        testamentCode,
        bookNameEn: book.nameEn,
        bookNameBn: book.nameBn,
        textEn: hit.textEn,
        textBn: hit.textBn,
        versionCode,
        versionNameEn: activeVer?.nameEn ?? 'World English Bible',
        versionNameBn: activeVer?.nameBn ?? 'বাংলা বাইবেল',
        topicNameEn: matchedTopics[0]?.nameEn ?? 'Scripture Search',
        topicNameBn: matchedTopics[0]?.nameBn ?? 'শাস্ত্রীয় অনুসন্ধান',
        relevanceNoteEn: '',
        relevanceNoteBn: '',
      });
    }

    const formatted = Array.from(dedupMap.values()).sort(
      (a, b) =>
        a.bookNumber - b.bookNumber ||
        a.chapterNumber - b.chapterNumber ||
        a.verseNumber - b.verseNumber
    );

    const enrichedMatchedTopics = matchedTopics.map((t) => ({
      ...t,
      studyGuide: TOPIC_STUDY_GUIDES[t.slug] ?? null,
    }));

    res.json({
      query: q,
      matchedTopics: enrichedMatchedTopics,
      verses: formatted,
      activeVersion: targetVersion,
    });
  } catch (error) {
    console.error('GET /bible/search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

bibleRouter.get('/kids/topics', async (_req, res) => {
  try {
    const stories = await db
      .select()
      .from(bibleStories)
      .where(eq(bibleStories.isKidsFriendly, true))
      .orderBy(asc(bibleStories.id));

    const kidsQuestions = await db
      .select({
        id: quizQuestions.id,
        kidsTopicKey: quizQuestions.kidsTopicKey,
      })
      .from(quizQuestions)
      .where(eq(quizQuestions.isKids, true));

    const qCountByKey = new Map<string, number>();
    for (const q of kidsQuestions) {
      if (q.kidsTopicKey) {
        qCountByKey.set(q.kidsTopicKey, (qCountByKey.get(q.kidsTopicKey) ?? 0) + 1);
      }
    }

    res.json(
      stories.map((s) => ({
        ...s,
        questionCount: qCountByKey.get(s.kidsTopicKey || '') ?? 0,
      }))
    );
  } catch (error) {
    console.error('GET /kids/topics error:', error);
    res.status(500).json({ error: 'Failed to load Kids Mode topics' });
  }
});
