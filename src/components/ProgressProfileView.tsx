import React, { useCallback, useEffect, useState } from 'react';
import { Award, Bookmark, LogOut, Share2, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { VerseShareModal, type ShareableVerse } from './VerseShareModal.tsx';
import type { ProgressSummary } from '../types/index.ts';

interface BookmarkRow {
  id: number;
  itemType: 'verse' | 'story';
  verse?: { reference: string; textEn: string; textBn: string } | null;
  story?: { titleEn: string; titleBn: string; verseRange: string } | null;
  createdAt: string;
}

export const ProgressProfileView: React.FC = () => {
  const {
    apiFetch,
    t,
    lang,
    setLang,
    firebaseUser,
    dbUser,
    profile,
    signInWithGoogle,
    logOut,
    refreshProfile,
    setActiveView,
    isAdmin,
  } = useApp();

  const [tab, setTab] = useState<'progress' | 'bookmarks' | 'settings'>('progress');
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [churchOrGroup, setChurchOrGroup] = useState('');
  const [bio, setBio] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableVerse | null>(null);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [prog, bks] = await Promise.all([
        apiFetch<ProgressSummary>('/api/learning/progress'),
        apiFetch<BookmarkRow[]>('/api/bookmarks'),
      ]);
      setProgress(prog);
      setBookmarks(bks);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, firebaseUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (dbUser) setDisplayName(dbUser.displayName);
    if (profile) {
      setChurchOrGroup(profile.churchOrGroup || '');
      setBio(profile.bio || '');
    }
  }, [dbUser, profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          displayName,
          preferredLanguage: lang,
          churchOrGroup,
          bio,
        }),
      });
      await refreshProfile();
      setSavedMsg(t('Profile saved.', 'প্রোফাইল সংরক্ষিত হয়েছে।'));
      setTimeout(() => setSavedMsg(null), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  const removeBookmark = async (id: number) => {
    try {
      await apiFetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1C1329]">
            {t('Your Progress & Profile', 'আপনার অগ্রগতি ও প্রোফাইল')}
          </h1>
          <p className="text-sm text-[#5D556B] max-w-md mx-auto">
            {t(
              'Sign in with Google to track your Old & New Testament progress, quiz attempt history, bookmarks, and earned certificates.',
              'আপনার অগ্রগতি, কুইজ ইতিহাস, বুকমার্ক ও সার্টিফিকেট দেখতে Google দিয়ে সাইন ইন করুন।'
            )}
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl cursor-pointer"
          >
            {t('Sign In with Google', 'Google দিয়ে সাইন ইন')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-[#FFF5F7] border border-[#FBCFE8] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6]">
            {t('Progress Dashboard', 'অগ্রগতি ড্যাশবোর্ড')} · {dbUser?.email}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1329] mt-1">
            {dbUser?.displayName
              ? t(`Hello, ${dbUser.displayName}!`, `স্বাগতম, ${dbUser.displayName}!`)
              : t('Learner Profile', 'শিক্ষার্থী প্রোফাইল')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white border border-[#D4CEC2] rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#5B21B6]" />
              {t('Open Admin Panel', 'অ্যাডমিন প্যানেল')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveView('certificates')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] rounded-lg cursor-pointer"
          >
            <Award className="w-4 h-4" />
            {t('My Certificates', 'আমার সার্টিফিকেট')}
          </button>
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t('Sign Out', 'সাইন আউট')}
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-xl">
        {(
          [
            ['progress', t('Progress & History', 'অগ্রগতি ও ইতিহাস')],
            ['bookmarks', t('Bookmarks', 'বুকমার্ক')],
            ['settings', t('Profile & Settings', 'প্রোফাইল ও সেটিংস')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id ? 'bg-white text-[#1C1329] shadow-xs' : 'text-[#5D556B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'progress' && (
        <div className="space-y-8">
          {loading || !progress ? (
            <div className="h-40 rounded-2xl bg-[#EFECE6] animate-pulse" />
          ) : (
            <>
              {/* Real Attempt KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E6E1D6] rounded-xl p-5">
                  <p className="text-xs text-[#5D556B]">{t('Completed Levels', 'সম্পন্ন লেভেল')}</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#5B21B6] mt-1">
                    {progress.completedLevels}
                  </p>
                </div>
                <div className="bg-white border border-[#E6E1D6] rounded-xl p-5">
                  <p className="text-xs text-[#5D556B]">{t('Total Questions', 'মোট প্রশ্ন')}</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#1C1329] mt-1">
                    {progress.totalQuestions}
                  </p>
                  <p className="text-xs text-[#5D556B] mt-1 tabular-nums">
                    {progress.correctAnswers} {t('correct', 'সঠিক')} · {progress.wrongAnswers}{' '}
                    {t('wrong', 'ভুল')}
                  </p>
                </div>
                <div className="bg-white border border-[#E6E1D6] rounded-xl p-5">
                  <p className="text-xs text-[#5D556B]">{t('Average Score', 'গড় নম্বর')}</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#15803D] mt-1">
                    {progress.averageScore}%
                  </p>
                </div>
                <div className="bg-white border border-[#E6E1D6] rounded-xl p-5">
                  <p className="text-xs text-[#5D556B]">{t('Certificates Earned', 'অর্জিত সার্টিফিকেট')}</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#B45309] mt-1">
                    {progress.earnedCertificates.length}
                  </p>
                </div>
              </div>

              {/* Stage & Testament Completion Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#1C1329]">
                    {t('Stage Completion %', 'ধাপ অনুযায়ী অগ্রগতি %')}
                  </h2>
                  {(
                    [
                      ['Beginner', progress.beginnerPercentage],
                      ['Medium', progress.mediumPercentage],
                      ['Advanced', progress.advancedPercentage],
                    ] as const
                  ).map(([name, pct]) => (
                    <div key={name} className="space-y-1">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="font-medium text-[#1C1329]">{name}</span>
                        <span className="text-[#5D556B]">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                        <div className="h-full bg-[#5B21B6]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-[#E3DFF0] rounded-2xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#1C1329]">
                    {t('Testament Track Progress', 'পুরাতন ও নতুন নিয়ম অগ্রগতি')}
                  </h2>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-semibold text-[#15803D]">
                        {t('Old Testament Track', 'পুরাতন নিয়ম ট্র্যাক')}
                      </span>
                      <span className="text-[#5D556B]">
                        {progress.oldTestamentProgress.completedLevels} /{' '}
                        {progress.oldTestamentProgress.totalLevels} ({progress.oldTestamentProgress.percentage}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#DCFCE7] overflow-hidden">
                      <div
                        className="h-full bg-[#16A34A]"
                        style={{ width: `${progress.oldTestamentProgress.percentage}%` }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-semibold text-[#1D4ED8]">
                        {t('New Testament Track', 'নতুন নিয়ম ট্র্যাক')}
                      </span>
                      <span className="text-[#5D556B]">
                        {progress.newTestamentProgress.completedLevels} /{' '}
                        {progress.newTestamentProgress.totalLevels} ({progress.newTestamentProgress.percentage}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#DBEAFE] overflow-hidden">
                      <div
                        className="h-full bg-[#2563EB]"
                        style={{ width: `${progress.newTestamentProgress.percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Quiz History */}
              <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E6E1D6]">
                  <h2 className="text-base font-semibold text-[#1C1329]">
                    {t('Recent Quiz History', 'সাম্প্রতিক কুইজের ইতিহাস')}
                  </h2>
                </div>
                {progress.recentHistory.length === 0 ? (
                  <div className="p-6 text-sm text-[#5D556B]">
                    {t('No completed quizzes yet. Start a Learning Track level or Story Quiz!', 'এখনও কোনো কুইজ সম্পন্ন হয়নি।')}
                  </div>
                ) : (
                  <div className="divide-y divide-[#E6E1D6]">
                    {progress.recentHistory.map((h) => (
                      <div
                        key={h.id}
                        className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#1C1329]">
                            {t(h.titleEn, h.titleBn)}
                          </p>
                          <p className="text-xs text-[#5D556B]">
                            {h.mode} ·{' '}
                            {h.completedAt
                              ? new Date(h.completedAt).toLocaleString()
                              : ''}
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-mono-tabular font-semibold text-[#5B21B6]">
                            {h.percentage}%
                          </p>
                          <p className="text-xs text-[#5D556B]">
                            {h.correctAnswers}/{h.totalQuestions} {t('correct', 'সঠিক')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'bookmarks' && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl divide-y divide-[#E6E1D6]">
          <div className="px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1329]">
              {t('Saved Verses & Stories', 'সংরক্ষিত পদ ও গল্প')}
            </h2>
            <span className="text-xs text-[#5D556B] tabular-nums">{bookmarks.length}</span>
          </div>
          {bookmarks.length === 0 ? (
            <div className="p-8 text-sm text-[#5D556B] text-center">
              {t('No bookmarks yet. Save verses from the Bible Explorer or Topic Search.', 'এখনও কোনো বুকমার্ক নেই।')}
            </div>
          ) : (
            bookmarks.map((b) => (
              <div key={b.id} className="p-6 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#5B21B6] font-semibold">
                    <Bookmark className="w-3.5 h-3.5" />
                    {b.verse ? b.verse.reference : b.story?.verseRange}
                  </div>
                  <p className="text-base text-[#1C1329]">
                    {b.verse
                      ? lang === 'bn'
                        ? b.verse.textBn
                        : b.verse.textEn
                      : b.story
                        ? lang === 'bn'
                          ? b.story.titleBn
                          : b.story.titleEn
                        : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {b.verse && (
                    <button
                      type="button"
                      onClick={() =>
                        setShareTarget({
                          reference: b.verse!.reference,
                          textEn: b.verse!.textEn,
                          textBn: b.verse!.textBn,
                        })
                      }
                      className="p-2 text-[#5D556B] hover:text-[#5B21B6] cursor-pointer"
                      title={t('Share verse', 'পবিত্র পদ শেয়ার করুন')}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeBookmark(b.id)}
                    className="p-2 text-[#5D556B] hover:text-red-600 cursor-pointer"
                    title={t('Remove bookmark', 'মুছে ফেলুন')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E6E1D6] rounded-2xl p-6 sm:p-8 max-w-2xl space-y-5"
        >
          <h2 className="text-lg font-semibold text-[#1C1329]">
            {t('Account & Language Settings', 'অ্যাকাউন্ট ও ভাষা সেটিংস')}
          </h2>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5D556B]">
              {t('Full Name (shown on Certificates)', 'পূর্ণ নাম (সার্টিফিকেটে প্রদর্শিত হবে)')}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D4CEC2] rounded-xl focus:outline-none focus:border-[#5B21B6]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5D556B]">
              {t('Preferred Language', 'পছন্দের ভাষা')}
            </label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                    : 'bg-white border-[#D4CEC2]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                    : 'bg-white border-[#D4CEC2]'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5D556B]">
              {t('Church / Bible Study Group (Optional)', 'চার্চ বা বাইবেল স্টাডি গ্রুপ')}
            </label>
            <input
              type="text"
              value={churchOrGroup}
              onChange={(e) => setChurchOrGroup(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D4CEC2] rounded-xl focus:outline-none focus:border-[#5B21B6]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5D556B]">
              {t('Short Bio', 'সংক্ষিপ্ত পরিচিতি')}
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D4CEC2] rounded-xl focus:outline-none focus:border-[#5B21B6]"
            />
          </div>

          {savedMsg && <p className="text-xs font-medium text-[#15803D]">{savedMsg}</p>}

          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl cursor-pointer"
          >
            {t('Save Changes', 'পরিবর্তন সংরক্ষণ করুন')}
          </button>
        </form>
      )}

      <VerseShareModal verse={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};
