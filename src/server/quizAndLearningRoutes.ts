import { Router } from 'express';
import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  bibleBooks,
  bibleChapters,
  bibleStories,
  bibleVerses,
  bookmarks,
  certificates,
  learningLevels,
  learningStages,
  learningTracks,
  levelProgress,
  quizAttempts,
  quizQuestions,
  stageProgress,
  testaments,
  userAnswers,
  userProfiles,
  users,
} from '../db/schema.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import { type AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';

export const learningRouter = Router();

learningRouter.use(async (_req, _res, next) => {
  try {
    await ensureDatabaseSeeded();
    next();
  } catch (err) {
    next(err);
  }
});

// Strip correct answer and explanations before quiz submission
function sanitizeQuestionForClient(q: typeof quizQuestions.$inferSelect) {
  return {
    id: q.id,
    difficulty: q.difficulty,
    quizType: q.quizType,
    isKids: q.isKids,
    questionEn: q.questionEn,
    questionBn: q.questionBn,
    options: [
      { key: 'A', labelEn: q.optionAEn, labelBn: q.optionABn },
      { key: 'B', labelEn: q.optionBEn, labelBn: q.optionBBn },
      { key: 'C', labelEn: q.optionCEn, labelBn: q.optionCBn },
      { key: 'D', labelEn: q.optionDEn, labelBn: q.optionDBn },
    ],
  };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function deduplicateQuestions(
  items: (typeof quizQuestions.$inferSelect)[]
): (typeof quizQuestions.$inferSelect)[] {
  const seenIds = new Set<number>();
  const seenTexts = new Set<string>();
  const result: (typeof quizQuestions.$inferSelect)[] = [];
  for (const q of items) {
    const textKey = q.questionEn.trim().toLowerCase();
    if (seenIds.has(q.id) || seenTexts.has(textKey)) continue;
    seenIds.add(q.id);
    seenTexts.add(textKey);
    result.push(q);
  }
  return result;
}

function extractAttemptQuestionHistory(
  attempts: { questionIdsJson: string }[]
): { seenQuestionIds: Set<number>; lastAttemptIds: Set<number> } {
  const seenQuestionIds = new Set<number>();
  const lastAttemptIds = new Set<number>();
  attempts.forEach((att, idx) => {
    try {
      const ids = JSON.parse(att.questionIdsJson) as number[];
      if (!Array.isArray(ids)) return;
      for (const id of ids) {
        seenQuestionIds.add(id);
        if (idx === 0) lastAttemptIds.add(id);
      }
    } catch {
      // Ignore malformed JSON
    }
  });
  return { seenQuestionIds, lastAttemptIds };
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPinHash(pin: string, stored: string): boolean {
  if (!stored) return false;
  if (stored.startsWith('scrypt:')) {
    const [, salt, hexHash] = stored.split(':');
    if (!salt || !hexHash) return false;
    const candidate = crypto.scryptSync(pin, salt, 32);
    const expected = Buffer.from(hexHash, 'hex');
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  }
  const a = Buffer.from(pin);
  const b = Buffer.from(stored);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sanitizeProfile(profile?: typeof userProfiles.$inferSelect | null) {
  if (!profile) return null;
  const { parentalPin, ...rest } = profile;
  return {
    ...rest,
    hasParentalPin: Boolean(parentalPin),
  };
}

// Profile endpoints
learningRouter.get('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, dbUser.id))
      .limit(1);

    res.json({
      user: dbUser,
      profile: sanitizeProfile(profile),
    });
  } catch (error) {
    console.error('GET /auth/profile error:', error);
    res.status(500).json({ error: 'Failed to load user profile' });
  }
});

learningRouter.put('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const { displayName, preferredLanguage, churchOrGroup, bio, parentalPin, kidsModeLocked } =
      req.body || {};

    const nextLang = preferredLanguage === 'bn' ? 'bn' : preferredLanguage === 'en' ? 'en' : dbUser.preferredLanguage;
    const nextName =
      typeof displayName === 'string' && displayName.trim().length > 0
        ? displayName.trim().slice(0, 80)
        : dbUser.displayName;

    const [updatedUser] = await db
      .update(users)
      .set({
        displayName: nextName,
        preferredLanguage: nextLang,
        updatedAt: new Date(),
      })
      .where(eq(users.id, dbUser.id))
      .returning();

    const profileUpdates: Partial<typeof userProfiles.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof churchOrGroup === 'string') {
      profileUpdates.churchOrGroup = churchOrGroup.trim().slice(0, 120);
    }
    if (typeof bio === 'string') {
      profileUpdates.bio = bio.trim().slice(0, 300);
    }
    if (typeof parentalPin === 'string' && parentalPin.trim().length >= 4) {
      profileUpdates.parentalPin = hashPin(parentalPin.trim().slice(0, 12));
    }
    if (typeof kidsModeLocked === 'boolean') {
      profileUpdates.kidsModeLocked = kidsModeLocked;
    }

    const [updatedProfile] = await db
      .update(userProfiles)
      .set(profileUpdates)
      .where(eq(userProfiles.userId, dbUser.id))
      .returning();

    res.json({ user: updatedUser, profile: sanitizeProfile(updatedProfile) });
  } catch (error) {
    console.error('PUT /auth/profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

learningRouter.post('/auth/verify-pin', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, dbUser.id))
      .limit(1);

    if (!profile || !profile.parentalPin) {
      return res.json({ verified: true });
    }
    const verified = verifyPinHash(pin, profile.parentalPin);
    res.json({ verified });
  } catch (error) {
    console.error('POST /auth/verify-pin error:', error);
    res.status(500).json({ error: 'Failed to verify PIN' });
  }
});

// Bookmarks
learningRouter.get('/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const rows = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.userId, dbUser.id))
      .orderBy(desc(bookmarks.createdAt));

    const verses = await db.select().from(bibleVerses);
    const stories = await db.select().from(bibleStories);
    const books = await db.select().from(bibleBooks);
    const verseMap = new Map(verses.map((v) => [v.id, v]));
    const storyMap = new Map(stories.map((s) => [s.id, s]));
    const bookMap = new Map(books.map((b) => [b.id, b]));

    res.json(
      rows.map((b) => {
        const verse = b.verseId ? verseMap.get(b.verseId) : null;
        const story = b.storyId ? storyMap.get(b.storyId) : null;
        const book = verse
          ? bookMap.get(verse.bookId)
          : story
            ? bookMap.get(story.bookId)
            : null;
        return {
          ...b,
          verse,
          story,
          book,
        };
      })
    );
  } catch (error) {
    console.error('GET /bookmarks error:', error);
    res.status(500).json({ error: 'Failed to load bookmarks' });
  }
});

