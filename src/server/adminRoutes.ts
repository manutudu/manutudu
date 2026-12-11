import { Router } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  auditLogs,
  bibleBooks,
  bibleChapters,
  bibleStories,
  bibleVerses,
  bibleVersions,
  certificates,
  learningLevels,
  learningStages,
  learningTracks,
  quizAttempts,
  quizQuestions,
  testaments,
  topics,
  topicVerseMappings,
  users,
} from '../db/schema.ts';
import { type AuthRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin());

async function logAudit(
  req: AuthRequest,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {}
) {
  try {
    await db.insert(auditLogs).values({
      actorUid: req.dbUser?.uid ?? 'unknown',
      actorEmail: req.dbUser?.email ?? 'unknown',
      action,
      targetType,
      targetId,
      detailsJson: JSON.stringify(details),
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

adminRouter.get('/dashboard', async (_req, res) => {
  try {
    const [
      usersCount,
      booksCount,
      chaptersCount,
      storiesCount,
      questionsCount,
      attemptsCount,
      certsCount,
      pendingQuestionsCount,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(bibleBooks),
      db.select({ count: sql<number>`count(*)::int` }).from(bibleChapters),
      db.select({ count: sql<number>`count(*)::int` }).from(bibleStories),
      db.select({ count: sql<number>`count(*)::int` }).from(quizQuestions),
      db.select({ count: sql<number>`count(*)::int` }).from(quizAttempts),
      db.select({ count: sql<number>`count(*)::int` }).from(certificates),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(quizQuestions)
        .where(eq(quizQuestions.publishStatus, 'draft')),
    ]);

    res.json({
      totalUsers: usersCount[0]?.count ?? 0,
      totalBooks: booksCount[0]?.count ?? 0,
      totalChapters: chaptersCount[0]?.count ?? 0,
      totalStories: storiesCount[0]?.count ?? 0,
      totalQuestions: questionsCount[0]?.count ?? 0,
      totalQuizAttempts: attemptsCount[0]?.count ?? 0,
      certificatesIssued: certsCount[0]?.count ?? 0,
      draftQuestionsPendingReview: pendingQuestionsCount[0]?.count ?? 0,
    });
  } catch (error) {
    console.error('GET /admin/dashboard error:', error);
    res.status(500).json({ error: 'Failed to load admin dashboard stats' });
  }
});

// Question Management
adminRouter.get('/questions', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(quizQuestions)
      .orderBy(desc(quizQuestions.id))
      .limit(200);
    res.json(rows);
  } catch (error) {
    console.error('GET /admin/questions error:', error);
    res.status(500).json({ error: 'Failed to load questions' });
  }
});

adminRouter.post(
  '/questions',
  requireAdmin(['super_admin', 'content_admin', 'quiz_editor']),
  async (req: AuthRequest, res) => {
    try {
      const b = req.body || {};
      if (!b.questionEn || !b.questionBn || !b.bibleReference || !b.correctOption) {
        return res.status(400).json({
          error: 'Bengali/English question, Bible reference, and correct option are required.',
        });
      }

      const normalizedCorrect = String(b.correctOption).toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(normalizedCorrect)) {
        return res.status(400).json({ error: 'correctOption must be A, B, C, or D.' });
      }
      const safeDifficulty = ['beginner', 'medium', 'advanced'].includes(b.difficulty)
        ? b.difficulty
        : 'beginner';

      const [created] = await db
        .insert(quizQuestions)
        .values({
          testamentId: Number.isInteger(Number(b.testamentId)) ? Number(b.testamentId) : null,
          bookId: Number.isInteger(Number(b.bookId)) ? Number(b.bookId) : null,
          chapterId: Number.isInteger(Number(b.chapterId)) ? Number(b.chapterId) : null,
          storyId: Number.isInteger(Number(b.storyId)) ? Number(b.storyId) : null,
          difficulty: safeDifficulty,
          quizType: b.isKids ? 'kids' : b.quizType || 'standard',
          questionEn: String(b.questionEn).trim(),
          questionBn: String(b.questionBn).trim(),
          optionAEn: String(b.optionAEn || '').trim(),
          optionABn: String(b.optionABn || '').trim(),
          optionBEn: String(b.optionBEn || '').trim(),
          optionBBn: String(b.optionBBn || '').trim(),
          optionCEn: String(b.optionCEn || '').trim(),
          optionCBn: String(b.optionCBn || '').trim(),
          optionDEn: String(b.optionDEn || '').trim(),
          optionDBn: String(b.optionDBn || '').trim(),
          correctOption: normalizedCorrect,
          explanationEn: String(b.explanationEn || '').trim(),
          explanationBn: String(b.explanationBn || '').trim(),
          bibleReference: String(b.bibleReference).trim(),
          publishStatus: b.publishStatus === 'published' && req.dbUser?.role !== 'quiz_editor' ? 'published' : 'draft',
          isAiGenerated: false,
          isKids: Boolean(b.isKids),
          kidsTopicKey: String(b.kidsTopicKey || ''),
          createdBy: req.dbUser?.email ?? 'admin',
        })
        .returning();

      await logAudit(req, 'CREATE_QUESTION', 'quiz_question', String(created.id), {
        bibleReference: created.bibleReference,
      });

      res.json(created);
    } catch (error) {
      console.error('POST /admin/questions error:', error);
      res.status(500).json({ error: 'Failed to create question' });
    }
  }
);

