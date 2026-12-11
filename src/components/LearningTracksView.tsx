import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Crown,
  Lock,
  Play,
  RotateCcw,
  Star,
  Trophy,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { ActiveQuizSession, LearningTrackItem } from '../types/index.ts';

export const LearningTracksView: React.FC = () => {
  const { apiFetch, t, firebaseUser, signInWithGoogle, setActiveQuiz, setActiveView } = useApp();

  const [tracks, setTracks] = useState<LearningTrackItem[]>([]);
  const [selectedTrackCode, setSelectedTrackCode] = useState<'OT' | 'NT'>('OT');
  const [selectedStageCode, setSelectedStageCode] = useState<'beginner' | 'medium' | 'advanced'>('beginner');
  const [loading, setLoading] = useState(true);
  const [startingLevelId, setStartingLevelId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [otImgOk, setOtImgOk] = useState(true);
  const [ntImgOk, setNtImgOk] = useState(true);

  const loadTracks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<LearningTrackItem[]>('/api/learning/tracks');
      setTracks(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadTracks();
  }, [loadTracks, firebaseUser]);

  const otTrack = tracks.find((tr) => tr.testamentCode === 'OT');
  const ntTrack = tracks.find((tr) => tr.testamentCode === 'NT');
  const summarizeTrack = (tr?: LearningTrackItem) => {
    if (!tr) return null;
    const completed = tr.stages.reduce((acc, s) => acc + s.completedLevels, 0);
    const total = tr.stages.reduce((acc, s) => acc + s.totalLevels, 0);
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, pct };
  };
  const otSummary = summarizeTrack(otTrack);
  const ntSummary = summarizeTrack(ntTrack);
  const currentTrack = tracks.find((tr) => tr.testamentCode === selectedTrackCode) ?? tracks[0];
  const currentStage =
    currentTrack?.stages.find((st) => st.code === selectedStageCode) ??
    currentTrack?.stages[0];

  const handleStartLevel = async (levelId: number, forceNew = false) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setStartingLevelId(levelId);
    setErrorMsg(null);
    try {
      const session = await apiFetch<ActiveQuizSession>(
        `/api/learning/levels/${levelId}/start`,
        {
          method: 'POST',
          body: JSON.stringify({ forceNew }),
        }
      );
      setActiveQuiz(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start level');
    } finally {
      setStartingLevelId(null);
    }
  };

  const getStageVisual = (code: 'beginner' | 'medium' | 'advanced') => {
    if (code === 'beginner') {
      return {
        iconBg: 'bg-[#16A34A] text-white',
        selectedCard: 'bg-[#F0FDF4] border-[#16A34A] ring-2 ring-[#16A34A]/25',
        progressFill: 'bg-[#16A34A]',
        accentText: 'text-[#15803D]',
        Icon: Trophy,
      };
    }
    if (code === 'medium') {
      return {
        iconBg: 'bg-[#2563EB] text-white',
        selectedCard: 'bg-[#EFF6FF] border-[#2563EB] ring-2 ring-[#2563EB]/25',
        progressFill: 'bg-[#2563EB]',
        accentText: 'text-[#1D4ED8]',
        Icon: Star,
      };
    }
    return {
      iconBg: 'bg-[#6D28D9] text-white',
      selectedCard: 'bg-[#F5F3FF] border-[#6D28D9] ring-2 ring-[#6D28D9]/25',
      progressFill: 'bg-[#6D28D9]',
      accentText: 'text-[#5B21B6]',
      Icon: Crown,
    };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Royal Purple Header Banner matching Infographic Screens 2 & 3 */}
      <div className="bg-gradient-to-r from-[#3B1F6E] via-[#4C1D95] to-[#5B21B6] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE047] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('Back to Home', 'হোমে ফিরে যান')}
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            {t('Choose Testament & Select Level', 'নিয়ম ও লেভেল নির্বাচন করুন')}
          </h1>
          <p className="text-xs sm:text-sm text-white/85">
            {t(
              'Complete Old & New Testament stages (Beginner, Medium, Advanced) to unlock QR-verified certificates.',
              'পুরাতন ও নতুন নিয়মের প্রতিটি ধাপ (Beginner, Medium, Advanced) সম্পন্ন করে সার্টিফিকেট অর্জন করুন।'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveView('certificates')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1329] bg-[#FDE047] hover:bg-[#FACC15] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Award className="w-4 h-4" />
          {t('My Certificates', 'আমার সার্টিফিকেট')}
        </button>
      </div>

      {!firebaseUser && (
        <div className="bg-white border border-[#E3DFF0] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#1C1329]">
              {t('Sign in to save level unlocks & earn verified certificates', 'লেভেল সংরক্ষণ ও সার্টিফিকেটের জন্য সাইন ইন করুন')}
            </h2>
            <p className="text-sm text-[#5D556B] mt-1">
              {t(
                'Your progress, resumable attempts, and Stage completion scores are saved securely on the server.',
                'আপনার অগ্রগতি, অসমাপ্ত কুইজ ও সার্টিফিকেটের নম্বর সার্ভারে নিরাপদে সংরক্ষিত থাকে।'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('Sign In with Google', 'Google দিয়ে সাইন ইন')}
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Step 1: Choose Testament (Illustrated Warm Parchment OT & Heavenly Sky NT Cards) */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#5D556B]">
          {t('Step 1 · Choose Testament', 'ধাপ ১ · নিয়ম নির্বাচন করুন')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Old Testament Card */}
          <button
            type="button"
            onClick={() => setSelectedTrackCode('OT')}
            className={`text-left rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex flex-col sm:flex-row items-center gap-5 bg-gradient-to-br from-[#FFF8DC] via-[#FEF3C7] to-[#FDE68A]/75 ${
              selectedTrackCode === 'OT'
                ? 'border-[#D97706] ring-2 ring-[#D97706]/35 shadow-sm'
                : 'border-[#FCD34D] hover:border-[#D97706]'
            }`}
          >
            <div className="w-full sm:w-44 aspect-[16/10] rounded-xl overflow-hidden border border-[#F59E0B]/40 bg-[#FEF3C7] shrink-0">
              {otImgOk ? (
                <img
                  src="/src/assets/images/testament_old_scroll_1796500207614.jpg"
                  alt="Old Testament ancient open parchment Bible"
                  referrerPolicy="no-referrer"
                  onError={() => setOtImgOk(false)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-[#B45309]" />
                </div>
              )}
            </div>

            <div className="flex-1 w-full space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">
                  39 {t('Books', 'টি বই')} · 45 {t('Levels', 'লেভেল')}
                </span>
                {selectedTrackCode === 'OT' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#92400E]">
                    <CheckCircle2 className="w-4 h-4" />
                    {t('Selected', 'নির্বাচিত')}
                  </span>
                )}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1329]">
                {t('Old Testament (পুরাতন নিয়ম)', 'পুরাতন নিয়ম (Old Testament)')}
              </h3>
              <p className="text-xs text-[#6B4F1D]">
                {t(
                  'Genesis to Malachi · Creation, Patriarchs, Psalms & Prophets',
                  'আদিপুস্তক থেকে মালাখি · সৃষ্টি, পিতৃপুরুষ, গীতসংহিতা ও ভাববাদীগণ'
                )}
              </p>
              {otSummary && (
                <p className="text-xs font-mono-tabular font-semibold text-[#92400E] pt-1">
                  {otSummary.completed}/{otSummary.total} {t('Levels Completed', 'লেভেল সম্পন্ন')} ({otSummary.pct}%)
                </p>
              )}
            </div>
          </button>

          {/* New Testament Card */}
          <button
            type="button"
            onClick={() => setSelectedTrackCode('NT')}
            className={`text-left rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex flex-col sm:flex-row items-center gap-5 bg-gradient-to-br from-[#EFF6FF] via-[#E0F2FE] to-[#DBEAFE] ${
              selectedTrackCode === 'NT'
                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/35 shadow-sm'
                : 'border-[#93C5FD] hover:border-[#2563EB]'
            }`}
          >
            <div className="w-full sm:w-44 aspect-[16/10] rounded-xl overflow-hidden border border-[#60A5FA]/40 bg-[#DBEAFE] shrink-0">
              {ntImgOk ? (
                <img
                  src="/src/assets/images/testament_new_cross_1796500208775.jpg"
                  alt="New Testament glowing cross and open Bible"
                  referrerPolicy="no-referrer"
                  onError={() => setNtImgOk(false)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-[#1D4ED8]" />
                </div>
              )}
            </div>

            <div className="flex-1 w-full space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1D4ED8]">
                  27 {t('Books', 'টি বই')} · 45 {t('Levels', 'লেভেল')}
                </span>
                {selectedTrackCode === 'NT' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                    <CheckCircle2 className="w-4 h-4" />
                    {t('Selected', 'নির্বাচিত')}
                  </span>
                )}
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1329]">
                {t('New Testament (নতুন নিয়ম)', 'নতুন নিয়ম (New Testament)')}
              </h3>
              <p className="text-xs text-[#334155]">
                {t(
                  'Matthew to Revelation · Gospels, Acts, Epistles & Eternal Hope',
                  'মথি থেকে প্রকাশিত বাক্য · সুসমাচার, প্রেরিত, পত্রাবলী ও আশা'
                )}
              </p>
              {ntSummary && (
                <p className="text-xs font-mono-tabular font-semibold text-[#1D4ED8] pt-1">
                  {ntSummary.completed}/{ntSummary.total} {t('Levels Completed', 'লেভেল সম্পন্ন')} ({ntSummary.pct}%)
                </p>
              )}
            </div>
          </button>
        </div>
      </section>

      {loading || !currentTrack ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 rounded-2xl bg-[#EAE6F6] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* Step 2: Select Stage (Beginner Green, Medium Blue, Advanced Purple — matching Infographic Screen 3) */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-[#5D556B]">
              {t('Step 2 · Select Stage', 'ধাপ ২ · ধাপ বাছাই করুন')} ·{' '}
              <span className="text-[#1C1329]">
                {selectedTrackCode === 'OT'
                  ? t('Old Testament', 'পুরাতন নিয়ম')
                  : t('New Testament', 'নতুন নিয়ম')}
              </span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {currentTrack.stages.map((st) => {
                const isSelected = currentStage?.id === st.id;
                const vis = getStageVisual(st.code);
                const StageIcon = vis.Icon;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStageCode(st.code)}
                    className={`text-left rounded-2xl p-5 border transition-all cursor-pointer ${
                      isSelected
                        ? vis.selectedCard
                        : 'bg-white border-[#E3DFF0] hover:border-[#C4B5FD]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${vis.iconBg}`}
                        >
                          <StageIcon className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                            {t(st.nameEn, st.nameBn)}
                          </h3>
                          <p className="text-xs text-[#5D556B] mt-0.5 tabular-nums">
                            ({st.levelCount} {t('Levels', 'লেভেল')}) ·{' '}
                            {t(`Start with ${st.initialQuestions} Qs`, `শুরু ${st.initialQuestions} প্রশ্নে`)}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className={`w-5 h-5 shrink-0 mt-1 ${vis.accentText}`} />
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className={`font-semibold ${vis.accentText}`}>
                          {st.isCompleted
                            ? t('Completed', 'সম্পন্ন')
                            : !st.isUnlocked
                              ? t('Locked', 'লক')
                              : t('Unlocked & Ready', 'উন্মুক্ত ও প্রস্তুত')}
                        </span>
                        <span className="text-[#5D556B]">
                          {st.completedLevels} / {st.totalLevels} ({st.completionPercentage}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                        <div
                          className={`h-full transition-all ${vis.progressFill}`}
                          style={{ width: `${st.completionPercentage}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Stage Details & Level Grid */}
          {currentStage && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3DFF0] pb-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#1C1329]">
                    {t(currentStage.nameEn, currentStage.nameBn)} — {t('Level Progression', 'লেভেল তালিকা')}
                  </h3>
                  <p className="text-xs text-[#5D556B] mt-0.5">
                    {t(
                      `Each level increases by +${currentStage.questionIncrement} questions. Completing all ${currentStage.totalLevels} levels awards the ${currentStage.nameEn} Certificate.`,
                      `প্রতি লেভেলে +${currentStage.questionIncrement}টি প্রশ্ন বৃদ্ধি পায়। সব ${currentStage.totalLevels}টি লেভেল শেষ করলে ${currentStage.nameBn} সার্টিফিকেট অর্জিত হবে।`
                    )}
                  </p>
                </div>

                {currentStage.isCompleted && (
                  <button
                    type="button"
                    onClick={() => setActiveView('certificates')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-lg cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    {t('View Stage Certificate', 'সার্টিফিকেট দেখুন')}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {currentStage.levels.map((lvl) => (
                  <div
                    key={lvl.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      lvl.isCompleted
                        ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                        : lvl.isUnlocked
                          ? 'bg-white border-[#E3DFF0] hover:border-[#5B21B6]'
                          : 'bg-[#F3F1F8] border-[#E3DFF0] opacity-75'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-tabular font-semibold text-[#5B21B6]">
                          {t('Level', 'লেভেল')} {lvl.levelNumber}
                        </span>
                        <span className="tabular-nums font-medium text-[#5D556B]">
                          {lvl.questionCount} {t('Qs', 'প্রশ্ন')}
                        </span>
                      </div>

                      <h4 className="text-base font-semibold text-[#1C1329] mt-2">
                        {t(lvl.titleEn, lvl.titleBn)}
                      </h4>

                      {lvl.bestPercentage !== null && (
                        <p className="text-xs font-semibold text-[#15803D] mt-1.5 tabular-nums">
                          {t('Best Score:', 'সর্বোচ্চ নম্বর:')} {lvl.bestPercentage}%
                        </p>
                      )}
                    </div>

                    {!lvl.isUnlocked ? (
                      <div className="inline-flex items-center gap-1.5 text-xs text-[#5D556B]">
                        <Lock className="w-3.5 h-3.5" />
                        {t('Complete previous level', 'পূর্ববর্তী লেভেল শেষ করুন')}
                      </div>
                    ) : lvl.resumableAttemptId ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={startingLevelId === lvl.id}
                          onClick={() => handleStartLevel(lvl.id, false)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-xl cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          {t('Resume', 'চালিয়ে যান')}
                        </button>
                        <button
                          type="button"
                          title={t('Start fresh', 'নতুন করে শুরু')}
                          disabled={startingLevelId === lvl.id}
                          onClick={() => handleStartLevel(lvl.id, true)}
                          className="p-2.5 border border-[#D4CEC2] bg-white rounded-xl hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#5D556B]" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={startingLevelId === lvl.id}
                        onClick={() => handleStartLevel(lvl.id, true)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                          lvl.isCompleted
                            ? 'bg-white border border-[#16A34A] text-[#15803D] hover:bg-[#ECFDF5]'
                            : 'bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] text-white hover:from-[#4C1D95] hover:to-[#5B21B6]'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        {startingLevelId === lvl.id
                          ? t('Loading...', 'লোড হচ্ছে...')
                          : lvl.isCompleted
                            ? t('Retake Level', 'পুনরায় দিন')
                            : t('Start Level', 'শুরু করুন')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