learningRouter.post('/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const { itemType, verseId, storyId, note } = req.body || {};

    if (itemType !== 'verse' && itemType !== 'story') {
      return res.status(400).json({ error: 'Invalid bookmark type' });
    }

    const parsedVerseId = verseId !== undefined ? Number(verseId) : null;
    const parsedStoryId = storyId !== undefined ? Number(storyId) : null;

    if (itemType === 'verse') {
      if (!Number.isInteger(parsedVerseId) || (parsedVerseId ?? 0) <= 0) {
        return res.status(400).json({ error: 'Invalid verse ID' });
      }
      const existing = await db
        .select()
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, dbUser.id), eq(bookmarks.verseId, parsedVerseId!)))
        .limit(1);
      if (existing[0]) return res.json(existing[0]);
    }
    if (itemType === 'story') {
      if (!Number.isInteger(parsedStoryId) || (parsedStoryId ?? 0) <= 0) {
        return res.status(400).json({ error: 'Invalid story ID' });
      }
      const existing = await db
        .select()
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, dbUser.id), eq(bookmarks.storyId, parsedStoryId!)))
        .limit(1);
      if (existing[0]) return res.json(existing[0]);
    }

    const [created] = await db
      .insert(bookmarks)
      .values({
        userId: dbUser.id,
        itemType,
        verseId: itemType === 'verse' ? parsedVerseId : null,
        storyId: itemType === 'story' ? parsedStoryId : null,
        note: typeof note === 'string' ? note.slice(0, 240) : '',
      })
      .returning();
    res.json(created);
  } catch (error) {
    console.error('POST /bookmarks error:', error);
    res.status(500).json({ error: 'Failed to save bookmark' });
  }
});

learningRouter.delete('/bookmarks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid bookmark ID' });

    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, dbUser.id)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /bookmarks/:id error:', error);
    res.status(500).json({ error: 'Failed to delete bookmark' });
  }
});

// Helper to compute unlock status per user for tracks -> stages -> levels
async function buildLearningHierarchy(userId?: number) {
  const allTracks = await db.select().from(learningTracks).orderBy(asc(learningTracks.id));
  const allStages = await db.select().from(learningStages).orderBy(asc(learningStages.sortOrder));
  const allLevels = await db.select().from(learningLevels).orderBy(asc(learningLevels.levelNumber));
  const allTestaments = await db.select().from(testaments);
  const testamentMap = new Map(allTestaments.map((t) => [t.id, t]));

  const completedLevelsSet = new Set<number>();
  const bestScoreMap = new Map<number, string>();
  const completedStagesSet = new Set<number>();
  const inProgressAttemptByLevel = new Map<number, number>();

  if (userId) {
    const lvlProg = await db
      .select()
      .from(levelProgress)
      .where(eq(levelProgress.userId, userId));
    for (const lp of lvlProg) {
      if (lp.isCompleted) completedLevelsSet.add(lp.levelId);
      bestScoreMap.set(lp.levelId, String(lp.bestPercentage));
    }

    const stProg = await db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.userId, userId));
    for (const sp of stProg) {
      if (sp.isCompleted) completedStagesSet.add(sp.stageId);
    }

    const activeAttempts = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.status, 'in_progress')));
    for (const att of activeAttempts) {
      if (att.levelId) {
        inProgressAttemptByLevel.set(att.levelId, att.id);
      }
    }
  }

  return allTracks.map((track) => {
    const trackStages = allStages.filter((s) => s.trackId === track.id);
    const tInfo = testamentMap.get(track.testamentId);

    const stagesWithLevels = trackStages.map((stage, stageIdx) => {
      const stageLevels = allLevels.filter((l) => l.stageId === stage.id && l.isPublished);
      const prevStage = stageIdx > 0 ? trackStages[stageIdx - 1] : null;
      const isStageUnlocked =
        stageIdx === 0 || (prevStage ? completedStagesSet.has(prevStage.id) : false);

      let completedCount = 0;
      const levelsEnriched = stageLevels.map((lvl, lvlIdx) => {
        const isCompleted = completedLevelsSet.has(lvl.id);
        if (isCompleted) completedCount += 1;

        const prevLevel = lvlIdx > 0 ? stageLevels[lvlIdx - 1] : null;
        const isLevelUnlocked =
          isStageUnlocked &&
          (lvlIdx === 0 || (prevLevel ? completedLevelsSet.has(prevLevel.id) : false));

        return {
          ...lvl,
          isCompleted,
          isUnlocked: isLevelUnlocked,
          bestPercentage: bestScoreMap.get(lvl.id) ?? null,
          resumableAttemptId: inProgressAttemptByLevel.get(lvl.id) ?? null,
        };
      });

      const stageTotal = stageLevels.length;
      const stageIsCompleted =
        completedStagesSet.has(stage.id) || (stageTotal > 0 && completedCount === stageTotal);

      return {
        ...stage,
        isUnlocked: isStageUnlocked,
        isCompleted: stageIsCompleted,
        completedLevels: completedCount,
        totalLevels: stageTotal,
        completionPercentage:
          stageTotal > 0 ? Number(((completedCount / stageTotal) * 100).toFixed(2)) : 0,
        levels: levelsEnriched,
      };
    });

    return {
      ...track,
      testamentCode: tInfo?.code ?? 'OT',
      stages: stagesWithLevels,
    };
  });
}

learningRouter.get('/learning/tracks', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const tracks = await buildLearningHierarchy(req.dbUser?.id);
    res.json(tracks);
  } catch (error) {
    console.error('GET /learning/tracks error:', error);
    res.status(500).json({ error: 'Failed to load learning tracks' });
  }
});

