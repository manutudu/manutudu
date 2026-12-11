import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  bibleBooks,
  bibleChapters,
  bibleStories,
  bibleVerses,
  bibleVersions,
  learningLevels,
  learningStages,
  learningTracks,
  quizQuestions,
  testaments,
  topics,
  topicVerseMappings,
} from './schema.ts';
import {
  ALL_66_BOOKS,
  CAREY_KJV_VERSES_BY_REF,
  SEED_STORIES,
  SEED_TOPICS,
  SEED_VERSES,
} from './seedBooks.ts';
import { CURATED_RELEVANCE_NOTES } from './topicStudyGuides.ts';
import { SEED_QUESTIONS } from './seedQuestions.ts';
import { loadCompleteBibleIndex } from './completeBibleData.ts';
import { generateNonRepeatingQuestionBank } from './generateQuestionBank.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const existingTestaments = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(testaments);

  if ((existingTestaments[0]?.count ?? 0) >= 2) {
    await ensureAdditionalVersionsSeeded();
    return;
  }

  // 1. Testaments
  const insertedTestaments = await db
    .insert(testaments)
    .values([
      {
        code: 'OT',
        nameEn: 'Old Testament',
        nameBn: 'পুরাতন নিয়ম',
        bookCount: 39,
        sortOrder: 1,
      },
      {
        code: 'NT',
        nameEn: 'New Testament',
        nameBn: 'নতুন নিয়ম',
        bookCount: 27,
        sortOrder: 2,
      },
    ])
    .onConflictDoNothing()
    .returning();

  const allTestaments =
    insertedTestaments.length === 2
      ? insertedTestaments
      : await db.select().from(testaments);

  const otTestament = allTestaments.find((t) => t.code === 'OT')!;
  const ntTestament = allTestaments.find((t) => t.code === 'NT')!;

  // 2. Bible Versions (Public Domain & Licensed)
  const insertedVersions = await db
    .insert(bibleVersions)
    .values([
      {
        code: 'WEB_BN',
        nameEn: 'World English Bible & Bengali Classic',
        nameBn: 'ওয়ার্ল্ড ইংলিশ বাইবেল ও বাংলা বাইবেল',
        language: 'bilingual',
        licenseInfo: 'Public Domain (WEB) & Licensed Bengali Translation',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'CAREY',
        nameEn: 'Carey Bible Version (William Carey)',
        nameBn: 'কেরি বাইবেল (উইলিয়াম কেরি সংস্করণ)',
        language: 'bilingual',
        licenseInfo: 'Public Domain (William Carey Serampore Translation)',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'KJV',
        nameEn: 'King James Version',
        nameBn: 'কিং জেমস সংস্করণ',
        language: 'en',
        licenseInfo: 'Public Domain',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'GARO',
        nameEn: 'Garo Bible (A·chik)',
        nameBn: 'গারো বাইবেল (Garo · A·chik)',
        language: 'grt',
        licenseInfo: 'Garo (A·chik) Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'BAWM',
        nameEn: 'Bawm Bible (Bawm Lai)',
        nameBn: 'বম বাইবেল (Bawm)',
        language: 'bgr',
        licenseInfo: 'Bawm Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'CHAKMA',
        nameEn: 'Chakma Bible (Changma)',
        nameBn: 'চাকমা বাইবেল (Chakma)',
        language: 'ccp',
        licenseInfo: 'Chakma Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'MARMA',
        nameEn: 'Marma Bible (Marma)',
        nameBn: 'মারমা বাইবেল (Marma)',
        language: 'rmz',
        licenseInfo: 'Marma Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'SANTALI',
        nameEn: 'Santali Bible (Roman / Latin)',
        nameBn: 'সাঁওতালি বাইবেল (Santali Latin)',
        language: 'sat',
        licenseInfo: 'CC BY-SA 4.0 (Luke & Acts: The Word for the World International, Roman Orthography) & Mother-Tongue Reader',
        isPublicDomain: false,
        isActive: true,
      },
    ])
    .onConflictDoNothing()
    .returning();

  const allVersions =
    insertedVersions.length > 0
      ? insertedVersions
      : await db.select().from(bibleVersions);
  const primaryVersion =
    allVersions.find((v) => v.code === 'WEB_BN') ?? allVersions[0];

  // 3. All 66 Bible Books
  await db
    .insert(bibleBooks)
    .values(
      ALL_66_BOOKS.map((b) => ({
        testamentId: b.testament === 'OT' ? otTestament.id : ntTestament.id,
        bookNumber: b.bookNumber,
        slug: b.slug,
        nameEn: b.nameEn,
        nameBn: b.nameBn,
        abbreviation: b.abbreviation,
        chapterCount: b.chapterCount,
        summaryEn: b.summaryEn,
        summaryBn: b.summaryBn,
        isPilotContent: b.isPilotContent,
      }))
    )
    .onConflictDoNothing();

  const allBooks = await db.select().from(bibleBooks);
  const bookBySlug = new Map(allBooks.map((b) => [b.slug, b]));

  // 4. Chapters & Verses for Seeded Scripture
  const chapterKeyToId = new Map<string, number>();

  for (const v of SEED_VERSES) {
    const book = bookBySlug.get(v.bookSlug);
    if (!book) continue;
    const key = `${book.id}:${v.chapterNumber}`;
    if (!chapterKeyToId.has(key)) {
      const chRows = await db
        .insert(bibleChapters)
        .values({
          bookId: book.id,
          chapterNumber: v.chapterNumber,
          titleEn: v.chapterTitleEn,
          titleBn: v.chapterTitleBn,
          summaryEn: `Key Scripture study from ${book.nameEn} chapter ${v.chapterNumber}.`,
          summaryBn: `${book.nameBn} ${v.chapterNumber} অধ্যায়ের মূল শাস্ত্রীয় পাঠ।`,
          verseCount: 1,
        })
        .onConflictDoNothing()
        .returning();
      if (chRows[0]) {
        chapterKeyToId.set(key, chRows[0].id);
      }
    }
  }

  // Ensure chapters exist for stories too
  for (const st of SEED_STORIES) {
    const book = bookBySlug.get(st.bookSlug);
    if (!book) continue;
    const key = `${book.id}:${st.chapterNumber}`;
    if (!chapterKeyToId.has(key)) {
      const chRows = await db
        .insert(bibleChapters)
        .values({
          bookId: book.id,
          chapterNumber: st.chapterNumber,
          titleEn: st.titleEn,
          titleBn: st.titleBn,
          summaryEn: st.summaryEn,
          summaryBn: st.summaryBn,
          verseCount: 1,
        })
        .onConflictDoNothing()
        .returning();
      if (chRows[0]) {
        chapterKeyToId.set(key, chRows[0].id);
      }
    }
  }

  // Fallback load all chapters
  const allChapters = await db.select().from(bibleChapters);
  for (const c of allChapters) {
    chapterKeyToId.set(`${c.bookId}:${c.chapterNumber}`, c.id);
  }

  // 5. Topics
  await db
    .insert(topics)
    .values(SEED_TOPICS)
    .onConflictDoNothing();
  const allTopics = await db.select().from(topics);
  const topicBySlug = new Map(allTopics.map((t) => [t.slug, t]));

  // 6. Verses & Topic Mappings
  const existingVersesCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bibleVerses);

  if ((existingVersesCount[0]?.count ?? 0) === 0) {
    for (const v of SEED_VERSES) {
      const book = bookBySlug.get(v.bookSlug);
      if (!book) continue;
      const chapterId = chapterKeyToId.get(`${book.id}:${v.chapterNumber}`);
      if (!chapterId) continue;

      const insertedVerse = await db
        .insert(bibleVerses)
        .values({
          bookId: book.id,
          chapterId,
          versionId: primaryVersion.id,
          verseNumber: v.verseNumber,
          reference: v.reference,
          textEn: v.textEn,
          textBn: v.textBn,
        })
        .returning();

      const verseRow = insertedVerse[0];
      for (const topicSlug of v.topics) {
        const topic = topicBySlug.get(topicSlug);
        if (!topic) continue;
        const curated = CURATED_RELEVANCE_NOTES[`${topic.slug}|${v.reference}`];
        await db
          .insert(topicVerseMappings)
          .values({
            topicId: topic.id,
            verseId: verseRow.id,
            relevanceNoteEn:
              curated?.en ?? `Key verse on ${topic.nameEn} from ${v.reference}.`,
            relevanceNoteBn:
              curated?.bn ?? `${v.reference} থেকে ${topic.nameBn} বিষয়ক গুরুত্বপূর্ণ পদ।`,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 7. Stories
  const existingStoriesCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bibleStories);

  if ((existingStoriesCount[0]?.count ?? 0) === 0) {
    for (const st of SEED_STORIES) {
      const book = bookBySlug.get(st.bookSlug);
      if (!book) continue;
      const chapterId = chapterKeyToId.get(`${book.id}:${st.chapterNumber}`);
      if (!chapterId) continue;

      await db.insert(bibleStories).values({
        bookId: book.id,
        chapterId,
        titleEn: st.titleEn,
        titleBn: st.titleBn,
        summaryEn: st.summaryEn,
        summaryBn: st.summaryBn,
        contentEn: st.contentEn,
        contentBn: st.contentBn,
        verseRange: st.verseRange,
        isKidsFriendly: st.isKidsFriendly,
        kidsTopicKey: st.kidsTopicKey,
      });
    }
  }

  const allStories = await db.select().from(bibleStories);
  const storyByTitle = new Map(allStories.map((s) => [s.titleEn, s]));

  // 8. Learning Tracks, Stages & 45 Levels per Track (10 + 15 + 20)
  const existingTracks = await db.select().from(learningTracks);
  if (existingTracks.length === 0) {
    const insertedTracks = await db
      .insert(learningTracks)
      .values([
        {
          testamentId: otTestament.id,
          code: 'OT_TRACK',
          nameEn: 'Old Testament Learning Track',
          nameBn: 'পুরাতন নিয়ম লার্নিং ট্র্যাক',
          descriptionEn: 'Master the 39 books of the Old Testament across Beginner, Medium, and Advanced stages.',
          descriptionBn: 'Beginner, Medium ও Advanced ধাপে পুরাতন নিয়মের ৩৯টি বইয়ের জ্ঞান অর্জন করুন।',
        },
        {
          testamentId: ntTestament.id,
          code: 'NT_TRACK',
          nameEn: 'New Testament Learning Track',
          nameBn: 'নতুন নিয়ম লার্নিং ট্র্যাক',
          descriptionEn: 'Master the 27 books of the New Testament across Beginner, Medium, and Advanced stages.',
          descriptionBn: 'Beginner, Medium ও Advanced ধাপে নতুন নিয়মের ২৭টি বইয়ের জ্ঞান অর্জন করুন।',
        },
      ])
      .returning();

    const stageConfigs = [
      {
        code: 'beginner',
        nameEn: 'Beginner',
        nameBn: 'প্রাথমিক (Beginner)',
        levelCount: 10,
        initialQuestions: 10,
        questionIncrement: 5,
        sortOrder: 1,
      },
      {
        code: 'medium',
        nameEn: 'Medium',
        nameBn: 'মধ্যম (Medium)',
        levelCount: 15,
        initialQuestions: 15,
        questionIncrement: 5,
        sortOrder: 2,
      },
      {
        code: 'advanced',
        nameEn: 'Advanced',
        nameBn: 'উচ্চতর (Advanced)',
        levelCount: 20,
        initialQuestions: 20,
        questionIncrement: 5,
        sortOrder: 3,
      },
    ];

    for (const track of insertedTracks) {
      for (const sc of stageConfigs) {
        const [stage] = await db
          .insert(learningStages)
          .values({
            trackId: track.id,
            code: sc.code,
            nameEn: sc.nameEn,
            nameBn: sc.nameBn,
            levelCount: sc.levelCount,
            initialQuestions: sc.initialQuestions,
            questionIncrement: sc.questionIncrement,
            sortOrder: sc.sortOrder,
            passingPercentage: '0.00',
          })
          .returning();

        const levelsToInsert = [];
        for (let lvl = 1; lvl <= sc.levelCount; lvl++) {
          const qCount = sc.initialQuestions + (lvl - 1) * sc.questionIncrement;
          levelsToInsert.push({
            stageId: stage.id,
            levelNumber: lvl,
            questionCount: qCount,
            difficulty: sc.code,
            passingPercentage: '0.00',
            isPublished: true,
            titleEn: `${sc.nameEn} Level ${lvl}`,
            titleBn: `${sc.nameBn} লেভেল ${lvl}`,
          });
        }
        await db.insert(learningLevels).values(levelsToInsert);
      }
    }
  }

  // 9. Quiz Questions
  const existingQuestionsCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(quizQuestions);

  if ((existingQuestionsCount[0]?.count ?? 0) === 0) {
    const rows = SEED_QUESTIONS.map((q) => {
      const book = bookBySlug.get(q.bookSlug);
      const chapterId =
        book && q.chapterNumber
          ? chapterKeyToId.get(`${book.id}:${q.chapterNumber}`) ?? null
          : null;
      const storyId = q.storyTitleEn
        ? storyByTitle.get(q.storyTitleEn)?.id ?? null
        : null;

      return {
        testamentId: q.testament === 'OT' ? otTestament.id : ntTestament.id,
        bookId: book?.id ?? null,
        chapterId,
        storyId,
        difficulty: q.difficulty,
        quizType: q.quizType,
        questionEn: q.questionEn,
        questionBn: q.questionBn,
        optionAEn: q.optionAEn,
        optionABn: q.optionABn,
        optionBEn: q.optionBEn,
        optionBBn: q.optionBBn,
        optionCEn: q.optionCEn,
        optionCBn: q.optionCBn,
        optionDEn: q.optionDEn,
        optionDBn: q.optionDBn,
        correctOption: q.correctOption,
        explanationEn: q.explanationEn,
        explanationBn: q.explanationBn,
        bibleReference: q.bibleReference,
        publishStatus: 'published',
        isAiGenerated: false,
        isKids: Boolean(q.isKids),
        kidsTopicKey: q.kidsTopicKey || '',
        createdBy: 'system',
        reviewedBy: 'system',
      };
    });

    await db.insert(quizQuestions).values(rows);
  }

  await ensureAdditionalVersionsSeeded();
}

async function ensureAdditionalVersionsSeeded(): Promise<void> {
  // Ensure Carey, KJV, and 5 Regional Mother-Tongue Bible Versions exist in bible_versions
  await db
    .insert(bibleVersions)
    .values([
      {
        code: 'CAREY',
        nameEn: 'Carey Bible Version (William Carey)',
        nameBn: 'কেরি বাইবেল (উইলিয়াম কেরি সংস্করণ)',
        language: 'bilingual',
        licenseInfo: 'Public Domain (William Carey Serampore Translation)',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'KJV',
        nameEn: 'King James Version',
        nameBn: 'কিং জেমস সংস্করণ',
        language: 'en',
        licenseInfo: 'Public Domain',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'GARO',
        nameEn: 'Garo Bible (A·chik)',
        nameBn: 'গারো বাইবেল (Garo · A·chik)',
        language: 'grt',
        licenseInfo: 'Garo (A·chik) Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'BAWM',
        nameEn: 'Bawm Bible (Bawm Lai)',
        nameBn: 'বম বাইবেল (Bawm)',
        language: 'bgr',
        licenseInfo: 'Bawm Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'CHAKMA',
        nameEn: 'Chakma Bible (Changma)',
        nameBn: 'চাকমা বাইবেল (Chakma)',
        language: 'ccp',
        licenseInfo: 'Chakma Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'MARMA',
        nameEn: 'Marma Bible (Marma)',
        nameBn: 'মারমা বাইবেল (Marma)',
        language: 'rmz',
        licenseInfo: 'Marma Mother-Tongue Scripture Reader',
        isPublicDomain: true,
        isActive: true,
      },
      {
        code: 'SANTALI',
        nameEn: 'Santali Bible (Roman / Latin)',
        nameBn: 'সাঁওতালি বাইবেল (Santali Latin)',
        language: 'sat',
        licenseInfo: 'CC BY-SA 4.0 (Luke & Acts: The Word for the World International, Roman Orthography) & Mother-Tongue Reader',
        isPublicDomain: false,
        isActive: true,
      },
    ])
    .onConflictDoNothing({ target: bibleVersions.code });

  // Ensure Santali version label reflects Roman/Latin edition and clear any stale Devanagari rows
  await db
    .update(bibleVersions)
    .set({
      nameEn: 'Santali Bible (Roman / Latin)',
      nameBn: 'সাঁওতালি বাইবেল (Santali Latin)',
    })
    .where(eq(bibleVersions.code, 'SANTALI'));

  const santaliVerRow = await db
    .select({ id: bibleVersions.id })
    .from(bibleVersions)
    .where(eq(bibleVersions.code, 'SANTALI'))
    .limit(1);
  if (santaliVerRow[0]) {
    await db.execute(
      sql`DELETE FROM bible_verses WHERE version_id = ${santaliVerRow[0].id} AND text_bn ~ '[\u0900-\u097F]'`
    );
  }

  const allVersions = await db.select().from(bibleVersions);
  const careyVersion = allVersions.find((v) => v.code === 'CAREY');
  const kjvVersion = allVersions.find((v) => v.code === 'KJV');
  if (!careyVersion && !kjvVersion) return;

  const allBooks = await db.select().from(bibleBooks);
  const allChapters = await db.select().from(bibleChapters);
  const bookBySlug = new Map(allBooks.map((b) => [b.slug, b]));
  const chapterKeyToId = new Map(
    allChapters.map((c) => [`${c.bookId}:${c.chapterNumber}`, c.id])
  );

  for (const targetVersion of [careyVersion, kjvVersion]) {
    if (!targetVersion) continue;
    const existingCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(bibleVerses)
      .where(eq(bibleVerses.versionId, targetVersion.id));

    if ((existingCount[0]?.count ?? 0) === 0) {
      const verseRows = [];
      for (const v of SEED_VERSES) {
        const book = bookBySlug.get(v.bookSlug);
        if (!book) continue;
        const chapterId = chapterKeyToId.get(`${book.id}:${v.chapterNumber}`);
        if (!chapterId) continue;

        const variant = CAREY_KJV_VERSES_BY_REF[v.reference];
        verseRows.push({
          bookId: book.id,
          chapterId,
          versionId: targetVersion.id,
          verseNumber: v.verseNumber,
          reference: v.reference,
          textEn: variant?.textEn ?? v.textEn,
          textBn: variant?.textBn ?? v.textBn,
        });
      }
      if (verseRows.length > 0) {
        await db.insert(bibleVerses).values(verseRows);
      }
    }
  }

  await ensureExpandedTopicsAndVersesSeeded();
}

async function ensureExpandedTopicsAndVersesSeeded(): Promise<void> {
  // 1. Ensure all topics (including newly added ones) are inserted
  await db
    .insert(topics)
    .values(SEED_TOPICS)
    .onConflictDoNothing({ target: topics.slug });

  const allTopics = await db.select().from(topics);
  const topicBySlug = new Map(allTopics.map((t) => [t.slug, t]));

  const allBooks = await db.select().from(bibleBooks);
  const bookBySlug = new Map(allBooks.map((b) => [b.slug, b]));

  // 2. Ensure chapters exist for all SEED_VERSES
  const existingChapters = await db.select().from(bibleChapters);
  const chapterKeyToId = new Map(
    existingChapters.map((c) => [`${c.bookId}:${c.chapterNumber}`, c.id])
  );

  for (const v of SEED_VERSES) {
    const book = bookBySlug.get(v.bookSlug);
    if (!book) continue;
    const key = `${book.id}:${v.chapterNumber}`;
    if (!chapterKeyToId.has(key)) {
      const insertedCh = await db
        .insert(bibleChapters)
        .values({
          bookId: book.id,
          chapterNumber: v.chapterNumber,
          titleEn: v.chapterTitleEn,
          titleBn: v.chapterTitleBn,
          summaryEn: `Key Scripture study from ${book.nameEn} chapter ${v.chapterNumber}.`,
          summaryBn: `${book.nameBn} ${v.chapterNumber} অধ্যায়ের মূল শাস্ত্রীয় পাঠ।`,
          verseCount: 1,
        })
        .onConflictDoNothing()
        .returning();
      if (insertedCh[0]) {
        chapterKeyToId.set(key, insertedCh[0].id);
      }
    }
  }

  const refreshedChapters = await db.select().from(bibleChapters);
  for (const c of refreshedChapters) {
    chapterKeyToId.set(`${c.bookId}:${c.chapterNumber}`, c.id);
  }

  // 3. Ensure all SEED_VERSES exist for WEB_BN, CAREY, and KJV
  const allVersions = await db.select().from(bibleVersions);
  const primaryVersion =
    allVersions.find((v) => v.code === 'WEB_BN') ?? allVersions[0];
  const careyVersion = allVersions.find((v) => v.code === 'CAREY');
  const kjvVersion = allVersions.find((v) => v.code === 'KJV');

  const existingVerses = await db.select().from(bibleVerses);
  const verseByVersionAndRef = new Map<string, typeof existingVerses[number]>();
  for (const ev of existingVerses) {
    verseByVersionAndRef.set(`${ev.versionId}:${ev.reference}`, ev);
  }

  const targetVersions = [primaryVersion, careyVersion, kjvVersion].filter(
    (ver): ver is NonNullable<typeof ver> => Boolean(ver)
  );

  for (const ver of targetVersions) {
    const isVariant = ver.code === 'CAREY' || ver.code === 'KJV';
    for (const v of SEED_VERSES) {
      const key = `${ver.id}:${v.reference}`;
      if (verseByVersionAndRef.has(key)) continue;

      const book = bookBySlug.get(v.bookSlug);
      if (!book) continue;
      const chapterId = chapterKeyToId.get(`${book.id}:${v.chapterNumber}`);
      if (!chapterId) continue;

      const variant = isVariant ? CAREY_KJV_VERSES_BY_REF[v.reference] : undefined;
      const [inserted] = await db
        .insert(bibleVerses)
        .values({
          bookId: book.id,
          chapterId,
          versionId: ver.id,
          verseNumber: v.verseNumber,
          reference: v.reference,
          textEn: variant?.textEn ?? v.textEn,
          textBn: variant?.textBn ?? v.textBn,
        })
        .returning();
      if (inserted) {
        verseByVersionAndRef.set(key, inserted);
      }
    }
  }

  // 4. Ensure all topic-verse mappings exist (linked to primaryVersion) with curated notes
  if (primaryVersion) {
    const existingMappings = await db.select().from(topicVerseMappings);
    const existingPairSet = new Set(
      existingMappings.map((m) => `${m.topicId}:${m.verseId}`)
    );

    for (const v of SEED_VERSES) {
      const primaryVerse = verseByVersionAndRef.get(`${primaryVersion.id}:${v.reference}`);
      if (!primaryVerse) continue;

      for (const topicSlug of v.topics) {
        const topic = topicBySlug.get(topicSlug);
        if (!topic) continue;

        const curated = CURATED_RELEVANCE_NOTES[`${topic.slug}|${v.reference}`];
        const noteEn =
          curated?.en ?? `Key verse on ${topic.nameEn} from ${v.reference}.`;
        const noteBn =
          curated?.bn ?? `${v.reference} থেকে ${topic.nameBn} বিষয়ক গুরুত্বপূর্ণ পদ।`;

        const pairKey = `${topic.id}:${primaryVerse.id}`;
        if (!existingPairSet.has(pairKey)) {
          await db
            .insert(topicVerseMappings)
            .values({
              topicId: topic.id,
              verseId: primaryVerse.id,
              relevanceNoteEn: noteEn,
              relevanceNoteBn: noteBn,
            })
            .onConflictDoNothing();
          existingPairSet.add(pairKey);
        } else if (curated) {
          const existingRow = existingMappings.find(
            (m) => m.topicId === topic.id && m.verseId === primaryVerse.id
          );
          if (existingRow && existingRow.relevanceNoteEn.startsWith('Key verse on ')) {
            await db
              .update(topicVerseMappings)
              .set({
                relevanceNoteEn: curated.en,
                relevanceNoteBn: curated.bn,
              })
              .where(eq(topicVerseMappings.id, existingRow.id));
          }
        }
      }
    }
  }

  await ensureAll1189ChaptersSeeded(allBooks);
  await ensureFullNonRepeatingQuestionBank(allBooks);
  await ensureExpandedKidsContentSeeded(allBooks);
  await db.execute(
    sql`UPDATE topics SET description_bn = replace(replace(description_bn, 'আয়াত', 'পদ'), 'আয়াত', 'পদ') WHERE description_bn LIKE '%আয়াত%' OR description_bn LIKE '%আয়াত%'`
  );
  await db.execute(
    sql`UPDATE topic_verse_mappings SET relevance_note_bn = replace(replace(relevance_note_bn, 'আয়াত', 'পদ'), 'আয়াত', 'পদ') WHERE relevance_note_bn LIKE '%আয়াত%' OR relevance_note_bn LIKE '%আয়াত%'`
  );
}

async function ensureExpandedKidsContentSeeded(
  allBooks: (typeof bibleBooks.$inferSelect)[]
): Promise<void> {
  const allTestaments = await db.select().from(testaments);
  const otTestament = allTestaments.find((t) => t.code === 'OT');
  const ntTestament = allTestaments.find((t) => t.code === 'NT');
  if (!otTestament || !ntTestament) return;

  const bookBySlug = new Map(allBooks.map((b) => [b.slug, b]));
  const allChapters = await db.select().from(bibleChapters);
  const chapterKeyToId = new Map(
    allChapters.map((c) => [`${c.bookId}:${c.chapterNumber}`, c.id])
  );

  // 1. Sync any newly added SEED_STORIES (especially new child golpo)
  const existingStories = await db.select().from(bibleStories);
  const existingStoryKeys = new Set(
    existingStories.map((s) => (s.kidsTopicKey || s.titleEn).toLowerCase())
  );

  for (const st of SEED_STORIES) {
    const key = (st.kidsTopicKey || st.titleEn).toLowerCase();
    if (existingStoryKeys.has(key)) continue;
    const book = bookBySlug.get(st.bookSlug);
    if (!book) continue;
    const chapterId = chapterKeyToId.get(`${book.id}:${st.chapterNumber}`);
    if (!chapterId) continue;

    await db.insert(bibleStories).values({
      bookId: book.id,
      chapterId,
      titleEn: st.titleEn,
      titleBn: st.titleBn,
      summaryEn: st.summaryEn,
      summaryBn: st.summaryBn,
      contentEn: st.contentEn,
      contentBn: st.contentBn,
      verseRange: st.verseRange,
      isKidsFriendly: st.isKidsFriendly,
      kidsTopicKey: st.kidsTopicKey,
    });
    existingStoryKeys.add(key);
  }

  // 2. Sync any newly added Kids Quiz questions
  const refreshedStories = await db.select().from(bibleStories);
  const storyByTitle = new Map(refreshedStories.map((s) => [s.titleEn, s]));

  const existingKidsQs = await db
    .select({ questionEn: quizQuestions.questionEn })
    .from(quizQuestions)
    .where(eq(quizQuestions.isKids, true));
  const existingKidsQSet = new Set(
    existingKidsQs.map((q) => q.questionEn.trim().toLowerCase())
  );

  const kidsToInsert: (typeof quizQuestions.$inferInsert)[] = [];
  for (const q of SEED_QUESTIONS) {
    if (!q.isKids) continue;
    const norm = q.questionEn.trim().toLowerCase();
    if (existingKidsQSet.has(norm)) continue;
    existingKidsQSet.add(norm);

    const book = bookBySlug.get(q.bookSlug);
    const chapterId =
      book && q.chapterNumber
        ? chapterKeyToId.get(`${book.id}:${q.chapterNumber}`) ?? null
        : null;
    const storyId = q.storyTitleEn
      ? storyByTitle.get(q.storyTitleEn)?.id ?? null
      : null;

    kidsToInsert.push({
      testamentId: q.testament === 'OT' ? otTestament.id : ntTestament.id,
      bookId: book?.id ?? null,
      chapterId,
      storyId,
      difficulty: q.difficulty,
      quizType: q.quizType,
      questionEn: q.questionEn,
      questionBn: q.questionBn,
      optionAEn: q.optionAEn,
      optionABn: q.optionABn,
      optionBEn: q.optionBEn,
      optionBBn: q.optionBBn,
      optionCEn: q.optionCEn,
      optionCBn: q.optionCBn,
      optionDEn: q.optionDEn,
      optionDBn: q.optionDBn,
      correctOption: q.correctOption,
      explanationEn: q.explanationEn,
      explanationBn: q.explanationBn,
      bibleReference: q.bibleReference,
      publishStatus: 'published',
      isAiGenerated: false,
      isKids: true,
      kidsTopicKey: q.kidsTopicKey || '',
      createdBy: 'system',
      reviewedBy: 'system',
    });
  }

  if (kidsToInsert.length > 0) {
    await db.insert(quizQuestions).values(kidsToInsert);
  }
}

async function ensureAll1189ChaptersSeeded(
  allBooks: (typeof bibleBooks.$inferSelect)[]
): Promise<void> {
  const existingChapters = await db.select().from(bibleChapters);
  if (existingChapters.length >= 1189) return;

  const completeIndex = loadCompleteBibleIndex();
  const existingByKey = new Map(
    existingChapters.map((c) => [`${c.bookId}:${c.chapterNumber}`, c])
  );

  const missingChapters: (typeof bibleChapters.$inferInsert)[] = [];
  const verseCountUpdates: { id: number; verseCount: number }[] = [];

  for (const book of allBooks) {
    const bookBundle = completeIndex.get(book.bookNumber);
    for (let chNum = 1; chNum <= book.chapterCount; chNum++) {
      const key = `${book.id}:${chNum}`;
      const chBundle = bookBundle?.get(chNum);
      const canonicalVerseCount = chBundle?.v.length ?? 0;

      const existing = existingByKey.get(key);
      if (!existing) {
        missingChapters.push({
          bookId: book.id,
          chapterNumber: chNum,
          titleEn: chBundle?.hEn || `${book.nameEn} Chapter ${chNum}`,
          titleBn: chBundle?.hBn || `${book.nameBn} অধ্যায় ${chNum}`,
          summaryEn: `Complete Scripture reading of ${book.nameEn} chapter ${chNum} (${canonicalVerseCount} verses).`,
          summaryBn: `${book.nameBn} ${chNum} অধ্যায়ের সম্পূর্ণ শাস্ত্রপাঠ (${canonicalVerseCount}টি পদ)।`,
          verseCount: canonicalVerseCount,
        });
      } else if (canonicalVerseCount > 0 && existing.verseCount !== canonicalVerseCount) {
        verseCountUpdates.push({ id: existing.id, verseCount: canonicalVerseCount });
      }
    }
  }

  // Batch insert missing chapters in chunks of 300
  for (let i = 0; i < missingChapters.length; i += 300) {
    await db
      .insert(bibleChapters)
      .values(missingChapters.slice(i, i + 300))
      .onConflictDoNothing();
  }

  // Sync canonical verse counts on pre-seeded chapters
  for (const upd of verseCountUpdates) {
    await db
      .update(bibleChapters)
      .set({ verseCount: upd.verseCount })
      .where(eq(bibleChapters.id, upd.id));
  }
}

async function ensureFullNonRepeatingQuestionBank(
  allBooks: (typeof bibleBooks.$inferSelect)[]
): Promise<void> {
  const existingCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(quizQuestions);
  const existingCount = existingCountRows[0]?.count ?? 0;
  if (existingCount >= 5000) return;

  const allTestaments = await db.select().from(testaments);
  const otTestament = allTestaments.find((t) => t.code === 'OT');
  const ntTestament = allTestaments.find((t) => t.code === 'NT');
  if (!otTestament || !ntTestament) return;

  const existingQuestions = await db
    .select({ questionEn: quizQuestions.questionEn })
    .from(quizQuestions);
  const existingQSet = new Set(
    existingQuestions.map((q) => q.questionEn.trim().toLowerCase())
  );

  const allChapters = await db.select().from(bibleChapters);
  const bookByNumber = new Map(allBooks.map((b) => [b.bookNumber, b]));
  const chapterKeyToId = new Map(
    allChapters.map((c) => [`${c.bookId}:${c.chapterNumber}`, c.id])
  );

  const generated = generateNonRepeatingQuestionBank();
  const rowsToInsert: (typeof quizQuestions.$inferInsert)[] = [];

  for (const q of generated) {
    const key = q.questionEn.trim().toLowerCase();
    if (existingQSet.has(key)) continue;
    existingQSet.add(key);

    const book = bookByNumber.get(q.bookNumber);
    const chapterId =
      book && q.chapterNumber
        ? chapterKeyToId.get(`${book.id}:${q.chapterNumber}`) ?? null
        : null;

    rowsToInsert.push({
      testamentId: q.testament === 'OT' ? otTestament.id : ntTestament.id,
      bookId: book?.id ?? null,
      chapterId,
      storyId: null,
      difficulty: q.difficulty,
      quizType: 'standard',
      questionEn: q.questionEn,
      questionBn: q.questionBn,
      optionAEn: q.optionAEn,
      optionABn: q.optionABn,
      optionBEn: q.optionBEn,
      optionBBn: q.optionBBn,
      optionCEn: q.optionCEn,
      optionCBn: q.optionCBn,
      optionDEn: q.optionDEn,
      optionDBn: q.optionDBn,
      correctOption: q.correctOption,
      explanationEn: q.explanationEn,
      explanationBn: q.explanationBn,
      bibleReference: q.bibleReference,
      publishStatus: 'published',
      isAiGenerated: false,
      isKids: false,
      kidsTopicKey: '',
      createdBy: 'system',
      reviewedBy: 'system',
    });
  }

  for (let i = 0; i < rowsToInsert.length; i += 400) {
    await db.insert(quizQuestions).values(rowsToInsert.slice(i, i + 400));
  }
}