adminRouter.patch('/questions/:id/workflow', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid question ID' });
    const { publishStatus } = req.body || {};

    if (!['draft', 'review', 'approved', 'published'].includes(publishStatus)) {
      return res.status(400).json({ error: 'Invalid publish status' });
    }

    // Only Reviewer, Content Admin, or Super Admin can approve or publish AI-generated or drafted questions
    if (
      (publishStatus === 'approved' || publishStatus === 'published') &&
      !['super_admin', 'content_admin', 'reviewer'].includes(req.dbUser!.role)
    ) {
      return res.status(403).json({
        error: 'Reviewer or Admin approval is required before publishing questions.',
      });
    }

    const [updated] = await db
      .update(quizQuestions)
      .set({
        publishStatus,
        reviewedBy:
          publishStatus === 'approved' || publishStatus === 'published'
            ? req.dbUser!.email
            : undefined,
      })
      .where(eq(quizQuestions.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Question not found' });

    await logAudit(req, 'QUESTION_WORKFLOW_CHANGE', 'quiz_question', String(id), {
      publishStatus,
    });

    res.json(updated);
  } catch (error) {
    console.error('PATCH /admin/questions/:id/workflow error:', error);
    res.status(500).json({ error: 'Failed to update question workflow status' });
  }
});

adminRouter.delete(
  '/questions/:id',
  requireAdmin(['super_admin', 'content_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid question ID' });
      await db.delete(quizQuestions).where(eq(quizQuestions.id, id));
      await logAudit(req, 'DELETE_QUESTION', 'quiz_question', String(id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /admin/questions/:id error:', error);
      res.status(500).json({ error: 'Failed to delete question' });
    }
  }
);

// Bulk JSON Question Import (with duplicate detection, enters as 'review')
adminRouter.post(
  '/questions/import',
  requireAdmin(['super_admin', 'content_admin', 'quiz_editor']),
  async (req: AuthRequest, res) => {
    try {
      const items = Array.isArray(req.body?.questions) ? req.body.questions : [];
      if (items.length === 0) {
        return res.status(400).json({ error: 'Provide a non-empty questions array.' });
      }

      const existing = await db
        .select({ questionEn: quizQuestions.questionEn })
        .from(quizQuestions);
      const existingSet = new Set(existing.map((e) => e.questionEn.toLowerCase().trim()));

      const allTestaments = await db.select().from(testaments);
      const otId = allTestaments.find((t) => t.code === 'OT')?.id ?? null;
      const ntId = allTestaments.find((t) => t.code === 'NT')?.id ?? null;

      let inserted = 0;
      let skippedDuplicates = 0;

      for (const item of items.slice(0, 100)) {
        const qText = String(item.questionEn || '').trim();
        if (!qText || !item.questionBn || !item.bibleReference) continue;
        if (existingSet.has(qText.toLowerCase())) {
          skippedDuplicates += 1;
          continue;
        }
        existingSet.add(qText.toLowerCase());

        await db.insert(quizQuestions).values({
          testamentId: item.testament === 'NT' ? ntId : otId,
          difficulty: ['beginner', 'medium', 'advanced'].includes(item.difficulty)
            ? item.difficulty
            : 'beginner',
          quizType: item.isKids ? 'kids' : 'standard',
          questionEn: qText,
          questionBn: String(item.questionBn).trim(),
          optionAEn: String(item.optionAEn || '').trim(),
          optionABn: String(item.optionABn || '').trim(),
          optionBEn: String(item.optionBEn || '').trim(),
          optionBBn: String(item.optionBBn || '').trim(),
          optionCEn: String(item.optionCEn || '').trim(),
          optionCBn: String(item.optionCBn || '').trim(),
          optionDEn: String(item.optionDEn || '').trim(),
          optionDBn: String(item.optionDBn || '').trim(),
          correctOption: ['A', 'B', 'C', 'D'].includes(String(item.correctOption))
            ? String(item.correctOption)
            : 'A',
          explanationEn: String(item.explanationEn || '').trim(),
          explanationBn: String(item.explanationBn || '').trim(),
          bibleReference: String(item.bibleReference).trim(),
          publishStatus: 'review',
          isAiGenerated: false,
          isKids: Boolean(item.isKids),
          createdBy: req.dbUser?.email ?? 'import',
        });
        inserted += 1;
      }

      await logAudit(req, 'BULK_IMPORT_QUESTIONS', 'quiz_question', 'batch', {
        inserted,
        skippedDuplicates,
      });

      res.json({ inserted, skippedDuplicates });
    } catch (error) {
      console.error('POST /admin/questions/import error:', error);
      res.status(500).json({ error: 'Failed to import questions' });
    }
  }
);