learningRouter.get('/learning/progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const tracks = await buildLearningHierarchy(dbUser.id);

    const attempts = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.userId, dbUser.id), eq(quizAttempts.status, 'completed')))
      .orderBy(desc(quizAttempts.completedAt));

    const userCerts = await db
      .select()
      .from(certificates)
      .where(eq(certificates.userId, dbUser.id))
      .orderBy(desc(certificates.issuedAt));

    let totalQuestions = 0;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalSkipped = 0;
    for (const a of attempts) {
      totalQuestions += a.totalQuestions;
      totalCorrect += a.correctAnswers;
      totalWrong += a.wrongAnswers;
      totalSkipped += a.skippedAnswers;
    }

    const averageScore =
      totalQuestions > 0 ? Number(((totalCorrect / totalQuestions) * 100).toFixed(2)) : 0;

    // Stage summaries across tracks
    const stageCompletion = {
      beginner: 0,
      medium: 0,
      advanced: 0,
    };
    const stageCounts = { beginner: 0, medium: 0, advanced: 0 };
    const testamentProgress: Record<string, { completedLevels: number; totalLevels: number; percentage: number }> = {
      OT: { completedLevels: 0, totalLevels: 0, percentage: 0 },
      NT: { completedLevels: 0, totalLevels: 0, percentage: 0 },
    };

    let totalCompletedLevels = 0;
    for (const tr of tracks) {
      let tComp = 0;
      let tTot = 0;
      for (const st of tr.stages) {
        tComp += st.completedLevels;
        tTot += st.totalLevels;
        if (st.code === 'beginner' || st.code === 'medium' || st.code === 'advanced') {
          stageCompletion[st.code] += st.completedLevels;
          stageCounts[st.code] += st.totalLevels;
        }
      }
      totalCompletedLevels += tComp;
      testamentProgress[tr.testamentCode] = {
        completedLevels: tComp,
        totalLevels: tTot,
        percentage: tTot > 0 ? Number(((tComp / tTot) * 100).toFixed(2)) : 0,
      };
    }

    res.json({
      beginnerPercentage:
        stageCounts.beginner > 0
          ? Number(((stageCompletion.beginner / stageCounts.beginner) * 100).toFixed(2))
          : 0,
      mediumPercentage:
        stageCounts.medium > 0
          ? Number(((stageCompletion.medium / stageCounts.medium) * 100).toFixed(2))
          : 0,
      advancedPercentage:
        stageCounts.advanced > 0
          ? Number(((stageCompletion.advanced / stageCounts.advanced) * 100).toFixed(2))
          : 0,
      oldTestamentProgress: testamentProgress.OT,
      newTestamentProgress: testamentProgress.NT,
      completedLevels: totalCompletedLevels,
      totalQuestions,
      correctAnswers: totalCorrect,
      wrongAnswers: totalWrong,
      skippedAnswers: totalSkipped,
      averageScore,
      earnedCertificates: userCerts,
      recentHistory: attempts.slice(0, 15),
    });
  } catch (error) {
    console.error('GET /learning/progress error:', error);
    res.status(500).json({ error: 'Failed to load progress dashboard' });
  }
});

// Start or resume a Learning Track Level Quiz
learningRouter.post('/learning/levels/:id/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const levelId = Number(req.params.id);
    if (!Number.isInteger(levelId)) return res.status(400).json({ error: 'Invalid level ID' });

    const forceNew = Boolean(req.body?.forceNew);
    const tracks = await buildLearningHierarchy(dbUser.id);

    let foundTrack: (typeof tracks)[number] | null = null;
    let foundStage: (typeof tracks)[number]['stages'][number] | null = null;
    let foundLevel: (typeof tracks)[number]['stages'][number]['levels'][number] | null = null;

    for (const tr of tracks) {
      for (const st of tr.stages) {
        const lvl = st.levels.find((l) => l.id === levelId);
        if (lvl) {
          foundTrack = tr;
          foundStage = st;
          foundLevel = lvl;
          break;
        }
      }
      if (foundLevel) break;
    }

    if (!foundTrack || !foundStage || !foundLevel) {
      return res.status(404).json({ error: 'Learning level not found' });
    }
    if (!foundLevel.isUnlocked) {
      return res.status(403).json({
        error: 'This level is locked. Complete the previous level or stage first.',
      });
    }

    // Resume incomplete attempt if present unless forceNew
    if (!forceNew && foundLevel.resumableAttemptId) {
      const [existingAttempt] = await db
        .select()
        .from(quizAttempts)
        .where(eq(quizAttempts.id, foundLevel.resumableAttemptId))
        .limit(1);
      if (existingAttempt && existingAttempt.status === 'in_progress') {
        const qIds = JSON.parse(existingAttempt.questionIdsJson) as number[];
        const qRows =
          qIds.length > 0
            ? await db.select().from(quizQuestions).where(inArray(quizQuestions.id, qIds))
            : [];
        const qMap = new Map(qRows.map((q) => [q.id, q]));
        const ordered = qIds.map((id) => qMap.get(id)).filter(Boolean) as typeof qRows;
        const answers = await db
          .select()
          .from(userAnswers)
          .where(eq(userAnswers.attemptId, existingAttempt.id));

        return res.json({
          attempt: existingAttempt,
          questions: ordered.map(sanitizeQuestionForClient),
          answeredIds: answers.map((a) => ({
            questionId: a.questionId,
            selectedOption: a.selectedOption,
            isSkipped: a.isSkipped,
          })),
        });
      }
    }

    // Gather all previously used questions for this user & track so no level repeats a question
    const priorTrackAttempts = await db
      .select({ questionIdsJson: quizAttempts.questionIdsJson })
      .from(quizAttempts)
      .where(and(eq(quizAttempts.userId, dbUser.id), eq(quizAttempts.trackId, foundTrack.id)))
      .orderBy(desc(quizAttempts.startedAt));

    const { seenQuestionIds, lastAttemptIds } = extractAttemptQuestionHistory(priorTrackAttempts);

    // Gather published questions for this Testament + difficulty
    const primaryPoolRaw = await db
      .select()
      .from(quizQuestions)
      .where(
        and(
          eq(quizQuestions.testamentId, foundTrack.testamentId),
          eq(quizQuestions.difficulty, foundLevel.difficulty),
          eq(quizQuestions.publishStatus, 'published'),
          eq(quizQuestions.isKids, false)
        )
      );
    const primaryPool = deduplicateQuestions(primaryPoolRaw);
    const unseenPrimary = shuffleArray(primaryPool.filter((q) => !seenQuestionIds.has(q.id)));

    let chosen = [...unseenPrimary];

    // If unseen questions in this difficulty tier are insufficient, pull unseen questions from the same Testament
    if (chosen.length < foundLevel.questionCount) {
      const sameTestamentRaw = await db
        .select()
        .from(quizQuestions)
        .where(
          and(
            eq(quizQuestions.testamentId, foundTrack.testamentId),
            eq(quizQuestions.publishStatus, 'published'),
            eq(quizQuestions.isKids, false)
          )
        );
      const sameTestamentPool = deduplicateQuestions(sameTestamentRaw);
      const chosenIds = new Set(chosen.map((q) => q.id));
      const unseenSameTestament = shuffleArray(
        sameTestamentPool.filter((q) => !chosenIds.has(q.id) && !seenQuestionIds.has(q.id))
      );
      chosen = deduplicateQuestions([...chosen, ...unseenSameTestament]);

      // Only if the entire 2,850+ testament bank was played through, fall back away from the most recent attempt first
      if (chosen.length < foundLevel.questionCount) {
        const chosenIdsAfterUnseen = new Set(chosen.map((q) => q.id));
        const olderPrimary = shuffleArray(
          primaryPool.filter(
            (q) => !chosenIdsAfterUnseen.has(q.id) && !lastAttemptIds.has(q.id)
          )
        );
        const remainingPrimary = shuffleArray(
          primaryPool.filter((q) => !chosenIdsAfterUnseen.has(q.id) && lastAttemptIds.has(q.id))
        );
        chosen = deduplicateQuestions([...chosen, ...olderPrimary, ...remainingPrimary]);
      }
    }

    // Never repeat the same question within a single attempt
    const selectedQuestions = chosen.slice(0, foundLevel.questionCount);
    if (selectedQuestions.length === 0) {
      return res.status(400).json({ error: 'No published questions available for this level yet.' });
    }

    const questionIds = selectedQuestions.map((q) => q.id);
    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId: dbUser.id,
        trackId: foundTrack.id,
        stageId: foundStage.id,
        levelId: foundLevel.id,
        mode: 'learning_track',
        titleEn: `${foundTrack.testamentCode === 'OT' ? 'Old Testament' : 'New Testament'} · ${foundLevel.titleEn}`,
        titleBn: `${foundTrack.testamentCode === 'OT' ? 'পুরাতন নিয়ম' : 'নতুন নিয়ম'} · ${foundLevel.titleBn}`,
        questionIdsJson: JSON.stringify(questionIds),
        status: 'in_progress',
        totalQuestions: questionIds.length,
      })
      .returning();

    res.json({
      attempt,
      questions: selectedQuestions.map(sanitizeQuestionForClient),
      answeredIds: [],
    });
  } catch (error) {
    console.error('POST /learning/levels/:id/start error:', error);
    res.status(500).json({ error: 'Failed to start learning level quiz' });
  }
});

