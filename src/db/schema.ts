import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users & Profiles
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Learner'),
  preferredLanguage: text('preferred_language').notNull().default('en'), // 'en' | 'bn'
  role: text('role').notNull().default('user'), // 'user' | 'reviewer' | 'quiz_editor' | 'content_admin' | 'super_admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  churchOrGroup: text('church_or_group').default(''),
  bio: text('bio').default(''),
  kidsStars: integer('kids_stars').notNull().default(0),
  kidsBadgesJson: text('kids_badges_json').notNull().default('[]'),
  parentalPin: text('parental_pin').default(''),
  kidsModeLocked: boolean('kids_mode_locked').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Bible Structure Hierarchy
export const testaments = pgTable('testaments', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(), // 'OT' | 'NT'
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  bookCount: integer('book_count').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const bibleVersions = pgTable('bible_versions', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(), // 'WEB' | 'KJV' | 'BN_OV'
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  language: text('language').notNull(), // 'en' | 'bn' | 'bilingual'
  licenseInfo: text('license_info').notNull(),
  isPublicDomain: boolean('is_public_domain').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
});

export const bibleBooks = pgTable(
  'bible_books',
  {
    id: serial('id').primaryKey(),
    testamentId: integer('testament_id')
      .references(() => testaments.id, { onDelete: 'cascade' })
      .notNull(),
    bookNumber: integer('book_number').notNull().unique(), // 1..66
    slug: text('slug').notNull().unique(),
    nameEn: text('name_en').notNull(),
    nameBn: text('name_bn').notNull(),
    abbreviation: text('abbreviation').notNull(),
    chapterCount: integer('chapter_count').notNull(),
    summaryEn: text('summary_en').notNull(),
    summaryBn: text('summary_bn').notNull(),
    isPilotContent: boolean('is_pilot_content').notNull().default(false),
  },
  (table) => [index('idx_books_testament').on(table.testamentId)]
);

export const bibleChapters = pgTable(
  'bible_chapters',
  {
    id: serial('id').primaryKey(),
    bookId: integer('book_id')
      .references(() => bibleBooks.id, { onDelete: 'cascade' })
      .notNull(),
    chapterNumber: integer('chapter_number').notNull(),
    titleEn: text('title_en').notNull(),
    titleBn: text('title_bn').notNull(),
    summaryEn: text('summary_en').notNull(),
    summaryBn: text('summary_bn').notNull(),
    verseCount: integer('verse_count').notNull().default(0),
  },
  (table) => [uniqueIndex('uq_book_chapter').on(table.bookId, table.chapterNumber)]
);

export const bibleVerses = pgTable(
  'bible_verses',
  {
    id: serial('id').primaryKey(),
    bookId: integer('book_id')
      .references(() => bibleBooks.id, { onDelete: 'cascade' })
      .notNull(),
    chapterId: integer('chapter_id')
      .references(() => bibleChapters.id, { onDelete: 'cascade' })
      .notNull(),
    versionId: integer('version_id')
      .references(() => bibleVersions.id, { onDelete: 'cascade' })
      .notNull(),
    verseNumber: integer('verse_number').notNull(),
    reference: text('reference').notNull(), // e.g., "Genesis 1:1"
    textEn: text('text_en').notNull(),
    textBn: text('text_bn').notNull(),
  },
  (table) => [
    index('idx_verses_chapter').on(table.chapterId),
    index('idx_verses_book').on(table.bookId),
  ]
);

export const bibleStories = pgTable(
  'bible_stories',
  {
    id: serial('id').primaryKey(),
    bookId: integer('book_id')
      .references(() => bibleBooks.id, { onDelete: 'cascade' })
      .notNull(),
    chapterId: integer('chapter_id')
      .references(() => bibleChapters.id, { onDelete: 'cascade' })
      .notNull(),
    titleEn: text('title_en').notNull(),
    titleBn: text('title_bn').notNull(),
    summaryEn: text('summary_en').notNull(),
    summaryBn: text('summary_bn').notNull(),
    contentEn: text('content_en').notNull(),
    contentBn: text('content_bn').notNull(),
    verseRange: text('verse_range').notNull(), // e.g., "Genesis 1:1-31"
    isKidsFriendly: boolean('is_kids_friendly').notNull().default(false),
    kidsTopicKey: text('kids_topic_key').default(''),
  },
  (table) => [index('idx_stories_chapter').on(table.chapterId)]
);

