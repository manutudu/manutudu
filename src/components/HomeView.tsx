import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Globe,
  Languages,
  Play,
  Search,
  ShieldCheck,
  Smile,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { ProgressSummary } from '../types/index.ts';

export const HomeView: React.FC = () => {
  const {
    lang,
    setLang,
    t,
    setActiveView,
    firebaseUser,
    dbUser,
    signInWithGoogle,
    authError,
    isAdmin,
    openReadOnlyBible,
    setBibleReadOnlyMode,
    apiFetch,
  } = useApp();

  const [heroImgOk, setHeroImgOk] = useState(true);
  const [kidsImgOk, setKidsImgOk] = useState(true);
  const [birthImgOk, setBirthImgOk] = useState(true);
  const [crossImgOk, setCrossImgOk] = useState(true);
  const [crestImgOk, setCrestImgOk] = useState(true);
  const [progress, setProgress] = useState<ProgressSummary | null>(null);

  useEffect(() => {
    if (!firebaseUser) {
      setProgress(null);
      return;
    }
    apiFetch<ProgressSummary>('/api/learning/progress')
      .then((res) => setProgress(res))
      .catch(() => setProgress(null));
  }, [apiFetch, firebaseUser]);

  const otPct = progress?.oldTestamentProgress.percentage ?? 0;
  const ntPct = progress?.newTestamentProgress.percentage ?? 0;
  const otDone = progress?.oldTestamentProgress.completedLevels ?? 0;
  const otTotal = progress?.oldTestamentProgress.totalLevels ?? 45;
  const ntDone = progress?.newTestamentProgress.completedLevels ?? 0;
  const ntTotal = progress?.newTestamentProgress.totalLevels ?? 45;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* Workspace Utility Bar (Language Switch, Read-Only Mode, Kids, Certificates, Admin) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E3DFF0]">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-[#5D556B] flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#5B21B6]" />
            {t('Language', 'ভাষা')}
          </span>
          <div className="inline-flex items-center p-1 bg-[#EAE6F6] rounded-lg">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-[#3B1F6E] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-[#3B1F6E] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openReadOnlyBible()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#F3EFFE] text-[#5B21B6] border border-[#DDD6FE] hover:bg-[#EAE2FE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            {t('Read Bible Only', 'শুধুমাত্র বাইবেল পড়ুন')}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('kids')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#FFF4E8] text-[#B45309] border border-[#FED7AA] hover:bg-[#FFEDD5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Smile className="w-4 h-4" />
            {t('Kids Mode (5+)', 'শিশু মোড (৫+)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('certificates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Award className="w-4 h-4" />
            {t('Certificates', 'সার্টিফিকেট')}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {t('Admin Panel', 'অ্যাডমিন প্যানেল')}
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {authError}
        </div>
      )}

      {/* Hero Split Section (Launcher + Illuminated Bible Showcase) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#E3DFF0] rounded-2xl p-6 sm:p-9 shadow-xs">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#B45309]">
              {t(
                'Learn · Quiz · Grow in Faith · 66 Books · 8 Languages',
                'শিখুন · কুইজ দিন · বিশ্বাসে বৃদ্ধি পান · ৬৬টি বই · ৮টি ভাষা'
              )}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold leading-[1.14] text-[#1C1329]">
              {t(
                'Explore the Bible, Test Your Knowledge!',
                'পবিত্র বাইবেল জানুন, আপনার জ্ঞান যাচাই করুন!'
              )}
            </h1>
            <p className="text-sm sm:text-base text-[#5D556B] leading-relaxed max-w-2xl">
              {t(
                'Study all 39 Old Testament & 27 New Testament books in English, বাংলা, Garo, Bawm, Chakma, Marma & Santali (Latin), advance through Beginner, Medium, and Advanced levels, and earn QR-verified certificates.',
                'পুরাতন নিয়মের ৩৯টি ও নতুন নিয়মের ২৭টি বই বাংলা, English, গারো, বম, চাকমা, মারমা ও সাঁওতালি ভাষায় পড়ুন, Beginner, Medium ও Advanced লেভেলে কুইজ দিন এবং QR সার্টিফিকেট অর্জন করুন।'
              )}
            </p>
          </div>

          {/* Primary Start Quiz + Stacked Quick Launcher Menu matching Infographic Screen 1 */}
          <div className="pt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (firebaseUser ? setActiveView('quiz') : signInWithGoogle())}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] hover:from-[#4C1D95] hover:to-[#5B21B6] rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {firebaseUser
                  ? t('Start Quiz', 'কুইজ শুরু করুন')
                  : t('Sign In & Start Quiz', 'সাইন ইন করে কুইজ শুরু করুন')}
              </button>

              <button
                type="button"
                onClick={() => openReadOnlyBible()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#5B21B6] bg-[#F5F3FF] border border-[#DDD6FE] hover:bg-[#EDE9FE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                {t('Read Bible Only', 'শুধুমাত্র বাইবেল পড়ুন')}
              </button>
            </div>

            {/* Crisp Quick-Action Menu Deck */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActiveView('search')}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF9FC] border border-[#E5E0EE] hover:border-[#5B21B6] hover:bg-[#F5F3FF] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C1329]">
                  <Search className="w-4 h-4 text-[#5B21B6]" />
                  {t('Bible Search', 'শাস্ত্রপদ অনুসন্ধান')}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5D556B]" />
              </button>

              <button
                type="button"
                onClick={() => setActiveView('profile')}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF9FC] border border-[#E5E0EE] hover:border-[#5B21B6] hover:bg-[#F5F3FF] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C1329]">
                  <TrendingUp className="w-4 h-4 text-[#16A34A]" />
                  {t('My Progress', 'আমার অগ্রগতি')}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5D556B]" />
              </button>

              <button
                type="button"
                onClick={() => setActiveView('certificates')}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF9FC] border border-[#E5E0EE] hover:border-[#D97706] hover:bg-[#FFFBEB] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C1329]">
                  <Award className="w-4 h-4 text-[#D97706]" />
                  {t('Certificate', 'সার্টিফিকেট')}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5D556B]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setBibleReadOnlyMode(false);
                  setActiveView('bible');
                }}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF9FC] border border-[#E5E0EE] hover:border-[#5B21B6] hover:bg-[#F5F3FF] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C1329]">
                  <Compass className="w-4 h-4 text-[#2563EB]" />
                  {t('66 Bible Books', '৬৬টি বই ও অধ্যায়')}
                </span>
                <ChevronRight className="w-4 h-4 text-[#5D556B]" />
              </button>
            </div>

            {dbUser && (
              <p className="text-xs text-[#5D556B]">
                {t('Signed in as', 'স্বাগতম:')} <strong className="text-[#1C1329]">{dbUser.displayName}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Hero Visual Artwork Card */}
        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#E3DFF0] bg-[#2D1657] min-h-[300px] shadow-xs">
          {heroImgOk ? (
            <img
              src="/src/assets/images/hero_bible_emblem_1796500207211.jpg"
              alt="Illuminated golden Bible with cross and laurel leaves in warm sunrise light"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgOk(false)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#3B1F6E] via-[#5B21B6] to-[#B45309]">
              <BookOpen className="w-14 h-14 text-[#FDE047] mb-3" />
              <p className="font-display text-2xl font-semibold text-white">Bible Quiz Master</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#1A0D33]/92 via-[#1A0D33]/55 to-transparent text-white">
            <p className="font-display text-2xl font-semibold text-[#FDE047]">
              Bible Quiz Master
            </p>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              {t(
                'Old Testament (39 Books) · New Testament (27 Books) · Beginner to Advanced',
                'পুরাতন নিয়ম (৩৯ বই) · নতুন নিয়ম (২৭ বই) · ধাপে ধাপে কুইজ ও সার্টিফিকেট'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3DFF0] rounded-xl p-5">
          <p className="text-xs text-[#5D556B]">{t('Bible Canon', 'বাইবেল কাঠামো')}</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#1C1329] mt-1">
            66 {t('Books', 'টি বই')}
          </p>
          <p className="text-xs text-[#5D556B] mt-1">
            {t('39 Old · 27 New Testament', '৩৯ পুরাতন · ২৭ নতুন নিয়ম')}
          </p>
        </div>
        <div className="bg-white border border-[#E3DFF0] rounded-xl p-5">
          <p className="text-xs text-[#5D556B]">{t('Learning Tracks', 'লার্নিং ট্র্যাক')}</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#5B21B6] mt-1">
            45 {t('Levels / Track', 'লেভেল / ট্র্যাক')}
          </p>
          <p className="text-xs text-[#5D556B] mt-1">
            {t('Beginner 10 · Medium 15 · Adv 20', 'Beginner ১০ · Medium ১৫ · Adv ২০')}
          </p>
        </div>
        <div className="bg-white border border-[#E3DFF0] rounded-xl p-5">
          <p className="text-xs text-[#5D556B]">{t('Topic Search', 'বিষয়ভিত্তিক অনুসন্ধান')}</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#15803D] mt-1">
            18 {t('Core Topics', 'টি মূল বিষয়')}
          </p>
          <p className="text-xs text-[#5D556B] mt-1">
            {t('Birth, Marriage, Faith, Grace & more', 'জন্ম, বিয়ে, বিশ্বাস, অনুগ্রহ ও আরও')}
          </p>
        </div>
        <div className="bg-white border border-[#E3DFF0] rounded-xl p-5">
          <p className="text-xs text-[#5D556B]">{t('Verification', 'সার্টিফিকেট যাচাই')}</p>
          <p className="font-mono-tabular text-2xl font-semibold text-[#B45309] mt-1">
            QR + ID
          </p>
          <p className="text-xs text-[#5D556B] mt-1">
            {t('Server-verified scores & certificates', 'সার্ভার-যাচাইকৃত ফলাফল ও সনদ')}
          </p>
        </div>
      </section>

      {/* Feature Showcase Cards mirroring the Infographic's 5 Sub-Panels + Read-Only Languages */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1329]">
              {t('Interactive Learning & Features', 'সহজ শিক্ষা, কুইজ ও মূল সুবিধাসমূহ')}
            </h2>
            <p className="text-sm text-[#5D556B] mt-1">
              {t(
                'Jump straight into Kids Bible stories, topic answers, personal progress, certificates, or mother-tongue Bible reading.',
                'শিশুদের বাইবেল গল্প, দ্রুত বিষয়ভিত্তিক অনুসন্ধান, অগ্রগতি ড্যাশবোর্ড, সার্টিফিকেট ও নিজস্ব ভাষায় বাইবেল পাঠে সরাসরি প্রবেশ করুন।'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* 1. Kids Bible Quiz (5+ Years) — Soft Peach Pastel Card */}
          <div className="bg-[#FFF6EB] border border-[#FED7AA] rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                  {t('Kids Bible Quiz (5+ Years)', 'শিশুদের বাইবেল কুইজ (৫+ বছর)')}
                </h3>
              </div>

              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#FDBA74]/60 bg-[#FFEDD5]">
                {kidsImgOk ? (
                  <img
                    src="/src/assets/images/kids_story_circle_1796501178046.jpg"
                    alt="Happy children reading an illustrated Bible together under a sunny tree"
                    referrerPolicy="no-referrer"
                    onError={() => setKidsImgOk(false)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Smile className="w-12 h-12 text-[#D97706]" />
                  </div>
                )}
              </div>

              <ul className="space-y-2 text-sm text-[#1C1329]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{t('Watch, Read & Listen Aloud', 'গল্প দেখুন, পড়ুন ও শুনুন')}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{t('16 Illustrated Bible Picture Stories', 'ছবিসহ ১৬টি মজার বাইবেল গল্প')}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{t('Fun Quizzes, Stars & Zero Timers', 'মজার কুইজ, স্টার ও কোনো টাইমার নেই')}</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setActiveView('kids')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:from-[#D97706] hover:to-[#B45309] rounded-xl transition-colors cursor-pointer"
            >
              <span>{t("Let's Play!", 'চলো খেলি!')}</span>
              <Play className="w-4 h-4 fill-current" />
            </button>
          </div>

          {/* 2. Bible Stories & Quick Topic Search — Soft Lavender Card */}
          <div className="bg-[#F6F4FF] border border-[#DDD6FE] rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                  {t('Bible Stories & Quick Search', 'গল্প ও দ্রুত বিষয়ভিত্তিক অনুসন্ধান')}
                </h3>
                <p className="text-xs font-semibold text-[#5B21B6] mt-0.5">
                  {t('Find Answers Fast!', 'সঠিক উত্তর ও শাস্ত্রপদ দ্রুত খুঁজুন!')}
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveView('search')}
                  className="w-full flex items-center gap-3 p-2.5 bg-white border border-[#E5E0EE] hover:border-[#5B21B6] rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div className="w-14 h-10 rounded-lg overflow-hidden shrink-0 bg-[#EFECE6]">
                    {birthImgOk ? (
                      <img
                        src="/src/assets/images/quiz_nativity_scene_1796500208608.jpg"
                        alt="Birth of Jesus Nativity scene"
                        referrerPolicy="no-referrer"
                        onError={() => setBirthImgOk(false)}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <span className="text-sm font-semibold text-[#1C1329]">
                    {t('Birth of Jesus', 'যীশুর জন্ম ও প্রতিজ্ঞা')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('search')}
                  className="w-full flex items-center gap-3 p-2.5 bg-white border border-[#E5E0EE] hover:border-[#5B21B6] rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div className="w-14 h-10 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5 text-[#B45309]" />
                  </div>
                  <span className="text-sm font-semibold text-[#1C1329]">
                    {t('Marriage & Family in Bible', 'বিয়ে ও পরিবার বিষয়ক শিক্ষা')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('search')}
                  className="w-full flex items-center gap-3 p-2.5 bg-white border border-[#E5E0EE] hover:border-[#5B21B6] rounded-xl text-left transition-colors cursor-pointer"
                >
                  <div className="w-14 h-10 rounded-lg overflow-hidden shrink-0 bg-[#EFF6FF]">
                    {crossImgOk ? (
                      <img
                        src="/src/assets/images/testament_new_cross_1796500208775.jpg"
                        alt="Glowing golden cross and Bible"
                        referrerPolicy="no-referrer"
                        onError={() => setCrossImgOk(false)}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <span className="text-sm font-semibold text-[#1C1329]">
                    {t('Death & Resurrection', 'মৃত্যু ও পুনরুত্থান')}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveView('search')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] hover:from-[#4C1D95] hover:to-[#5B21B6] rounded-xl transition-colors cursor-pointer"
            >
              <span>{t('Choose a Story / Topic', 'বিষয় বা গল্প নির্বাচন করুন')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 3. Progress Dashboard — Soft Rose-Cream Card */}
          <div className="bg-[#FFF5F7] border border-[#FBCFE8] rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                  {t('Progress Dashboard', 'অগ্রগতি ড্যাশবোর্ড')}
                </h3>
                <p className="text-sm font-semibold text-[#5B21B6] mt-1">
                  {dbUser
                    ? t(`Hello, ${dbUser.displayName}!`, `স্বাগতম, ${dbUser.displayName}!`)
                    : t('Sign in to track your scores', 'অগ্রগতি সংরক্ষণে সাইন ইন করুন')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white border border-[#F3E8EE] rounded-xl p-3.5 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#5D556B]">
                    {t('Old Testament', 'পুরাতন নিয়ম')}
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#16A34A]">{otPct}%</p>
                  <div className="h-2 rounded-full bg-[#DCFCE7] overflow-hidden">
                    <div
                      className="h-full bg-[#16A34A] transition-all"
                      style={{ width: `${otPct}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white border border-[#F3E8EE] rounded-xl p-3.5 text-center space-y-2">
                  <p className="text-xs font-semibold text-[#5D556B]">
                    {t('New Testament', 'নতুন নিয়ম')}
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#2563EB]">{ntPct}%</p>
                  <div className="h-2 rounded-full bg-[#DBEAFE] overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] transition-all"
                      style={{ width: `${ntPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="text-center space-y-2">
                <p className="text-xs font-semibold text-[#5D556B]">
                  {t('Completed Levels', 'সম্পন্ন লেভেলসমূহ')}
                </p>
                <div className="flex items-center justify-center gap-3 tabular-nums">
                  <span className="px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs font-semibold text-[#B45309]">
                    OT {otDone}/{otTotal}
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8]">
                    NT {ntDone}/{ntTotal}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveView('profile')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] hover:from-[#4C1D95] hover:to-[#5B21B6] rounded-xl transition-colors cursor-pointer"
            >
              <span>{t('View Details', 'বিস্তারিত দেখুন')}</span>
              <TrendingUp className="w-4 h-4" />
            </button>
          </div>

          {/* 4. Certificate Showcase — Warm Parchment Gold Card */}
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#1C1329] text-center">
                {t('Certificate', 'সার্টিফিকেট')}
              </h3>

              <div className="bg-[#FFFEFA] border-2 border-[#D97706] rounded-xl p-4">
                <div className="border border-[#FDE68A] rounded-lg p-4 text-center space-y-2">
                  <div className="flex justify-center">
                    {crestImgOk ? (
                      <img
                        src="/src/assets/images/certificate_crest_emblem_1796112714539.jpg"
                        alt="Certificate Crest Emblem"
                        referrerPolicy="no-referrer"
                        onError={() => setCrestImgOk(false)}
                        className="w-12 h-12 rounded-full object-contain border border-[#FDE68A]"
                      />
                    ) : (
                      <Award className="w-10 h-10 text-[#D97706]" />
                    )}
                  </div>
                  <p className="text-[11px] font-bold tracking-wide text-[#5B21B6]">
                    Bible Quiz Master
                  </p>
                  <p className="font-display text-base font-semibold text-[#1C1329]">
                    {t('Certificate of Achievement', 'সাফল্যের সনদপত্র')}
                  </p>
                  <p className="text-xs text-[#5D556B]">
                    {t('Awarded to', 'প্রাপক:')} <strong>{dbUser?.displayName || t('Faithful Learner', 'বাইবেল শিক্ষার্থী')}</strong>
                  </p>
                  <p className="text-[11px] text-[#B45309] font-medium">
                    {t('QR Verified · Stage & Complete Honors', 'QR যাচাইকৃত · প্রতিটি ধাপে সনদ')}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveView('certificates')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-[#1C1329] bg-[#FDE047] hover:bg-[#FACC15] rounded-xl transition-colors cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>{t('My Certificates & Verify', 'সার্টিফিকেট দেখুন ও যাচাই করুন')}</span>
            </button>
          </div>

          {/* 5. Read Bible Only & 8 Languages — Clean Sky-Lavender Card */}
          <div className="bg-[#F0F7FF] border border-[#BFDBFE] rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                  {t('Read Bible Only', 'শুধুমাত্র বাইবেল পড়ুন')}
                </h3>
                <p className="text-xs font-medium text-[#1D4ED8] mt-1">
                  {t('8 Languages & Parallel Versions', '৮টি ভাষায় পবিত্র শাস্ত্র পাঠ')}
                </p>
              </div>

              <div className="bg-white border border-[#DBEAFE] rounded-xl p-4 space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <Languages className="w-4 h-4 text-[#5B21B6] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#1C1329]">
                      {t('Bengali & English', 'বাংলা ও English')}
                    </p>
                    <p className="text-xs text-[#5D556B]">
                      {t('Carey Bible, WEB & King James (KJV)', 'কেরি বাইবেল, WEB ও KJV')}
                    </p>
                  </div>
                </div>
                <div className="border-t border-[#EFF6FF] pt-2.5 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#1C1329]">
                      {t('Own Language (Mother Tongue)', 'নিজস্ব ভাষা')}
                    </p>
                    <p className="text-xs text-[#5D556B]">
                      গারো (Garo), বম (Bawm), চাকমা (Chakma), মারমা (Marma), সাঁওতালি (Santali Latin)
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openReadOnlyBible()}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t('Open Read-Only Bible', 'শুধুমাত্র বাইবেল খুলুন')}</span>
            </button>
          </div>

          {/* 6. Admin Console (if Admin) OR Three-Level Learning Tracks Card */}
          {isAdmin ? (
            <div className="bg-[#EEF4FF] border border-[#BFDBFE] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#1D4ED8] text-center">
                  {t('Admin Panel', 'অ্যাডমিন প্যানেল')}
                </h3>
                <ul className="space-y-2 text-sm text-[#1C1329]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{t('Manage Bilingual Questions & AI Drafts', 'প্রশ্ন ও AI ড্রাফট ব্যবস্থাপনা')}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{t('Configure Books, Chapters & Levels', 'বই, অধ্যায় ও লেভেল নিয়ন্ত্রণ')}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{t('Track Users, Progress & Roles', 'ব্যবহারকারী ও অগ্রগতি তদারকি')}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{t('Issue, Verify & Audit Certificates', 'সার্টিফিকেট ও অডিট রিপোর্ট')}</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setActiveView('admin')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{t('Open Admin Console', 'অ্যাডমিন কনসোল খুলুন')}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#E3DFF0] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="text-center">
                  <h3 className="font-display text-xl font-semibold text-[#1C1329]">
                    {t('Three-Level Quiz Tracks', 'তিন-ধাপের কুইজ ট্র্যাক')}
                  </h3>
                  <p className="text-xs font-medium text-[#5B21B6] mt-1">
                    {t('Old & New Testament Mastery', 'পুরাতন ও নতুন নিয়ম অনুশীলন')}
                  </p>
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0]">
                    <span className="font-semibold text-[#15803D]">Beginner</span>
                    <span className="text-xs font-mono-tabular text-[#166534]">
                      10 {t('Levels', 'লেভেল')} · 10+ Qs
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                    <span className="font-semibold text-[#1D4ED8]">Medium</span>
                    <span className="text-xs font-mono-tabular text-[#1E40AF]">
                      15 {t('Levels', 'লেভেল')} · 15+ Qs
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE]">
                    <span className="font-semibold text-[#5B21B6]">Advanced</span>
                    <span className="text-xs font-mono-tabular text-[#4C1D95]">
                      20 {t('Levels', 'লেভেল')} · 20+ Qs
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveView('quiz')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-[#5B21B6] to-[#6D28D9] hover:from-[#4C1D95] hover:to-[#5B21B6] rounded-xl transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>{t('Select Testament & Level', 'নিয়ম ও লেভেল বাছাই করুন')}</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