// Start Book / Chapter / Story / Testament / Kids Quiz
learningRouter.post('/quizzes/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const {
      mode,
      testamentCode,
      bookId,
      chapterId,
      storyId,
      kidsTopicKey,
      difficulty,
      questionLimit,
    } = req.body || {};

    let pool: (typeof quizQuestions.$inferSelect)[] = [];
    let titleEn = 'Bible Quiz';
    let titleBn = 'বাইবেল কুইজ';

    const parsedBookId = Number(bookId);
    const parsedChapterId = Number(chapterId);
    const parsedStoryId = Number(storyId);

    if (mode === 'kids') {
      const conditions = [
        eq(quizQuestions.isKids, true),
        eq(quizQuestions.publishStatus, 'published'),
      ];
      if (typeof kidsTopicKey === 'string' && kidsTopicKey.trim()) {
        conditions.push(eq(quizQuestions.kidsTopicKey, kidsTopicKey.trim()));
        const [st] = await db
          .select()
          .from(bibleStories)
          .where(eq(bibleStories.kidsTopicKey, kidsTopicKey.trim()))
          .limit(1);
        if (st) {
          titleEn = `Kids Story: ${st.titleEn}`;
          titleBn = `শিশুদের গল্প: ${st.titleBn}`;
        }
      } else {
        titleEn = 'Kids Bible Adventure';
        titleBn = 'শিশুদের বাইবেল কুইজ';
      }
      pool = await db.select().from(quizQuestions).where(and(...conditions));
    } else if (mode === 'story' && Number.isInteger(parsedStoryId) && parsedStoryId > 0) {
      const [st] = await db
        .select()
        .from(bibleStories)
        .where(eq(bibleStories.id, parsedStoryId))
        .limit(1);
      if (!st) return res.status(404).json({ error: 'Story not found' });
      titleEn = `Story Quiz: ${st.titleEn}`;
      titleBn = `গল্প কুইজ: ${st.titleBn}`;
      // Rule: Story Quiz must NEVER include questions outside story source or duplicate questions
      pool = await db
        .select()
        .from(quizQuestions)
        .where(
          and(
            eq(quizQuestions.storyId, st.id),
            eq(quizQuestions.publishStatus, 'published')
          )
        );
    } else if (mode === 'chapter' && Number.isInteger(parsedChapterId) && parsedChapterId > 0) {
      const [ch] = await db
        .select()
        .from(bibleChapters)
        .where(eq(bibleChapters.id, parsedChapterId))
        .limit(1);
      if (!ch) return res.status(404).json({ error: 'Chapter not found' });
      const [bk] = await db.select().from(bibleBooks).where(eq(bibleBooks.id, ch.bookId)).limit(1);
      titleEn = `${bk?.nameEn ?? ''} Chapter ${ch.chapterNumber} Quiz`;
      titleBn = `${bk?.nameBn ?? ''} অধ্যায় ${ch.chapterNumber} কুইজ`;
      pool = await db
        .select()
        .from(quizQuestions)
        .where(
          and(
            eq(quizQuestions.chapterId, ch.id),
            eq(quizQuestions.publishStatus, 'published')
          )
        );
    } else if (mode === 'book' && Number.isInteger(parsedBookId) && parsedBookId > 0) {
      const [bk] = await db
        .select()
        .from(bibleBooks)
        .where(eq(bibleBooks.id, parsedBookId))
        .limit(1);
      if (!bk) return res.status(404).json({ error: 'Book not found' });
      titleEn = `Complete Book Quiz: ${bk.nameEn}`;
      titleBn = `সম্পূর্ণ বই কুইজ: ${bk.nameBn}`;
      pool = await db
        .select()
        .from(quizQuestions)
        .where(
          and(
            eq(quizQuestions.bookId, bk.id),
            eq(quizQuestions.publishStatus, 'published')
          )
        );
    } else if (mode === 'testament') {
      const code = testamentCode === 'NT' ? 'NT' : 'OT';
      const [t] = await db.select().from(testaments).where(eq(testaments.code, code)).limit(1);
      if (!t) return res.status(404).json({ error: 'Testament not found' });
      titleEn = `${t.nameEn} Quiz`;
      titleBn = `${t.nameBn} কুইজ`;
      const conds = [
        eq(quizQuestions.testamentId, t.id),
        eq(quizQuestions.publishStatus, 'published'),
        eq(quizQuestions.isKids, false),
      ];
      if (difficulty === 'beginner' || difficulty === 'medium' || difficulty === 'advanced') {
        conds.push(eq(quizQuestions.difficulty, difficulty));
      }
      pool = await db.select().from(quizQuestions).where(and(...conds));
    } else {
      return res.status(400).json({ error: 'Unsupported quiz mode or missing target ID' });
    }

    if (pool.length === 0) {
      return res.status(404).json({
        error: 'No published questions are available for this selection yet.',
      });
    }

    const priorModeAttempts = await db
      .select({ questionIdsJson: quizAttempts.questionIdsJson })
      .from(quizAttempts)
      .where(and(eq(quizAttempts.userId, dbUser.id), eq(quizAttempts.mode, String(mode))))
      .orderBy(desc(quizAttempts.startedAt))
      .limit(40);

    const { seenQuestionIds, lastAttemptIds } = extractAttemptQuestionHistory(priorModeAttempts);
    const dedupedPool = deduplicateQuestions(pool);
    const unseen = shuffleArray(dedupedPool.filter((q) => !seenQuestionIds.has(q.id)));
    const olderSeen = shuffleArray(
      dedupedPool.filter((q) => seenQuestionIds.has(q.id) && !lastAttemptIds.has(q.id))
    );
    const lastSeen = shuffleArray(dedupedPool.filter((q) => lastAttemptIds.has(q.id)));

    const limit = Math.min(Math.max(Number(questionLimit) || 50, 1), 50);
    const selected = deduplicateQuestions([...unseen, ...olderSeen, ...lastSeen]).slice(0, limit);
    const questionIds = selected.map((q) => q.id);

    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId: dbUser.id,
        bookId: Number.isInteger(parsedBookId) && parsedBookId > 0 ? parsedBookId : null,
        chapterId: Number.isInteger(parsedChapterId) && parsedChapterId > 0 ? parsedChapterId : null,
        storyId: Number.isInteger(parsedStoryId) && parsedStoryId > 0 ? parsedStoryId : null,
        mode: String(mode),
        titleEn,
        titleBn,
        questionIdsJson: JSON.stringify(questionIds),
        status: 'in_progress',
        totalQuestions: questionIds.length,
      })
      .returning();

    res.json({
      attempt,
      questions: selected.map(sanitizeQuestionForClient),
      answeredIds: [],
    });
  } catch (error) {
    console.error('POST /quizzes/start error:', error);
    res.status(500).json({ error: 'Failed to start quiz' });
  }
});

