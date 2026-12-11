import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  SkipForward,
  Star,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext.tsx';
import type {
  ActiveQuizSession,
  CertificateItem,
  CompletedLevelInfo,
  CompleteQuizResponse,
  NextUnlockedLevel,
  QuizAttemptItem,
} from '../types/index.ts';

interface AnswerFeedback {
  isCorrect: boolean;
  isSkipped: boolean;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanationEn: string;
  explanationBn: string;
  bibleReference: string;
}

interface ReviewItem {
  questionId: number;
  questionEn: string;
  questionBn: string;
  options: Array<{ key: string; labelEn: string; labelBn: string }>;
  selectedOption: string | null;
  isCorrect: boolean;
  isSkipped: boolean;
  correctOption: string;
  explanationEn: string;
  explanationBn: string;
  bibleReference: string;
}

export const QuizEngineView: React.FC = () => {
  const { activeQuiz, setActiveQuiz, apiFetch, t, lang, setActiveView, refreshProfile } =
    useApp();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [feedbackByQId, setFeedbackByQId] = useState<Record<number, AnswerFeedback>>({});
  const [selectedByQId, setSelectedByQId] = useState<Record<number, string | null>>({});
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [startingNext, setStartingNext] = useState(false);

  const [completedAttempt, setCompletedAttempt] = useState<QuizAttemptItem | null>(null);
  const [issuedCerts, setIssuedCerts] = useState<CertificateItem[]>([]);
  const [levelCompleted, setLevelCompleted] = useState(false);
  const [completedLevelInfo, setCompletedLevelInfo] = useState<CompletedLevelInfo | null>(null);
  const [nextUnlockedLevel, setNextUnlockedLevel] = useState<NextUnlockedLevel | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [showReview, setShowReview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [bannerImgOk, setBannerImgOk] = useState(true);
  const [trophyImgOk, setTrophyImgOk] = useState(true);

  useEffect(() => {
    if (!activeQuiz) return;
    const initSelected: Record<number, string | null> = {};
    for (const ans of activeQuiz.answeredIds || []) {
      initSelected[ans.questionId] = ans.selectedOption;
    }
    setSelectedByQId(initSelected);
    const answeredSet = new Set((activeQuiz.answeredIds || []).map((a) => a.questionId));
    const firstUnanswered = activeQuiz.questions.findIndex((q) => !answeredSet.has(q.id));
    setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
    setFeedbackByQId({});
    setCompletedAttempt(null);
    setIssuedCerts([]);
    setLevelCompleted(false);
    setCompletedLevelInfo(null);
    setNextUnlockedLevel(null);
    setReviewItems([]);
    setShowReview(false);
    setErrorMsg(null);
    setElapsedSeconds(0);
    setBannerImgOk(true);
  }, [activeQuiz]);

  useEffect(() => {
    setBannerImgOk(true);
  }, [currentIdx]);

  useEffect(() => {
    if (!activeQuiz || completedAttempt) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuiz, completedAttempt]);

  if (!activeQuiz) return null;

  const isKids = activeQuiz.attempt.mode === 'kids';
  const currentQ = activeQuiz.questions[currentIdx];
  const currentFeedback = currentQ ? feedbackByQId[currentQ.id] : undefined;
  const currentSelected = currentQ ? selectedByQId[currentQ.id] : undefined;
  const answeredCount = Object.keys(selectedByQId).length;
  const totalCount = activeQuiz.questions.length;

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const getSceneImage = () => {
    const qText = `${currentQ?.questionEn || ''} ${currentQ?.questionBn || ''} ${activeQuiz.attempt.titleEn || ''}`.toLowerCase();
    if (isKids) {
      if (
        qText.includes('daniel') ||
        qText.includes('lion') ||
        qText.includes('দানিয়') ||
        qText.includes('দানিয়েল') ||
        qText.includes('সিংহ')
      ) {
        return '/src/assets/images/kids_daniel_lions_1796501179823.jpg';
      }
      if (
        qText.includes('loaves') ||
        qText.includes('loaf') ||
        qText.includes('fish') ||
        qText.includes('bread') ||
        qText.includes('রুটি') ||
        qText.includes('মাছ')
      ) {
        return '/src/assets/images/kids_loaves_fishes_1796501179823.jpg';
      }
      if (
        qText.includes('moses') ||
        qText.includes('basket') ||
        qText.includes('নদী') ||
        qText.includes('মোশি') ||
        qText.includes('ঝুড়ি') ||
        qText.includes('ঝুড়ি')
      ) {
        return '/src/assets/images/kids_baby_moses_1796501178488.jpg';
      }
      if (
        qText.includes('jonah') ||
        qText.includes('whale') ||
        qText.includes('storm') ||
        qText.includes('boat') ||
        qText.includes('sea') ||
        qText.includes('যোনা') ||
        qText.includes('তিমি') ||
        qText.includes('ঝড়') ||
        qText.includes('ঝড়')
      ) {
        return '/src/assets/images/kids_jonah_whale_1796501178691.jpg';
      }
      if (
        qText.includes('creation') ||
        qText.includes('rainbow') ||
        qText.includes('adam') ||
        qText.includes('eve') ||
        qText.includes('garden') ||
        qText.includes('joseph') ||
        qText.includes('coat') ||
        qText.includes('সৃষ্টি') ||
        qText.includes('বাগান') ||
        qText.includes('যোষেফ') ||
        qText.includes('জামা')
      ) {
        return '/src/assets/images/kids_creation_world_1796501178216.jpg';
      }
      if (qText.includes('noah') || qText.includes('ark') || qText.includes('নোহ')) {
        return '/src/assets/images/kids_noahs_ark_1796112714682.jpg';
      }
      if (
        qText.includes('david') ||
        qText.includes('shepherd') ||
        qText.includes('sheep') ||
        qText.includes('goliath') ||
        qText.includes('দায়ূদ') ||
        qText.includes('দায়ূদ') ||
        qText.includes('মেষ')
      ) {
        return '/src/assets/images/kids_david_shepherd_1796112713934.jpg';
      }
      if (qText.includes('birth') || qText.includes('bethlehem') || qText.includes('জন্ম') || qText.includes('বেতলেহেম')) {
        return '/src/assets/images/quiz_nativity_scene_1796500208608.jpg';
      }
      if (
        qText.includes('zacchaeus') ||
        qText.includes('tree') ||
        qText.includes('children') ||
        qText.includes('সক্কেয়') ||
        qText.includes('সক্কেয়') ||
        qText.includes('গাছ') ||
        qText.includes('শিশু')
      ) {
        return '/src/assets/images/kids_story_circle_1796501178046.jpg';
      }
      return '/src/assets/images/kids_story_circle_1796501178046.jpg';
    }
    if (
      qText.includes('birth') ||
      qText.includes('bethlehem') ||
      qText.includes('manger') ||
      qText.includes('nativity') ||
      qText.includes('জন্ম') ||
      qText.includes('বেতলেহেম') ||
      qText.includes('যীশু') ||
      qText.includes('jesus')
    ) {
      return '/src/assets/images/quiz_nativity_scene_1796500208608.jpg';
    }
    if (qText.includes('new testament') || qText.includes('নতুন নিয়ম') || qText.includes('gospel') || qText.includes('paul')) {
      return '/src/assets/images/testament_new_cross_1796500208775.jpg';
    }
    if (qText.includes('old testament') || qText.includes('পুরাতন নিয়ম')) {
      return '/src/assets/images/testament_old_scroll_1796500207614.jpg';
    }
    return '/src/assets/images/quiz_nativity_scene_1796500208608.jpg';
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const submitAnswer = async (optionKey: 'A' | 'B' | 'C' | 'D' | null, skipped = false) => {
    if (!currentQ || submitting || currentFeedback) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<AnswerFeedback>(
        `/api/attempts/${activeQuiz.attempt.id}/answer`,
        {
          method: 'POST',
          body: JSON.stringify({
            questionId: currentQ.id,
            selectedOption: optionKey,
            skipped,
          }),
        }
      );
      setSelectedByQId((prev) => ({ ...prev, [currentQ.id]: optionKey }));
      setFeedbackByQId((prev) => ({ ...prev, [currentQ.id]: res }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit answer');
    } finally {
      setSubmitting(false);
    }
  };

  const finishQuiz = async () => {
    setCompleting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<CompleteQuizResponse>(
        `/api/attempts/${activeQuiz.attempt.id}/complete`,
        {
          method: 'POST',
        }
      );
      setCompletedAttempt(res.attempt);
      setIssuedCerts(res.newlyIssuedCertificates || []);
      setLevelCompleted(Boolean(res.levelCompleted));
      setCompletedLevelInfo(res.completedLevelInfo || null);
      setNextUnlockedLevel(res.nextUnlockedLevel || null);
      const rev = await apiFetch<{ reviewItems: ReviewItem[] }>(
        `/api/attempts/${activeQuiz.attempt.id}/review`
      );
      setReviewItems(rev.reviewItems || []);
      await refreshProfile();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to finalize quiz');
    } finally {
      setCompleting(false);
    }
  };

  const startNextLevel = async (levelId: number) => {
    setStartingNext(true);
    setErrorMsg(null);
    try {
      const session = await apiFetch<ActiveQuizSession>(
        `/api/learning/levels/${levelId}/start`,
        {
          method: 'POST',
          body: JSON.stringify({ forceNew: true }),
        }
      );
      setActiveQuiz(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start next level');
    } finally {
      setStartingNext(false);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < totalCount) {
      setCurrentIdx((i) => i + 1);
    } else {
      finishQuiz();
    }
  };

  // Result & Congratulations Screen (Matching Infographic Column 5)
  if (completedAttempt) {
    const isLearningTrack = completedAttempt.mode === 'learning_track';
    const isPerfectScore =
      completedAttempt.totalQuestions > 0 &&
      completedAttempt.correctAnswers === completedAttempt.totalQuestions;
    const isKidsCompleted = completedAttempt.mode === 'kids';

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Hero Congratulations Celebration Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl overflow-hidden border border-[#DDD6FE] bg-white shadow-sm"
        >
          {/* Radiant Royal Blue-Gold Trophy Header */}
          <div className="bg-gradient-to-b from-[#1E3A8A] via-[#3B1F6E] to-[#5B21B6] px-6 py-8 text-center text-white space-y-4">
            <div className="w-28 h-28 mx-auto rounded-2xl overflow-hidden border-2 border-[#FDE047] shadow-md bg-[#1E3A8A]">
              {trophyImgOk ? (
                <img
                  src="/src/assets/images/trophy_congrats_gold_1796500208785.jpg"
                  alt="Golden achievement trophy"
                  referrerPolicy="no-referrer"
                  onError={() => setTrophyImgOk(false)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Trophy className="w-12 h-12 text-[#FDE047]" />
                </div>
              )}
            </div>

            <div className="inline-block px-6 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FACC15] to-[#F59E0B] text-[#1C1329] font-display text-xl sm:text-2xl font-bold shadow-xs">
              {t('Congratulations!', 'অভিনন্দন!')}
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white text-balance">
                {isLearningTrack && levelCompleted && completedLevelInfo
                  ? t(
                      `You completed ${completedLevelInfo.stageNameEn} Level ${completedLevelInfo.levelNumber}!`,
                      `আপনি ${completedLevelInfo.stageNameBn} লেভেল ${completedLevelInfo.levelNumber} সম্পন্ন করেছেন!`
                    )
                  : isKidsCompleted
                    ? t('Great Job, Young Explorer!', 'দারুণ করেছ! শিশু কুইজ সম্পন্ন!')
                    : t('Quiz Session Completed!', 'কুইজ সেশন সম্পন্ন হয়েছে!')}
              </h2>
              <p className="text-sm text-white/85 max-w-xl mx-auto">
                {isLearningTrack && levelCompleted
                  ? nextUnlockedLevel
                    ? nextUnlockedLevel.isNewStage
                      ? t(
                          `New stage unlocked: ${nextUnlockedLevel.stageNameEn} — ${nextUnlockedLevel.titleEn}!`,
                          `নতুন ধাপ আনলক হয়েছে: ${nextUnlockedLevel.stageNameBn} — ${nextUnlockedLevel.titleBn}!`
                        )
                      : t(
                          `Next level unlocked: ${nextUnlockedLevel.titleEn} (${nextUnlockedLevel.questionCount} questions).`,
                          `পরবর্তী লেভেল আনলক হয়েছে: ${nextUnlockedLevel.titleBn} (${nextUnlockedLevel.questionCount}টি প্রশ্ন)।`
                        )
                    : t(
                        'You finished every level in this Testament Learning Track!',
                        'আপনি এই টেস্টামেন্ট লার্নিং ট্র্যাকের প্রতিটি লেভেল সম্পন্ন করেছেন!'
                      )
                  : isKidsCompleted
                    ? t(
                        `You earned +${completedAttempt.correctAnswers} Stars in Kids Bible Quiz!`,
                        `তুমি শিশুদের বাইবেল কুইজে +${completedAttempt.correctAnswers}টি স্টার অর্জন করেছ!`
                      )
                    : t(completedAttempt.titleEn, completedAttempt.titleBn)}
              </p>
            </div>

            {/* Highlight Score + Great Job Ribbon */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
              <div className="px-5 py-2.5 rounded-xl bg-white/15 border border-white/25 backdrop-blur-xs font-mono-tabular text-base sm:text-lg font-bold text-[#FDE047]">
                {t('Score:', 'স্কোর:')} {completedAttempt.correctAnswers} / {completedAttempt.totalQuestions} ({completedAttempt.percentage}%)
              </div>
              <div className="inline-flex items-center gap-1.5 text-base font-semibold text-[#FDE047]">
                <Star className="w-5 h-5 fill-[#FDE047]" />
                <span>
                  {isPerfectScore
                    ? t('Perfect Score! Great Job!', '১০০% নির্ভুল! অসাধারণ!')
                    : t('Great Job!', 'দারুণ হয়েছে!')}
                </span>
              </div>
            </div>

            {/* Primary Next Level CTA */}
            {isLearningTrack && nextUnlockedLevel && (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={startingNext}
                  onClick={() => startNextLevel(nextUnlockedLevel.id)}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] hover:from-[#6D28D9] hover:to-[#4C1D95] border border-white/25 rounded-xl shadow-md cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <span>
                    {startingNext
                      ? t('Loading Next Level...', 'পরবর্তী লেভেল লোড হচ্ছে...')
                      : t('Next Level', 'পরবর্তী লেভেল')}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Warm Parchment Certificate Earned Card when Stage Completed */}
          {issuedCerts.length > 0 && (
            <div className="p-6 bg-[#FFFBEB] border-b border-[#FDE68A] space-y-4">
              <div className="flex items-center gap-3 text-[#B45309]">
                <Award className="w-7 h-7 shrink-0" />
                <div>
                  <p className="text-xs font-semibold">
                    {t('Stage Complete!', 'ধাপ সম্পন্ন হয়েছে!')}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                    {t('You have earned your Certificate!', 'আপনি আপনার সার্টিফিকেট অর্জন করেছেন!')}
                  </h3>
                </div>
              </div>
              <div className="space-y-2">
                {issuedCerts.map((c) => (
                  <div
                    key={c.certificateId}
                    className="bg-white border border-[#F59E0B]/50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1C1329]">
                        {c.testamentCode === 'OT'
                          ? t('Old Testament', 'পুরাতন নিয়ম')
                          : t('New Testament', 'নতুন নিয়ম')}{' '}
                        — {t(c.stageNameEn, c.stageNameBn)}
                      </p>
                      <p className="text-xs text-[#5D556B] font-mono-tabular mt-0.5">
                        ID: {c.certificateId} · {t('Final Score:', 'চূড়ান্ত স্কোর:')} {c.finalPercentage}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuiz(null);
                        setActiveView('certificates');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#B45309] hover:bg-[#92400E] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t('Open Certificate', 'সার্টিফিকেট দেখুন')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="m-6 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Breakdown Stats & Review Controls */}
          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#FAF9FC] border border-[#E3DFF0]">
                <p className="text-xs text-[#5D556B]">{t('Total Questions', 'মোট প্রশ্ন')}</p>
                <p className="font-mono-tabular text-xl font-semibold text-[#1C1329] mt-1">
                  {completedAttempt.totalQuestions}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
                <p className="text-xs text-[#15803D]">{t('Correct', 'সঠিক')}</p>
                <p className="font-mono-tabular text-xl font-semibold text-[#15803D] mt-1">
                  {completedAttempt.correctAnswers}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                <p className="text-xs text-red-700">{t('Wrong', 'ভুল')}</p>
                <p className="font-mono-tabular text-xl font-semibold text-red-700 mt-1">
                  {completedAttempt.wrongAnswers}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF9FC] border border-[#E3DFF0]">
                <p className="text-xs text-[#5D556B]">{t('Skipped', 'বাদ দেওয়া')}</p>
                <p className="font-mono-tabular text-xl font-semibold text-[#5D556B] mt-1">
                  {completedAttempt.skippedAnswers}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowReview((s) => !s)}
                className="px-5 py-2.5 text-sm font-semibold border border-[#D4CEC2] text-[#1C1329] hover:bg-[#FAF9F6] rounded-xl cursor-pointer whitespace-nowrap"
              >
                {showReview
                  ? t('Hide Answer Review', 'পর্যালোচনা লুকান')
                  : t('Review Answers & References', 'উত্তর ও রেফারেন্স দেখুন')}
              </button>
              <button
                type="button"
                onClick={() => setActiveQuiz(null)}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl cursor-pointer whitespace-nowrap"
              >
                {t('Done & Continue', 'সম্পন্ন করুন')}
              </button>
            </div>
          </div>
        </motion.div>

        {/* Review List */}
        {showReview && (
          <div className="space-y-4">
            {reviewItems.map((item, idx) => (
              <div
                key={item.questionId}
                className="bg-white border border-[#E3DFF0] rounded-2xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular font-semibold text-[#5D556B]">
                    #{idx + 1} · {item.bibleReference}
                  </span>
                  {item.isSkipped ? (
                    <span className="text-[#5D556B] font-medium">
                      {t('Skipped', 'বাদ দেওয়া')}
                    </span>
                  ) : item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      {t('Correct', 'সঠিক')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                      <XCircle className="w-4 h-4" />
                      {t('Incorrect', 'ভুল')}
                    </span>
                  )}
                </div>
                <p className="text-base font-semibold text-[#1C1329]">
                  {lang === 'bn' ? item.questionBn : item.questionEn}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  {item.options.map((opt) => {
                    const isAns = opt.key === item.correctOption;
                    const isPick = opt.key === item.selectedOption;
                    return (
                      <div
                        key={opt.key}
                        className={`p-3 rounded-lg border ${
                          isAns
                            ? 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D] font-medium'
                            : isPick
                              ? 'bg-red-50 border-red-300 text-red-800'
                              : 'bg-[#FAF9FC] border-[#E3DFF0] text-[#5D556B]'
                        }`}
                      >
                        <span className="font-mono-tabular mr-2">{opt.key}.</span>
                        {lang === 'bn' ? opt.labelBn : opt.labelEn}
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-[#5D556B] pt-1">
                  {lang === 'bn' ? item.explanationBn : item.explanationEn}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Active Quiz Question Screen (Matching Infographic Column 4)
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Deep Royal Purple Top Quiz Bar */}
      <div className="bg-gradient-to-r from-[#3B1F6E] via-[#4C1D95] to-[#5B21B6] text-white rounded-2xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveQuiz(null)}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white/90 hover:text-[#FDE047] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('Save & Exit', 'বের হন')}
        </button>

        <div className="text-center">
          <p className="text-sm sm:text-base font-semibold text-white tabular-nums">
            {t('Question', 'প্রশ্ন')} {currentIdx + 1} / {totalCount}
          </p>
          <p className="text-[11px] text-white/80">
            {t(activeQuiz.attempt.titleEn, activeQuiz.attempt.titleBn)}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 text-xs font-mono-tabular font-semibold text-[#FDE047] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5" />
          {isKids ? t('Gentle Pace', 'সহজ গতি') : formatTimer(elapsedSeconds)}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[#5D556B] tabular-nums">
          <span>
            {isKids
              ? t('Kids Mode · Audio Supported', 'শিশু মোড · অডিওসহ')
              : t('Progress Auto-Saved', 'অগ্রগতি স্বয়ংক্রিয়ভাবে সংরক্ষিত')}
          </span>
          <span>
            {answeredCount} / {totalCount} {t('answered', 'উত্তরিত')}
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-[#EAE6F6] overflow-hidden">
          <div
            className={`h-full transition-all ${isKids ? 'bg-[#16A34A]' : 'bg-[#5B21B6]'}`}
            style={{ width: `${((currentIdx + 1) / totalCount) * 100}%` }}
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Active Question Card */}
      {currentQ && (
        <div className="rounded-2xl border border-[#E3DFF0] bg-white overflow-hidden shadow-xs">
          {/* Illustrated Scripture Scene Banner */}
          <div className="relative h-40 sm:h-48 bg-[#2D1657]">
            {bannerImgOk ? (
              <img
                src={getSceneImage()}
                alt="Biblical illustration scene"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgOk(false)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-[#3B1F6E] to-[#5B21B6]">
                <BookOpen className="w-10 h-10 text-[#FDE047]" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A0D33]/75 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between text-xs text-white/95">
              <span className="font-medium">
                {t(activeQuiz.attempt.titleEn, activeQuiz.attempt.titleBn)}
              </span>
              <span className="font-mono-tabular font-semibold text-[#FDE047]">
                #{currentIdx + 1}
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1329] leading-snug">
                {lang === 'bn' ? currentQ.questionBn : currentQ.questionEn}
              </h2>
              <button
                type="button"
                onClick={() =>
                  speakText(lang === 'bn' ? currentQ.questionBn : currentQ.questionEn)
                }
                title={t('Listen to question', 'প্রশ্নটি শুনুন')}
                className="p-2.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] hover:bg-[#EDE9FE] shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#5B21B6]" />
              </button>
            </div>

            {/* A / B / C / D Options with Circular Letter Badges & Vivid Green Confirmation */}
            <div className="space-y-3">
              {currentQ.options.map((opt) => {
                const isSelected = currentSelected === opt.key;
                const isCorrectOption = currentFeedback?.correctOption === opt.key;

                let rowStyle =
                  'bg-white border-[#DDD8EA] hover:border-[#5B21B6] hover:bg-[#FAF8FF] text-[#1C1329]';
                let letterStyle =
                  'bg-[#F3F1F8] border-[#DDD8EA] text-[#1C1329]';

                if (currentFeedback) {
                  if (isCorrectOption) {
                    rowStyle =
                      'bg-[#BBF7D0]/55 border-[#16A34A] text-[#14532D] font-semibold';
                    letterStyle = 'bg-[#16A34A] border-[#16A34A] text-white';
                  } else if (isSelected && !currentFeedback.isCorrect) {
                    rowStyle = 'bg-red-50 border-red-400 text-red-800';
                    letterStyle = 'bg-red-600 border-red-600 text-white';
                  } else {
                    rowStyle = 'bg-[#FAF9FC] border-[#E5E0EE] text-[#5D556B] opacity-75';
                    letterStyle = 'bg-[#EFECE6] border-[#E5E0EE] text-[#5D556B]';
                  }
                }

                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={submitting || Boolean(currentFeedback)}
                    onClick={() => submitAnswer(opt.key, false)}
                    className={`w-full text-left px-4 py-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${rowStyle}`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`font-mono-tabular w-8 h-8 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${letterStyle}`}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm sm:text-base">
                        {lang === 'bn' ? opt.labelBn : opt.labelEn}
                      </span>
                    </div>
                    {currentFeedback && isCorrectOption && (
                      <span className="w-7 h-7 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4 stroke-[3]" />
                      </span>
                    )}
                    {currentFeedback && isSelected && !currentFeedback.isCorrect && (
                      <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Instant Verified Feedback + Bible Reference */}
            {currentFeedback ? (
              <div className="p-4 rounded-xl bg-[#FAF9FC] border border-[#E3DFF0] space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-xs font-semibold ${
                      currentFeedback.isSkipped
                        ? 'text-[#5D556B]'
                        : currentFeedback.isCorrect
                          ? 'text-[#15803D]'
                          : 'text-red-700'
                    }`}
                  >
                    {currentFeedback.isSkipped
                      ? t('Skipped · Correct Answer:', 'বাদ দেওয়া · সঠিক উত্তর:')
                      : currentFeedback.isCorrect
                        ? t('Correct Answer!', 'সঠিক উত্তর!')
                        : t('Not Quite · Correct Answer:', 'সঠিক উত্তর:')}{' '}
                    {currentFeedback.correctOption}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-semibold text-[#5B21B6]">
                      <BookOpen className="w-3.5 h-3.5" />
                      {currentFeedback.bibleReference}
                    </span>
                    {isKids && (
                      <button
                        type="button"
                        onClick={() =>
                          speakText(
                            lang === 'bn'
                              ? currentFeedback.explanationBn
                              : currentFeedback.explanationEn
                          )
                        }
                        title={t('Listen to answer', 'উত্তর শুনুন')}
                        className="p-1.5 rounded-lg border border-[#D4CEC2] hover:bg-white cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#15803D]" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-[#5D556B]">
                  {lang === 'bn'
                    ? currentFeedback.explanationBn
                    : currentFeedback.explanationEn}
                </p>
              </div>
            ) : null}

            {/* Bottom Skip + Purple Next Controls */}
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#F0ECF8]">
              {!currentFeedback ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitAnswer(null, true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#5D556B] hover:text-[#1C1329] bg-[#FAF9FC] border border-[#DDD8EA] rounded-xl cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  {t('Skip', 'বাদ দিন')}
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-3">
                {currentFeedback && (
                  <button
                    type="button"
                    disabled={completing}
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] hover:from-[#4C1D95] hover:to-[#5B21B6] rounded-xl shadow-xs cursor-pointer"
                  >
                    {currentIdx + 1 < totalCount
                      ? t('Next', 'পরবর্তী')
                      : completing
                        ? t('Calculating Score...', 'ফলাফল হিসাব হচ্ছে...')
                        : t('Complete & View Score', 'ফলাফল দেখুন')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