// Gemini AI Question Draft Generator (Always saves as 'draft' for human Reviewer/Admin approval!)
adminRouter.post(
  '/questions/ai-generate',
  requireAdmin(['super_admin', 'content_admin', 'quiz_editor']),
  async (req: AuthRequest, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'GEMINI_API_KEY is not configured in server secrets.',
        });
      }

      const { bookName, chapterNumber, difficulty, count, testamentCode } = req.body || {};
      const safeCount = Math.min(Math.max(Number(count) || 3, 1), 5);
      const safeDifficulty = ['beginner', 'medium', 'advanced'].includes(difficulty)
        ? difficulty
        : 'beginner';

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `Generate ${safeCount} biblically accurate bilingual (English and Bengali) multiple-choice quiz questions based strictly on ${
        bookName || 'Genesis'
      }${chapterNumber ? ` Chapter ${chapterNumber}` : ''} at ${safeDifficulty} difficulty.
Rules:
1. Every question MUST have a verified, exact Bible reference (Book Chapter:Verse).
2. The Bengali and English versions must preserve the exact same meaning.
3. Provide exactly 4 options (A, B, C, D) and 1 correct answer letter.
4. Provide concise bilingual explanations referencing the Scripture.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionEn: { type: Type.STRING },
                questionBn: { type: Type.STRING },
                optionAEn: { type: Type.STRING },
                optionABn: { type: Type.STRING },
                optionBEn: { type: Type.STRING },
                optionBBn: { type: Type.STRING },
                optionCEn: { type: Type.STRING },
                optionCBn: { type: Type.STRING },
                optionDEn: { type: Type.STRING },
                optionDBn: { type: Type.STRING },
                correctOption: { type: Type.STRING },
                explanationEn: { type: Type.STRING },
                explanationBn: { type: Type.STRING },
                bibleReference: { type: Type.STRING },
              },
              required: [
                'questionEn',
                'questionBn',
                'optionAEn',
                'optionABn',
                'optionBEn',
                'optionBBn',
                'optionCEn',
                'optionCBn',
                'optionDEn',
                'optionDBn',
                'correctOption',
                'explanationEn',
                'explanationBn',
                'bibleReference',
              ],
            },
          },
        },
      });

      const rawJson = (response.text ?? '[]').trim();
      const parsedRaw = JSON.parse(rawJson);
      const parsed = Array.isArray(parsedRaw) ? (parsedRaw as Array<Record<string, string>>) : [];
      const allTestaments = await db.select().from(testaments);
      const targetTestament = allTestaments.find(
        (t) => t.code === (testamentCode === 'NT' ? 'NT' : 'OT')
      );

      const createdDrafts = [];
      for (const item of parsed) {
        if (!item?.questionEn || !item?.questionBn || !item?.bibleReference) continue;
        const correct = ['A', 'B', 'C', 'D'].includes(item.correctOption?.toUpperCase())
          ? item.correctOption.toUpperCase()
          : 'A';
        const [draft] = await db
          .insert(quizQuestions)
          .values({
            testamentId: targetTestament?.id ?? null,
            difficulty: safeDifficulty,
            quizType: 'standard',
            questionEn: item.questionEn,
            questionBn: item.questionBn,
            optionAEn: item.optionAEn,
            optionABn: item.optionABn,
            optionBEn: item.optionBEn,
            optionBBn: item.optionBBn,
            optionCEn: item.optionCEn,
            optionCBn: item.optionCBn,
            optionDEn: item.optionDEn,
            optionDBn: item.optionDBn,
            correctOption: correct,
            explanationEn: item.explanationEn,
            explanationBn: item.explanationBn,
            bibleReference: item.bibleReference,
            publishStatus: 'draft', // Mandatory: AI questions never auto-publish
            isAiGenerated: true,
            createdBy: req.dbUser?.email ?? 'ai-draft',
          })
          .returning();
        createdDrafts.push(draft);
      }

      await logAudit(req, 'AI_DRAFT_QUESTIONS', 'quiz_question', 'ai-batch', {
        count: createdDrafts.length,
        bookName,
      });

      res.json({ drafts: createdDrafts });
    } catch (error) {
      console.error('POST /admin/questions/ai-generate error:', error);
      res.status(500).json({ error: 'AI question draft generation failed' });
    }
  }
);

// Learning Levels Configuration
adminRouter.get('/levels', async (_req, res) => {
  try {
    const tracks = await db.select().from(learningTracks);
    const stages = await db.select().from(learningStages);
    const levels = await db.select().from(learningLevels);
    res.json({ tracks, stages, levels });
  } catch (error) {
    console.error('GET /admin/levels error:', error);
    res.status(500).json({ error: 'Failed to load learning levels' });
  }
});

adminRouter.patch(
  '/levels/:id',
  requireAdmin(['super_admin', 'content_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid level ID' });

      const { questionCount, difficulty, passingPercentage, isPublished } = req.body || {};
      const updates: Partial<typeof learningLevels.$inferInsert> = {};

      const parsedCount = Number(questionCount);
      if (questionCount !== undefined && Number.isInteger(parsedCount) && parsedCount >= 1 && parsedCount <= 200) {
        updates.questionCount = parsedCount;
      }
      if (['beginner', 'medium', 'advanced'].includes(difficulty)) {
        updates.difficulty = difficulty;
      }
      const parsedPass = Number(passingPercentage);
      if (passingPercentage !== undefined && !Number.isNaN(parsedPass) && parsedPass >= 0 && parsedPass <= 100) {
        updates.passingPercentage = parsedPass.toFixed(2);
      }
      if (typeof isPublished === 'boolean') {
        updates.isPublished = isPublished;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid level configuration fields provided' });
      }

      const [updated] = await db
        .update(learningLevels)
        .set(updates)
        .where(eq(learningLevels.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Level not found' });

      await logAudit(req, 'UPDATE_LEVEL_CONFIG', 'learning_level', String(id), updates);
      res.json(updated);
    } catch (error) {
      console.error('PATCH /admin/levels/:id error:', error);
      res.status(500).json({ error: 'Failed to update level config' });
    }
  }
);

// Certificates Management & Revocation
adminRouter.get('/certificates', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(certificates)
      .orderBy(desc(certificates.issuedAt));
    res.json(rows);
  } catch (error) {
    console.error('GET /admin/certificates error:', error);
    res.status(500).json({ error: 'Failed to load certificates' });
  }
});

adminRouter.post(
  '/certificates/:id/revoke',
  requireAdmin(['super_admin', 'content_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid certificate ID' });
      const { revoke, reason } = req.body || {};
      const isRevoked = revoke !== false;

      const [updated] = await db
        .update(certificates)
        .set({
          isRevoked,
          revokedReason: isRevoked ? String(reason || 'Revoked by administrator') : '',
        })
        .where(eq(certificates.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Certificate not found' });

      await logAudit(
        req,
        isRevoked ? 'REVOKE_CERTIFICATE' : 'RESTORE_CERTIFICATE',
        'certificate',
        updated.certificateId,
        { reason }
      );

      res.json(updated);
    } catch (error) {
      console.error('POST /admin/certificates/:id/revoke error:', error);
      res.status(500).json({ error: 'Failed to update certificate status' });
    }
  }
);

// User & Role Management
adminRouter.get('/users', async (_req, res) => {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt));
    res.json(rows);
  } catch (error) {
    console.error('GET /admin/users error:', error);
    res.status(500).json({ error: 'Failed to load users' });
  }
});

adminRouter.patch(
  '/users/:id/role',
  requireAdmin(['super_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid user ID' });
      const { role } = req.body || {};
      if (!['user', 'reviewer', 'quiz_editor', 'content_admin', 'super_admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      const [updated] = await db
        .update(users)
        .set({ role, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'User not found' });

      await logAudit(req, 'UPDATE_USER_ROLE', 'user', String(id), { role });
      res.json(updated);
    } catch (error) {
      console.error('PATCH /admin/users/:id/role error:', error);
      res.status(500).json({ error: 'Failed to update user role' });
    }
  }
);

// Bible Versions, Topics & Audit Logs
adminRouter.get('/translations', async (_req, res) => {
  try {
    const rows = await db.select().from(bibleVersions);
    const counts = await db
      .select({
        versionId: bibleVerses.versionId,
        count: sql<number>`count(*)::int`,
      })
      .from(bibleVerses)
      .groupBy(bibleVerses.versionId);
    const countMap = new Map(counts.map((c) => [c.versionId, c.count]));
    res.json(
      rows.map((r) => ({
        ...r,
        verseCount: countMap.get(r.id) ?? 0,
      }))
    );
  } catch (error) {
    console.error('GET /admin/translations error:', error);
    res.status(500).json({ error: 'Failed to load translations' });
  }
});

adminRouter.post(
  '/translations',
  requireAdmin(['super_admin', 'content_admin']),
  async (req: AuthRequest, res) => {
    try {
      const { code, nameEn, nameBn, language, licenseInfo, isPublicDomain } = req.body || {};
      const cleanCode = String(code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '')
        .slice(0, 24);
      if (!cleanCode || !nameEn || !nameBn) {
        return res.status(400).json({ error: 'Code, English name, and Bengali name are required.' });
      }
      const safeLang = ['en', 'bn', 'bilingual'].includes(language) ? language : 'bilingual';

      const [created] = await db
        .insert(bibleVersions)
        .values({
          code: cleanCode,
          nameEn: String(nameEn).trim().slice(0, 120),
          nameBn: String(nameBn).trim().slice(0, 120),
          language: safeLang,
          licenseInfo: String(licenseInfo || 'Public Domain').trim().slice(0, 160),
          isPublicDomain: Boolean(isPublicDomain ?? true),
          isActive: true,
        })
        .returning();

      await logAudit(req, 'CREATE_BIBLE_VERSION', 'bible_version', cleanCode);
      res.json(created);
    } catch (error) {
      console.error('POST /admin/translations error:', error);
      res.status(500).json({ error: 'Failed to create Bible version' });
    }
  }
);

adminRouter.patch(
  '/translations/:id',
  requireAdmin(['super_admin', 'content_admin']),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid version ID' });
      const { isActive, nameEn, nameBn } = req.body || {};
      const updates: Partial<typeof bibleVersions.$inferInsert> = {};
      if (typeof isActive === 'boolean') updates.isActive = isActive;
      if (typeof nameEn === 'string' && nameEn.trim()) updates.nameEn = nameEn.trim().slice(0, 120);
      if (typeof nameBn === 'string' && nameBn.trim()) updates.nameBn = nameBn.trim().slice(0, 120);

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid fields provided' });
      }

      const [updated] = await db
        .update(bibleVersions)
        .set(updates)
        .where(eq(bibleVersions.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Version not found' });

      await logAudit(req, 'UPDATE_BIBLE_VERSION', 'bible_version', updated.code, updates);
      res.json(updated);
    } catch (error) {
      console.error('PATCH /admin/translations/:id error:', error);
      res.status(500).json({ error: 'Failed to update Bible version' });
    }
  }
);

adminRouter.get('/topics', async (_req, res) => {
  try {
    const allTopics = await db.select().from(topics);
    const mappings = await db.select().from(topicVerseMappings);
    const verses = await db.select().from(bibleVerses);
    res.json({ topics: allTopics, mappings, verses });
  } catch (error) {
    console.error('GET /admin/topics error:', error);
    res.status(500).json({ error: 'Failed to load topics admin data' });
  }
});

adminRouter.get('/stories', async (_req, res) => {
  try {
    const stories = await db.select().from(bibleStories).orderBy(desc(bibleStories.id));
    const books = await db.select().from(bibleBooks);
    const chapters = await db.select().from(bibleChapters);
    res.json({ stories, books, chapters });
  } catch (error) {
    console.error('GET /admin/stories error:', error);
    res.status(500).json({ error: 'Failed to load stories' });
  }
});

adminRouter.get('/audit-logs', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
    res.json(rows);
  } catch (error) {
    console.error('GET /admin/audit-logs error:', error);
    res.status(500).json({ error: 'Failed to load audit logs' });
  }
});