// Submit answer for one question in an attempt (Server-Side Validation)
learningRouter.post('/attempts/:id/answer', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const attemptId = Number(req.params.id);
    if (!Number.isInteger(attemptId)) return res.status(400).json({ error: 'Invalid attempt ID' });

    const { questionId, selectedOption, skipped } = req.body || {};
    const qId = Number(questionId);
    if (!Number.isInteger(qId)) return res.status(400).json({ error: 'Invalid question ID' });

    const [attempt] = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.userId, dbUser.id)))
      .limit(1);

    if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
    if (attempt.status === 'completed') {
      return res.status(400).json({ error: 'This attempt has already been completed' });
    }

    const allowedIds = JSON.parse(attempt.questionIdsJson) as number[];
    if (!allowedIds.includes(qId)) {
      return res.status(400).json({ error: 'Question does not belong to this attempt' });
    }

    const [question] = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.id, qId))
      .limit(1);
    if (!question) return res.status(404).json({ error: 'Question not found' });

    const isSkipped = Boolean(skipped) || !selectedOption;
    const normalizedOption =
      !isSkipped && ['A', 'B', 'C', 'D'].includes(String(selectedOption))
        ? String(selectedOption)
        : null;
    const isCorrect = !isSkipped && normalizedOption === question.correctOption;

    // Prevent double-counting: check if answer already exists for (attemptId, questionId)
    const existingAnswer = await db
      .select()
      .from(userAnswers)
      .where(and(eq(userAnswers.attemptId, attempt.id), eq(userAnswers.questionId, qId)))
      .limit(1);

    if (existingAnswer[0]) {
      return res.json({
        alreadyAnswered: true,
        isCorrect: existingAnswer[0].isCorrect,
        isSkipped: existingAnswer[0].isSkipped,
        correctOption: question.correctOption,
        explanationEn: question.explanationEn,
        explanationBn: question.explanationBn,
        bibleReference: question.bibleReference,
      });
    }

    await db.insert(userAnswers).values({
      attemptId: attempt.id,
      questionId: qId,
      selectedOption: normalizedOption,
      isCorrect,
      isSkipped,
    });

    res.json({
      alreadyAnswered: false,
      isCorrect,
      isSkipped,
      correctOption: question.correctOption,
      explanationEn: question.explanationEn,
      explanationBn: question.explanationBn,
      bibleReference: question.bibleReference,
    });
  } catch (error) {
    console.error('POST /attempts/:id/answer error:', error);
    res.status(500).json({ error: 'Failed to verify answer' });
  }
});