// 3. Three-Level Learning Track System
export const learningTracks = pgTable('learning_tracks', {
  id: serial('id').primaryKey(),
  testamentId: integer('testament_id')
    .references(() => testaments.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  code: text('code').notNull().unique(), // 'OT_TRACK' | 'NT_TRACK'
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  descriptionEn: text('description_en').notNull(),
  descriptionBn: text('description_bn').notNull(),
});

export const learningStages = pgTable(
  'learning_stages',
  {
    id: serial('id').primaryKey(),
    trackId: integer('track_id')
      .references(() => learningTracks.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull(), // 'beginner' | 'medium' | 'advanced'
    nameEn: text('name_en').notNull(),
    nameBn: text('name_bn').notNull(),
    levelCount: integer('level_count').notNull(), // 10, 15, 20
    initialQuestions: integer('initial_questions').notNull(), // 10, 15, 20
    questionIncrement: integer('question_increment').notNull().default(5),
    sortOrder: integer('sort_order').notNull(),
    passingPercentage: numeric('passing_percentage', { precision: 5, scale: 2 })
      .notNull()
      .default('0.00'),
  },
  (table) => [uniqueIndex('uq_track_stage_code').on(table.trackId, table.code)]
);

export const learningLevels = pgTable(
  'learning_levels',
  {
    id: serial('id').primaryKey(),
    stageId: integer('stage_id')
      .references(() => learningStages.id, { onDelete: 'cascade' })
      .notNull(),
    levelNumber: integer('level_number').notNull(),
    questionCount: integer('question_count').notNull(),
    difficulty: text('difficulty').notNull(), // 'beginner' | 'medium' | 'advanced'
    passingPercentage: numeric('passing_percentage', { precision: 5, scale: 2 })
      .notNull()
      .default('0.00'),
    isPublished: boolean('is_published').notNull().default(true),
    titleEn: text('title_en').notNull(),
    titleBn: text('title_bn').notNull(),
  },
  (table) => [uniqueIndex('uq_stage_level_num').on(table.stageId, table.levelNumber)]
);

// 4. Quiz Engine & Questions
export const quizQuestions = pgTable(
  'quiz_questions',
  {
    id: serial('id').primaryKey(),
    testamentId: integer('testament_id')
      .references(() => testaments.id, { onDelete: 'set null' }),
    bookId: integer('book_id').references(() => bibleBooks.id, { onDelete: 'set null' }),
    chapterId: integer('chapter_id').references(() => bibleChapters.id, { onDelete: 'set null' }),
    storyId: integer('story_id').references(() => bibleStories.id, { onDelete: 'set null' }),
    difficulty: text('difficulty').notNull().default('beginner'), // 'beginner' | 'medium' | 'advanced'
    quizType: text('quiz_type').notNull().default('standard'), // 'standard' | 'story' | 'chapter' | 'book' | 'kids'
    questionEn: text('question_en').notNull(),
    questionBn: text('question_bn').notNull(),
    optionAEn: text('option_a_en').notNull(),
    optionABn: text('option_a_bn').notNull(),
    optionBEn: text('option_b_en').notNull(),
    optionBBn: text('option_b_bn').notNull(),
    optionCEn: text('option_c_en').notNull(),
    optionCBn: text('option_c_bn').notNull(),
    optionDEn: text('option_d_en').notNull(),
    optionDBn: text('option_d_bn').notNull(),
    correctOption: text('correct_option').notNull(), // 'A' | 'B' | 'C' | 'D'
    explanationEn: text('explanation_en').notNull(),
    explanationBn: text('explanation_bn').notNull(),
    bibleReference: text('bible_reference').notNull(),
    publishStatus: text('publish_status').notNull().default('published'), // 'draft' | 'review' | 'approved' | 'published'
    isAiGenerated: boolean('is_ai_generated').notNull().default(false),
    isKids: boolean('is_kids').notNull().default(false),
    kidsTopicKey: text('kids_topic_key').default(''),
    createdBy: text('created_by').default('system'),
    reviewedBy: text('reviewed_by').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_questions_testament_diff').on(table.testamentId, table.difficulty),
    index('idx_questions_status').on(table.publishStatus),
    index('idx_questions_kids').on(table.isKids, table.kidsTopicKey),
  ]
);

export const quizAttempts = pgTable(
  'quiz_attempts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    trackId: integer('track_id').references(() => learningTracks.id, { onDelete: 'set null' }),
    stageId: integer('stage_id').references(() => learningStages.id, { onDelete: 'set null' }),
    levelId: integer('level_id').references(() => learningLevels.id, { onDelete: 'set null' }),
    bookId: integer('book_id').references(() => bibleBooks.id, { onDelete: 'set null' }),
    chapterId: integer('chapter_id').references(() => bibleChapters.id, { onDelete: 'set null' }),
    storyId: integer('story_id').references(() => bibleStories.id, { onDelete: 'set null' }),
    mode: text('mode').notNull(), // 'learning_track' | 'book' | 'chapter' | 'story' | 'testament' | 'kids'
    titleEn: text('title_en').notNull(),
    titleBn: text('title_bn').notNull(),
    questionIdsJson: text('question_ids_json').notNull(),
    status: text('status').notNull().default('in_progress'), // 'in_progress' | 'completed'
    totalQuestions: integer('total_questions').notNull().default(0),
    correctAnswers: integer('correct_answers').notNull().default(0),
    wrongAnswers: integer('wrong_answers').notNull().default(0),
    skippedAnswers: integer('skipped_answers').notNull().default(0),
    percentage: numeric('percentage', { precision: 5, scale: 2 }).notNull().default('0.00'),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    completedAt: timestamp('completed_at'),
  },
  (table) => [
    index('idx_attempts_user').on(table.userId),
    index('idx_attempts_level').on(table.userId, table.levelId),
  ]
);

export const userAnswers = pgTable(
  'user_answers',
  {
    id: serial('id').primaryKey(),
    attemptId: integer('attempt_id')
      .references(() => quizAttempts.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: integer('question_id')
      .references(() => quizQuestions.id, { onDelete: 'cascade' })
      .notNull(),
    selectedOption: text('selected_option'), // 'A'|'B'|'C'|'D'|null
    isCorrect: boolean('is_correct').notNull().default(false),
    isSkipped: boolean('is_skipped').notNull().default(false),
    answeredAt: timestamp('answered_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('uq_attempt_question').on(table.attemptId, table.questionId)]
);

// 5. Progress & Certificates
export const levelProgress = pgTable(
  'level_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    trackId: integer('track_id')
      .references(() => learningTracks.id, { onDelete: 'cascade' })
      .notNull(),
    stageId: integer('stage_id')
      .references(() => learningStages.id, { onDelete: 'cascade' })
      .notNull(),
    levelId: integer('level_id')
      .references(() => learningLevels.id, { onDelete: 'cascade' })
      .notNull(),
    bestAttemptId: integer('best_attempt_id').references(() => quizAttempts.id, {
      onDelete: 'set null',
    }),
    bestPercentage: numeric('best_percentage', { precision: 5, scale: 2 })
      .notNull()
      .default('0.00'),
    isCompleted: boolean('is_completed').notNull().default(false),
    completedAt: timestamp('completed_at'),
  },
  (table) => [uniqueIndex('uq_user_level_progress').on(table.userId, table.levelId)]
);

export const stageProgress = pgTable(
  'stage_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    trackId: integer('track_id')
      .references(() => learningTracks.id, { onDelete: 'cascade' })
      .notNull(),
    stageId: integer('stage_id')
      .references(() => learningStages.id, { onDelete: 'cascade' })
      .notNull(),
    completedLevels: integer('completed_levels').notNull().default(0),
    totalLevels: integer('total_levels').notNull(),
    isCompleted: boolean('is_completed').notNull().default(false),
    completedAt: timestamp('completed_at'),
  },
  (table) => [uniqueIndex('uq_user_stage_progress').on(table.userId, table.stageId)]
);

export const certificates = pgTable(
  'certificates',
  {
    id: serial('id').primaryKey(),
    certificateId: text('certificate_id').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    userName: text('user_name').notNull(),
    trackId: integer('track_id')
      .references(() => learningTracks.id, { onDelete: 'cascade' })
      .notNull(),
    stageId: integer('stage_id').references(() => learningStages.id, {
      onDelete: 'set null',
    }),
    certificateType: text('certificate_type').notNull(), // 'beginner'|'medium'|'advanced'|'complete_achievement'
    testamentCode: text('testament_code').notNull(), // 'OT'|'NT'
    stageNameEn: text('stage_name_en').notNull(),
    stageNameBn: text('stage_name_bn').notNull(),
    totalQuestions: integer('total_questions').notNull(),
    correctAnswers: integer('correct_answers').notNull(),
    wrongAnswers: integer('wrong_answers').notNull(),
    skippedAnswers: integer('skipped_answers').notNull().default(0),
    finalPercentage: numeric('final_percentage', { precision: 5, scale: 2 }).notNull(),
    includedAttemptIdsJson: text('included_attempt_ids_json').notNull(),
    isRevoked: boolean('is_revoked').notNull().default(false),
    revokedReason: text('revoked_reason').default(''),
    issuedAt: timestamp('issued_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_cert_user').on(table.userId),
    uniqueIndex('uq_user_track_cert_type').on(
      table.userId,
      table.trackId,
      table.certificateType
    ),
  ]
);

// 6. Topics, Bookmarks & Audit Logs
export const topics = pgTable('topics', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  keywordsEn: text('keywords_en').notNull(),
  keywordsBn: text('keywords_bn').notNull(),
  descriptionEn: text('description_en').notNull(),
  descriptionBn: text('description_bn').notNull(),
});

export const topicVerseMappings = pgTable(
  'topic_verse_mappings',
  {
    id: serial('id').primaryKey(),
    topicId: integer('topic_id')
      .references(() => topics.id, { onDelete: 'cascade' })
      .notNull(),
    verseId: integer('verse_id')
      .references(() => bibleVerses.id, { onDelete: 'cascade' })
      .notNull(),
    relevanceNoteEn: text('relevance_note_en').notNull(),
    relevanceNoteBn: text('relevance_note_bn').notNull(),
  },
  (table) => [uniqueIndex('uq_topic_verse').on(table.topicId, table.verseId)]
);

export const bookmarks = pgTable(
  'bookmarks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    itemType: text('item_type').notNull(), // 'verse' | 'story'
    verseId: integer('verse_id').references(() => bibleVerses.id, { onDelete: 'cascade' }),
    storyId: integer('story_id').references(() => bibleStories.id, { onDelete: 'cascade' }),
    note: text('note').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_bookmarks_user').on(table.userId)]
);

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  detailsJson: text('details_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
