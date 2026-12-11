export type Language = 'en' | 'bn';

export type AppView =
  | 'home'
  | 'bible'
  | 'quiz'
  | 'search'
  | 'kids'
  | 'certificates'
  | 'profile'
  | 'admin'
  | 'verify';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  preferredLanguage: Language;
  role: 'user' | 'reviewer' | 'quiz_editor' | 'content_admin' | 'super_admin';
}

export interface UserProfile {
  id: number;
  userId: number;
  churchOrGroup: string;
  bio: string;
  kidsStars: number;
  kidsBadgesJson: string;
  hasParentalPin?: boolean;
  kidsModeLocked: boolean;
}

export interface BibleBook {
  id: number;
  testamentId: number;
  testamentCode?: 'OT' | 'NT';
  bookNumber: number;
  slug: string;
  nameEn: string;
  nameBn: string;
  abbreviation: string;
  chapterCount: number;
  summaryEn: string;
  summaryBn: string;
  isPilotContent: boolean;
  seededChapterCount?: number;
  seededStoryCount?: number;
  hasBundledSantali?: boolean;
}

export interface BibleChapter {
  id: number;
  bookId: number;
  chapterNumber: number;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  verseCount: number;
}

export interface BibleVersionItem {
  id: number;
  code: string;
  nameEn: string;
  nameBn: string;
  language: string;
  licenseInfo: string;
  isPublicDomain: boolean;
  isActive: boolean;
  verseCount?: number;
}

export interface BibleVerse {
  id: number;
  bookId: number;
  chapterId: number;
  versionId: number;
  verseNumber: number;
  reference: string;
  textEn: string;
  textBn: string;
  textNative?: string;
  parallelBn?: string;
  parallelEn?: string;
  isRegionalVersion?: boolean;
  versionCode?: string;
  versionNameEn?: string;
  versionNameBn?: string;
}

export interface RegionalTranslationStatus {
  isRegional: boolean;
  available: boolean;
  source?: 'bundled' | 'cached' | 'translated' | 'unavailable';
  messageEn?: string;
  messageBn?: string;
}

export interface BibleStory {
  id: number;
  bookId: number;
  chapterId: number;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  contentEn: string;
  contentBn: string;
  verseRange: string;
  isKidsFriendly: boolean;
  kidsTopicKey: string;
  questionCount?: number;
}

export interface TopicStudyGuide {
  summaryEn: string;
  summaryBn: string;
  otPerspectiveEn: string;
  otPerspectiveBn: string;
  ntPerspectiveEn: string;
  ntPerspectiveBn: string;
  practicalApplicationEn: string;
  practicalApplicationBn: string;
  keyTakeawayEn: string;
  keyTakeawayBn: string;
  relatedSlugs: string[];
}

export interface TopicItem {
  id: number;
  slug: string;
  nameEn: string;
  nameBn: string;
  keywordsEn: string;
  keywordsBn: string;
  descriptionEn: string;
  descriptionBn: string;
  verseCount?: number;
  otCount?: number;
  ntCount?: number;
  studyGuide?: TopicStudyGuide | null;
}

export interface TopicVerseResult {
  verseId: number;
  reference: string;
  verseNumber: number;
  chapterId?: number;
  chapterNumber: number;
  bookId: number;
  bookNumber?: number;
  testamentCode?: 'OT' | 'NT' | string;
  bookNameEn: string;
  bookNameBn: string;
  textEn: string;
  textBn: string;
  versionCode?: string;
  versionNameEn: string;
  versionNameBn: string;
  topicNameEn: string;
  topicNameBn: string;
  relevanceNoteEn?: string;
  relevanceNoteBn?: string;
}

export interface LearningLevelItem {
  id: number;
  stageId: number;
  levelNumber: number;
  questionCount: number;
  difficulty: 'beginner' | 'medium' | 'advanced';
  passingPercentage: string;
  isPublished: boolean;
  titleEn: string;
  titleBn: string;
  isCompleted: boolean;
  isUnlocked: boolean;
  bestPercentage: string | null;
  resumableAttemptId: number | null;
}

export interface LearningStageItem {
  id: number;
  trackId: number;
  code: 'beginner' | 'medium' | 'advanced';
  nameEn: string;
  nameBn: string;
  levelCount: number;
  initialQuestions: number;
  questionIncrement: number;
  sortOrder: number;
  isUnlocked: boolean;
  isCompleted: boolean;
  completedLevels: number;
  totalLevels: number;
  completionPercentage: number;
  levels: LearningLevelItem[];
}

export interface LearningTrackItem {
  id: number;
  testamentId: number;
  testamentCode: 'OT' | 'NT';
  code: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  stages: LearningStageItem[];
}

export interface SanitizedQuestion {
  id: number;
  difficulty: string;
  quizType: string;
  isKids: boolean;
  questionEn: string;
  questionBn: string;
  options: Array<{
    key: 'A' | 'B' | 'C' | 'D';
    labelEn: string;
    labelBn: string;
  }>;
}

export interface QuizAttemptItem {
  id: number;
  userId: number;
  trackId: number | null;
  stageId: number | null;
  levelId: number | null;
  mode: string;
  titleEn: string;
  titleBn: string;
  status: 'in_progress' | 'completed';
  totalQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  skippedAnswers: number;
  percentage: string;
  startedAt: string;
  completedAt: string | null;
}

export interface ActiveQuizSession {
  attempt: QuizAttemptItem;
  questions: SanitizedQuestion[];
  answeredIds: Array<{
    questionId: number;
    selectedOption: string | null;
    isSkipped: boolean;
  }>;
}

export interface CompletedLevelInfo {
  levelNumber: number;
  titleEn: string;
  titleBn: string;
  stageNameEn: string;
  stageNameBn: string;
}

export interface NextUnlockedLevel {
  id: number;
  levelNumber: number;
  titleEn: string;
  titleBn: string;
  questionCount: number;
  stageNameEn: string;
  stageNameBn: string;
  isNewStage: boolean;
}

export interface CompleteQuizResponse {
  attempt: QuizAttemptItem;
  newlyIssuedCertificates: CertificateItem[];
  levelCompleted: boolean;
  completedLevelInfo: CompletedLevelInfo | null;
  nextUnlockedLevel: NextUnlockedLevel | null;
}

export interface CertificateItem {
  id: number;
  certificateId: string;
  userId: number;
  userName: string;
  trackId: number;
  stageId: number | null;
  certificateType: 'beginner' | 'medium' | 'advanced' | 'complete_achievement';
  testamentCode: 'OT' | 'NT';
  stageNameEn: string;
  stageNameBn: string;
  totalQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  skippedAnswers: number;
  finalPercentage: string;
  isRevoked: boolean;
  revokedReason: string;
  issuedAt: string;
}

export interface ProgressSummary {
  beginnerPercentage: number;
  mediumPercentage: number;
  advancedPercentage: number;
  oldTestamentProgress: { completedLevels: number; totalLevels: number; percentage: number };
  newTestamentProgress: { completedLevels: number; totalLevels: number; percentage: number };
  completedLevels: number;
  totalQuestions: number;
  correctAnswers: number;
  wrongAnswers: number;
  skippedAnswers: number;
  averageScore: number;
  earnedCertificates: CertificateItem[];
  recentHistory: QuizAttemptItem[];
}