// Complete an attempt, compute server-side score, unlock next level/stage, and issue certificates
learningRouter.post('/attempts/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const attemptId = Number(req.params.id);
    if (!Number.isInteger(attemptId)) return res.status(400).json({ error: 'Invalid attempt ID' });

    const [attempt] = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.userId, dbUser.id)))
      .limit(1);
    if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
    if (attempt.status === 'completed') {
      return res.json({
        attempt,
        newlyIssuedCertificates: [],
        levelCompleted: attempt.mode === 'learning_track',
        completedLevelInfo: null,
        nextUnlockedLevel: null,
      });
    }

    const qIds = JSON.parse(attempt.questionIdsJson) as number[];
    const totalQuestions = qIds.length;

    const answers = await db
      .select()
      .from(userAnswers)
      .where(eq(userAnswers.attemptId, attempt.id));

    const answerMap = new Map(answers.map((a) => [a.questionId, a]));

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    for (const qId of qIds) {
      const ans = answerMap.get(qId);
      if (!ans || ans.isSkipped || !ans.selectedOption) {
        skippedCount += 1;
      } else if (ans.isCorrect) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }
    }

    // Strict server-side percentage formula rounded to 2 decimal places
    const percentage =
      totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(2)) : 0;

    const [completedAttempt] = await db
      .update(quizAttempts)
      .set({
        status: 'completed',
        totalQuestions,
        correctAnswers: correctCount,
        wrongAnswers: wrongCount,
        skippedAnswers: skippedCount,
        percentage: percentage.toFixed(2),
        completedAt: new Date(),
      })
      .where(eq(quizAttempts.id, attempt.id))
      .returning();

    const newlyIssuedCertificates: (typeof certificates.$inferSelect)[] = [];
    let levelCompleted = false;
    let completedLevelInfo: {
      levelNumber: number;
      titleEn: string;
      titleBn: string;
      stageNameEn: string;
      stageNameBn: string;
    } | null = null;
    let nextUnlockedLevel: {
      id: number;
      levelNumber: number;
      titleEn: string;
      titleBn: string;
      questionCount: number;
      stageNameEn: string;
      stageNameBn: string;
      isNewStage: boolean;
    } | null = null;

    // Award Kids Mode Stars & Badges
    if (attempt.mode === 'kids' && correctCount > 0) {
      const [prof] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, dbUser.id))
        .limit(1);
      if (prof) {
        const nextStars = prof.kidsStars + correctCount;
        const badges = new Set<string>(JSON.parse(prof.kidsBadgesJson || '[]'));
        if (nextStars >= 3) badges.add('Rising Star');
        if (nextStars >= 10) badges.add('Bible Explorer');
        if (nextStars >= 20) badges.add('Kindness Champion');
        await db
          .update(userProfiles)
          .set({
            kidsStars: nextStars,
            kidsBadgesJson: JSON.stringify(Array.from(badges)),
            updatedAt: new Date(),
          })
          .where(eq(userProfiles.userId, dbUser.id));
      }
    }

    // Update Learning Track Level/Stage Progress & Issue Stage Certificates (ONLY for learning_track mode!)
    if (
      attempt.mode === 'learning_track' &&
      attempt.trackId &&
      attempt.stageId &&
      attempt.levelId
    ) {
      const [level] = await db
        .select()
        .from(learningLevels)
        .where(eq(learningLevels.id, attempt.levelId))
        .limit(1);

      const [currentStage] = await db
        .select()
        .from(learningStages)
        .where(eq(learningStages.id, attempt.stageId))
        .limit(1);

      const passingMin = Number(level?.passingPercentage ?? 0);
      const passedLevel = percentage >= passingMin;

      if (passedLevel && level) {
        levelCompleted = true;
        completedLevelInfo = {
          levelNumber: level.levelNumber,
          titleEn: level.titleEn,
          titleBn: level.titleBn,
          stageNameEn: currentStage?.nameEn ?? '',
          stageNameBn: currentStage?.nameBn ?? '',
        };
        const [existingLP] = await db
          .select()
          .from(levelProgress)
          .where(
            and(
              eq(levelProgress.userId, dbUser.id),
              eq(levelProgress.levelId, attempt.levelId)
            )
          )
          .limit(1);

        if (!existingLP) {
          await db.insert(levelProgress).values({
            userId: dbUser.id,
            trackId: attempt.trackId,
            stageId: attempt.stageId,
            levelId: attempt.levelId,
            bestAttemptId: completedAttempt.id,
            bestPercentage: percentage.toFixed(2),
            isCompleted: true,
            completedAt: new Date(),
          });
        } else if (percentage >= Number(existingLP.bestPercentage)) {
          await db
            .update(levelProgress)
            .set({
              bestAttemptId: completedAttempt.id,
              bestPercentage: percentage.toFixed(2),
              isCompleted: true,
              completedAt: existingLP.completedAt ?? new Date(),
            })
            .where(eq(levelProgress.id, existingLP.id));
        }

        // Check if ALL published levels in this Stage are completed
        const stageLevels = await db
          .select()
          .from(learningLevels)
          .where(
            and(
              eq(learningLevels.stageId, attempt.stageId),
              eq(learningLevels.isPublished, true)
            )
          );

        const userStageLPs = await db
          .select()
          .from(levelProgress)
          .where(
            and(
              eq(levelProgress.userId, dbUser.id),
              eq(levelProgress.stageId, attempt.stageId),
              eq(levelProgress.isCompleted, true)
            )
          );

        const completedLevelIds = new Set(userStageLPs.map((lp) => lp.levelId));
        const allStageLevelsCompleted =
          stageLevels.length > 0 && stageLevels.every((l) => completedLevelIds.has(l.id));

        await db
          .insert(stageProgress)
          .values({
            userId: dbUser.id,
            trackId: attempt.trackId,
            stageId: attempt.stageId,
            completedLevels: completedLevelIds.size,
            totalLevels: stageLevels.length,
            isCompleted: allStageLevelsCompleted,
            completedAt: allStageLevelsCompleted ? new Date() : null,
          })
          .onConflictDoUpdate({
            target: [stageProgress.userId, stageProgress.stageId],
            set: {
              completedLevels: completedLevelIds.size,
              totalLevels: stageLevels.length,
              isCompleted: allStageLevelsCompleted,
              completedAt: allStageLevelsCompleted ? new Date() : null,
            },
          });

        // Issue Stage Certificate if completed & not yet issued
        if (allStageLevelsCompleted) {
          const [stage] = await db
            .select()
            .from(learningStages)
            .where(eq(learningStages.id, attempt.stageId))
            .limit(1);
          const [track] = await db
            .select()
            .from(learningTracks)
            .where(eq(learningTracks.id, attempt.trackId))
            .limit(1);
          const [testament] = track
            ? await db
                .select()
                .from(testaments)
                .where(eq(testaments.id, track.testamentId))
                .limit(1)
            : [];

          if (stage && track && testament) {
            const existingCert = await db
              .select()
              .from(certificates)
              .where(
                and(
                  eq(certificates.userId, dbUser.id),
                  eq(certificates.trackId, track.id),
                  eq(certificates.certificateType, stage.code)
                )
              )
              .limit(1);

            if (!existingCert[0]) {
              // Gather exact valid best attempts (one per level) so no attempt is counted twice
              const attemptIds = Array.from(
                new Set(
                  userStageLPs
                    .map((lp) => lp.bestAttemptId)
                    .filter((id): id is number => Boolean(id))
                )
              );

              const validAttempts =
                attemptIds.length > 0
                  ? await db
                      .select()
                      .from(quizAttempts)
                      .where(inArray(quizAttempts.id, attemptIds))
                  : [];

              let sumTotal = 0;
              let sumCorrect = 0;
              let sumWrong = 0;
              let sumSkipped = 0;
              for (const va of validAttempts) {
                sumTotal += va.totalQuestions;
                sumCorrect += va.correctAnswers;
                sumWrong += va.wrongAnswers;
                sumSkipped += va.skippedAnswers;
              }

              const stagePct =
                sumTotal > 0 ? Number(((sumCorrect / sumTotal) * 100).toFixed(2)) : 0;

              const uniqueCertId = `BQM-${testament.code}-${stage.code
                .slice(0, 3)
                .toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

              const [createdCert] = await db
                .insert(certificates)
                .values({
                  certificateId: uniqueCertId,
                  userId: dbUser.id,
                  userName: dbUser.displayName,
                  trackId: track.id,
                  stageId: stage.id,
                  certificateType: stage.code,
                  testamentCode: testament.code,
                  stageNameEn: stage.nameEn,
                  stageNameBn: stage.nameBn,
                  totalQuestions: sumTotal,
                  correctAnswers: sumCorrect,
                  wrongAnswers: sumWrong,
                  skippedAnswers: sumSkipped,
                  finalPercentage: stagePct.toFixed(2),
                  includedAttemptIdsJson: JSON.stringify(attemptIds),
                })
                .returning();

              newlyIssuedCertificates.push(createdCert);
            }

            // Check if ALL 3 stages in this track are completed -> Issue Special Complete Achievement Certificate
            const allTrackStages = await db
              .select()
              .from(learningStages)
              .where(eq(learningStages.trackId, track.id));
            const completedTrackStages = await db
              .select()
              .from(stageProgress)
              .where(
                and(
                  eq(stageProgress.userId, dbUser.id),
                  eq(stageProgress.trackId, track.id),
                  eq(stageProgress.isCompleted, true)
                )
              );

            if (
              allTrackStages.length >= 3 &&
              completedTrackStages.length >= allTrackStages.length
            ) {
              const existingComplete = await db
                .select()
                .from(certificates)
                .where(
                  and(
                    eq(certificates.userId, dbUser.id),
                    eq(certificates.trackId, track.id),
                    eq(certificates.certificateType, 'complete_achievement')
                  )
                )
                .limit(1);

              if (!existingComplete[0]) {
                const allTrackLPs = await db
                  .select()
                  .from(levelProgress)
                  .where(
                    and(
                      eq(levelProgress.userId, dbUser.id),
                      eq(levelProgress.trackId, track.id),
                      eq(levelProgress.isCompleted, true)
                    )
                  );
                const allAttemptIds = Array.from(
                  new Set(
                    allTrackLPs
                      .map((lp) => lp.bestAttemptId)
                      .filter((id): id is number => Boolean(id))
                  )
                );
                const validTrackAttempts =
                  allAttemptIds.length > 0
                    ? await db
                        .select()
                        .from(quizAttempts)
                        .where(inArray(quizAttempts.id, allAttemptIds))
                    : [];

                let tTotal = 0;
                let tCorrect = 0;
                let tWrong = 0;
                let tSkipped = 0;
                for (const va of validTrackAttempts) {
                  tTotal += va.totalQuestions;
                  tCorrect += va.correctAnswers;
                  tWrong += va.wrongAnswers;
                  tSkipped += va.skippedAnswers;
                }
                const tPct =
                  tTotal > 0 ? Number(((tCorrect / tTotal) * 100).toFixed(2)) : 0;

                const completeCertId = `BQM-${testament.code}-MASTER-${crypto
                  .randomBytes(4)
                  .toString('hex')
                  .toUpperCase()}`;

                const [createdMaster] = await db
                  .insert(certificates)
                  .values({
                    certificateId: completeCertId,
                    userId: dbUser.id,
                    userName: dbUser.displayName,
                    trackId: track.id,
                    stageId: null,
                    certificateType: 'complete_achievement',
                    testamentCode: testament.code,
                    stageNameEn: 'Complete Achievement (All Stages)',
                    stageNameBn: 'সম্পূর্ণ কৃতিত্ব (সকল ধাপ)',
                    totalQuestions: tTotal,
                    correctAnswers: tCorrect,
                    wrongAnswers: tWrong,
                    skippedAnswers: tSkipped,
                    finalPercentage: tPct.toFixed(2),
                    includedAttemptIdsJson: JSON.stringify(allAttemptIds),
                  })
                  .returning();

                newlyIssuedCertificates.push(createdMaster);
              }
            }
          }
        }

        // Determine the next unlocked level (either next level in this stage or first level of next stage)
        const stageLevelsSorted = [...stageLevels].sort(
          (a, b) => a.levelNumber - b.levelNumber
        );
        const nextInStage = stageLevelsSorted.find(
          (l) => l.levelNumber > level.levelNumber
        );

        if (nextInStage && currentStage) {
          nextUnlockedLevel = {
            id: nextInStage.id,
            levelNumber: nextInStage.levelNumber,
            titleEn: nextInStage.titleEn,
            titleBn: nextInStage.titleBn,
            questionCount: nextInStage.questionCount,
            stageNameEn: currentStage.nameEn,
            stageNameBn: currentStage.nameBn,
            isNewStage: false,
          };
        } else if (allStageLevelsCompleted && currentStage) {
          const trackStagesSorted = await db
            .select()
            .from(learningStages)
            .where(eq(learningStages.trackId, attempt.trackId))
            .orderBy(asc(learningStages.sortOrder));
          const nextStage = trackStagesSorted.find(
            (s) => s.sortOrder > currentStage.sortOrder
          );
          if (nextStage) {
            const [firstNextStageLvl] = await db
              .select()
              .from(learningLevels)
              .where(
                and(
                  eq(learningLevels.stageId, nextStage.id),
                  eq(learningLevels.isPublished, true)
                )
              )
              .orderBy(asc(learningLevels.levelNumber))
              .limit(1);
            if (firstNextStageLvl) {
              nextUnlockedLevel = {
                id: firstNextStageLvl.id,
                levelNumber: firstNextStageLvl.levelNumber,
                titleEn: firstNextStageLvl.titleEn,
                titleBn: firstNextStageLvl.titleBn,
                questionCount: firstNextStageLvl.questionCount,
                stageNameEn: nextStage.nameEn,
                stageNameBn: nextStage.nameBn,
                isNewStage: true,
              };
            }
          }
        }
      }
    }

    res.json({
      attempt: completedAttempt,
      newlyIssuedCertificates,
      levelCompleted,
      completedLevelInfo,
      nextUnlockedLevel,
    });
  } catch (error) {
    console.error('POST /attempts/:id/complete error:', error);
    res.status(500).json({ error: 'Failed to complete quiz attempt' });
  }
});

// Get Attempt Result & Review (only reveals answers after completion!)
learningRouter.get('/attempts/:id/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const attemptId = Number(req.params.id);
    if (!Number.isInteger(attemptId)) return res.status(400).json({ error: 'Invalid attempt ID' });

    const [attempt] = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.userId, dbUser.id)))
      .limit(1);
    if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
    if (attempt.status !== 'completed') {
      return res.status(400).json({ error: 'Complete the quiz before viewing answers' });
    }

    const qIds = JSON.parse(attempt.questionIdsJson) as number[];
    const questions =
      qIds.length > 0
        ? await db.select().from(quizQuestions).where(inArray(quizQuestions.id, qIds))
        : [];
    const answers = await db
      .select()
      .from(userAnswers)
      .where(eq(userAnswers.attemptId, attempt.id));

    const qMap = new Map(questions.map((q) => [q.id, q]));
    const aMap = new Map(answers.map((a) => [a.questionId, a]));

    const reviewItems = qIds
      .map((id) => {
        const q = qMap.get(id);
        if (!q) return null;
        const a = aMap.get(id);
        return {
          questionId: q.id,
          questionEn: q.questionEn,
          questionBn: q.questionBn,
          options: [
            { key: 'A', labelEn: q.optionAEn, labelBn: q.optionABn },
            { key: 'B', labelEn: q.optionBEn, labelBn: q.optionBBn },
            { key: 'C', labelEn: q.optionCEn, labelBn: q.optionCBn },
            { key: 'D', labelEn: q.optionDEn, labelBn: q.optionDBn },
          ],
          selectedOption: a?.selectedOption ?? null,
          isCorrect: a?.isCorrect ?? false,
          isSkipped: !a || a.isSkipped || !a.selectedOption,
          correctOption: q.correctOption,
          explanationEn: q.explanationEn,
          explanationBn: q.explanationBn,
          bibleReference: q.bibleReference,
        };
      })
      .filter(Boolean);

    res.json({ attempt, reviewItems });
  } catch (error) {
    console.error('GET /attempts/:id/review error:', error);
    res.status(500).json({ error: 'Failed to load attempt review' });
  }
});

learningRouter.get('/attempts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const rows = await db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, dbUser.id))
      .orderBy(desc(quizAttempts.startedAt))
      .limit(50);
    res.json(rows);
  } catch (error) {
    console.error('GET /attempts error:', error);
    res.status(500).json({ error: 'Failed to load quiz history' });
  }
});

// Certificates
learningRouter.get('/certificates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    const rows = await db
      .select()
      .from(certificates)
      .where(eq(certificates.userId, dbUser.id))
      .orderBy(desc(certificates.issuedAt));
    res.json(rows);
  } catch (error) {
    console.error('GET /certificates error:', error);
    res.status(500).json({ error: 'Failed to load certificates' });
  }
});

// Public Certificate Verification Endpoint
learningRouter.get('/certificates/verify/:certificateId', async (req, res) => {
  try {
    const certificateId = req.params.certificateId.trim();
    if (!certificateId || certificateId.length > 64) {
      return res.status(400).json({ valid: false, error: 'Invalid certificate ID format.' });
    }
    const [cert] = await db
      .select()
      .from(certificates)
      .where(eq(certificates.certificateId, certificateId))
      .limit(1);

    if (!cert) {
      return res.status(404).json({
        valid: false,
        error: 'Certificate ID not found in registry.',
      });
    }

    res.json({
      valid: !cert.isRevoked,
      certificate: {
        certificateId: cert.certificateId,
        userName: cert.userName,
        certificateType: cert.certificateType,
        testamentCode: cert.testamentCode,
        stageNameEn: cert.stageNameEn,
        stageNameBn: cert.stageNameBn,
        totalQuestions: cert.totalQuestions,
        correctAnswers: cert.correctAnswers,
        wrongAnswers: cert.wrongAnswers,
        skippedAnswers: cert.skippedAnswers,
        finalPercentage: cert.finalPercentage,
        isRevoked: cert.isRevoked,
        revokedReason: cert.revokedReason,
        issuedAt: cert.issuedAt,
      },
    });
  } catch (error) {
    console.error('GET /certificates/verify/:certificateId error:', error);
    res.status(500).json({ error: 'Failed to verify certificate' });
  }
});
