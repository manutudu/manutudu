import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Lock,
  Play,
  Shield,
  Smile,
  Sparkles,
  Star,
  Unlock,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { KIDS_STORYBOOKS, type KidsStorybookScript } from '../data/kidsStorybooks.ts';
import type { ActiveQuizSession, BibleStory } from '../types/index.ts';
import { KidsStorybookPlayer } from './KidsStorybookPlayer.tsx';

const COMPLETED_STORAGE_KEY = 'kids_completed_stories_v1';

function buildFallbackScript(story: BibleStory, index: number): KidsStorybookScript {
  const image = '/src/assets/images/kids_story_circle_1796501178046.jpg';
  return {
    topicKey: story.kidsTopicKey || `story_${story.id}`,
    orderNumber: index + 1,
    testament: index < 8 ? 'OT' : 'NT',
    coverImage: image,
    moralEn: story.summaryEn,
    moralBn: story.summaryBn,
    prayerEn: 'Thank You, God, for teaching us love and wisdom from Your Bible!',
    prayerBn: 'ধন্যবাদ ঈশ্বর, পবিত্র বাইবেল থেকে আমাদের ভালোবাসা ও প্রজ্ঞা শেখানোর জন্য!',
    scenes: [
      {
        sceneNumber: 1,
        headingEn: story.titleEn,
        headingBn: story.titleBn,
        textEn: story.contentEn,
        textBn: story.contentBn,
        captionEn: story.verseRange,
        captionBn: story.verseRange,
        image,
        backdropClass: 'from-purple-950/75 via-transparent to-transparent',
      },
    ],
  };
}

export const KidsModeView: React.FC = () => {
  const { apiFetch, t, profile, firebaseUser, signInWithGoogle, setActiveQuiz, refreshProfile } =
    useApp();

  const [stories, setStories] = useState<BibleStory[]>([]);
  const [activeStory, setActiveStory] = useState<BibleStory | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [filterTestament, setFilterTestament] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);
  const [listenOnlySignal, setListenOnlySignal] = useState(0);
  const [completedKeys, setCompletedKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(COMPLETED_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Parent / Guardian Controls
  const [showParentControls, setShowParentControls] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinVerified, setPinVerified] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [parentNotice, setParentNotice] = useState<string | null>(null);

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  useEffect(() => {
    setLoading(true);
    apiFetch<BibleStory[]>('/api/kids/topics')
      .then((data) => {
        setStories(data);
        if (data[0]) setActiveStory(data[0]);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const badges: string[] = profile?.kidsBadgesJson
    ? JSON.parse(profile.kidsBadgesJson)
    : [];

  const handleStoryCompleted = useCallback((topicKey: string) => {
    setCompletedKeys((prev) => {
      if (prev.includes(topicKey)) return prev;
      const next = [...prev, topicKey];
      try {
        localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const scrollToTheater = () => {
    const el = document.getElementById('kids-storybook-theater');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openStoryInTheater = (story: BibleStory, mode: 'view' | 'watch' | 'listen') => {
    setActiveStory(story);
    window.setTimeout(() => {
      scrollToTheater();
      if (mode === 'watch') {
        setAutoPlaySignal((s) => s + 1);
      } else if (mode === 'listen') {
        setListenOnlySignal((s) => s + 1);
      }
    }, 60);
  };

  const startKidsQuiz = async (kidsTopicKey?: string) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setStarting(true);
    try {
      const session = await apiFetch<ActiveQuizSession>('/api/quizzes/start', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'kids',
          kidsTopicKey,
        }),
      });
      setActiveQuiz(session);
    } catch (err) {
      console.error(err);
    } finally {
      setStarting(false);
    }
  };

  const verifyParentalPin = async () => {
    setPinError(null);
    try {
      const res = await apiFetch<{ verified: boolean }>('/api/auth/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput }),
      });
      if (res.verified) {
        setPinVerified(true);
        setPinInput('');
      } else {
        setPinError(t('Incorrect Guardian PIN.', 'অভিভাবক পিন সঠিক নয়।'));
      }
    } catch {
      setPinError(t('Could not verify PIN.', 'পিন যাচাই করা যায়নি।'));
    }
  };

  const saveParentalSettings = async (locked: boolean) => {
    if (!firebaseUser) return;
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...(newPin.trim() ? { parentalPin: newPin.trim() } : {}),
          kidsModeLocked: locked,
        }),
      });
      setNewPin('');
      await refreshProfile();
      setParentNotice(
        t('Parent/Guardian controls updated.', 'অভিভাবক নিয়ন্ত্রণ সংরক্ষিত হয়েছে।')
      );
      setTimeout(() => setParentNotice(null), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  const filteredStories = useMemo(() => {
    return stories.filter((st, idx) => {
      if (filterTestament === 'ALL') return true;
      const script = st.kidsTopicKey ? KIDS_STORYBOOKS[st.kidsTopicKey] : undefined;
      const testament = script?.testament ?? (idx < 8 ? 'OT' : 'NT');
      return testament === filterTestament;
    });
  }, [filterTestament, stories]);

  const activeScript = useMemo(() => {
    if (!activeStory) return null;
    const key = activeStory.kidsTopicKey || '';
    const idx = stories.findIndex((s) => s.id === activeStory.id);
    return KIDS_STORYBOOKS[key] || buildFallbackScript(activeStory, idx >= 0 ? idx : 0);
  }, [activeStory, stories]);

  const exploredCount = useMemo(() => {
    const validKeys = new Set(stories.map((s) => s.kidsTopicKey).filter(Boolean));
    return completedKeys.filter((k) => validKeys.has(k)).length;
  }, [completedKeys, stories]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Kids Mode Hero Header */}
      <div className="bg-[#FFF6EB] border border-[#FED7AA] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl">
          <div className="w-28 h-24 rounded-2xl overflow-hidden border border-[#FDBA74] bg-[#FFEDD5] shrink-0">
            {!failedImages['header'] ? (
              <img
                src="/src/assets/images/kids_story_circle_1796501178046.jpg"
                alt="Happy children reading an illustrated Bible together under a sunny tree"
                referrerPolicy="no-referrer"
                onError={() => markImageFailed('header')}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Smile className="w-9 h-9 text-[#D97706]" />
              </div>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#B45309]">
              {t(
                'Age 5+ · Watch, Read & Listen · No Stressful Timer',
                '৫+ বয়স · দেখুন, পড়ুন ও শুনুন · কোনো কঠিন টাইমার নেই'
              )}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1C1329]">
              {t('Kids Bible Stories & Quiz (5+)', 'শিশুদের ১৬টি বাইবেল গল্প ও কুইজ (৫+)')}
            </h1>
            <p className="text-sm text-[#5D556B] leading-relaxed">
              {t(
                `Watch, read, and listen to all ${stories.length || 16} colorful Bible picture-book stories in Bengali & English, then play fun quizzes to earn Stars!`,
                `বাংলা ও ইংরেজিতে রঙিন ছবিসহ সকল ${stories.length || 16}টি মজার বাইবেল গল্প দেখুন, পড়ুন ও শুনুন এবং কুইজ খেলে স্টার অর্জন করুন!`
              )}
            </p>
          </div>
        </div>

        {/* Stars, Stories Explored, Mixed Quiz & Parent Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-[#FED7AA] rounded-xl px-4 py-2.5 flex items-center gap-3">
            <Star className="w-6 h-6 text-[#D97706] fill-[#FBBF24]" />
            <div>
              <p className="text-xs text-[#5D556B]">{t('Stars · Stories', 'স্টার · গল্প')}</p>
              <p className="font-mono-tabular text-base sm:text-lg font-bold text-[#1C1329]">
                {profile?.kidsStars ?? 0} ★ · {exploredCount}/{stories.length || 16}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={starting}
            onClick={() => startKidsQuiz()}
            className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:from-[#D97706] hover:to-[#B45309] rounded-xl cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            {t("Let's Play Quiz!", 'সব গল্পের কুইজ খেলি!')}
          </button>

          <button
            type="button"
            onClick={() => setShowParentControls((s) => !s)}
            className="inline-flex items-center gap-2 px-4 py-3 text-xs font-semibold bg-white border border-[#D4CEC2] rounded-xl hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
          >
            <Shield className="w-4 h-4 text-[#5B21B6]" />
            {t('Parent Controls', 'অভিভাবক নিয়ন্ত্রণ')}
          </button>
        </div>
      </div>

      {/* Parent/Guardian Controls Drawer */}
      {showParentControls && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1329] flex items-center gap-2">
              {profile?.kidsModeLocked ? (
                <Lock className="w-4 h-4 text-[#B45309]" />
              ) : (
                <Unlock className="w-4 h-4 text-[#15803D]" />
              )}
              {t('Parent & Guardian Controls', 'অভিভাবক ও গার্ডিয়ান নিয়ন্ত্রণ')}
            </h2>
            {badges.length > 0 && (
              <span className="text-xs text-[#15803D] font-medium">
                {t('Badges:', 'ব্যাজ:')} {badges.join(' · ')}
              </span>
            )}
          </div>
          <p className="text-xs text-[#5D556B]">
            {t(
              'All Kids Mode stories use gentle, non-violent, age-appropriate wording. Parents can set a PIN lock to keep learners in child-friendly content.',
              'শিশুদের মোডের প্রতিটি গল্প বয়স-উপযোগী ও সংবেদনশীল ভাষায় তৈরি। অভিভাবকেরা পিন লক সেট করতে পারবেন।'
            )}
          </p>
          {profile?.hasParentalPin && !pinVerified ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder={t('Enter Guardian PIN', 'অভিভাবক পিন দিন')}
                  className="px-3 py-2 text-sm border border-[#D4CEC2] rounded-lg"
                />
                <button
                  type="button"
                  onClick={verifyParentalPin}
                  className="px-4 py-2 text-xs font-semibold bg-[#5B21B6] text-white rounded-lg cursor-pointer"
                >
                  {t('Unlock Settings', 'সেটিংস খুলুন')}
                </button>
              </div>
              {pinError && <p className="text-xs text-red-700">{pinError}</p>}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder={t('Set 4-digit PIN (e.g. 1234)', 'পিন সেট করুন')}
                className="px-3 py-2 text-sm border border-[#D4CEC2] rounded-lg"
              />
              <button
                type="button"
                onClick={() => saveParentalSettings(!profile?.kidsModeLocked)}
                className="px-4 py-2 text-xs font-semibold bg-[#5B21B6] text-white rounded-lg cursor-pointer"
              >
                {profile?.kidsModeLocked
                  ? t('Disable Safe Lock', 'সেফ লক বন্ধ করুন')
                  : t('Enable Safe Lock', 'সেফ লক চালু করুন')}
              </button>
            </div>
          )}
          {parentNotice && <p className="text-xs text-[#15803D]">{parentNotice}</p>}
        </div>
      )}

      {/* Interactive Watch, Read & Listen Picture-Book Theater */}
      {activeStory && activeScript && (
        <KidsStorybookPlayer
          story={activeStory}
          script={activeScript}
          autoPlaySignal={autoPlaySignal}
          listenOnlySignal={listenOnlySignal}
          isCompleted={completedKeys.includes(activeScript.topicKey)}
          startingQuiz={starting}
          onStoryCompleted={handleStoryCompleted}
          onStartQuiz={(topicKey) => startKidsQuiz(topicKey)}
        />
      )}

      {/* Complete All 16 Illustrated Kids Bible Stories Gallery */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1329]">
              {t(
                `All ${stories.length || 16} Kids Bible Stories`,
                `সকল ${stories.length || 16}টি শিশুদের বাইবেল গল্প`
              )}
            </h2>
            <p className="text-sm text-[#5D556B] mt-1">
              {t(
                'Pick any story below to watch the animated scenes, read in Bengali or English, or listen aloud.',
                'নিচের যেকোনো গল্পে ক্লিক করে মজার ছবি দেখুন, সহজ ভাষায় পড়ুন অথবা গল্পটি শুনুন।'
              )}
            </p>
          </div>

          {/* Segmented Filter Tabs: All 16 / Old Testament / New Testament */}
          <div className="inline-flex items-center p-1 bg-[#EAE6F6] rounded-xl">
            <button
              type="button"
              onClick={() => setFilterTestament('ALL')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                filterTestament === 'ALL'
                  ? 'bg-white text-[#3B1F6E] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              {t(`All (${stories.length || 16})`, `সবগুলো (${stories.length || 16})`)}
            </button>
            <button
              type="button"
              onClick={() => setFilterTestament('OT')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                filterTestament === 'OT'
                  ? 'bg-white text-[#3B1F6E] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              {t('Old Testament (8)', 'পুরাতন নিয়ম (৮)')}
            </button>
            <button
              type="button"
              onClick={() => setFilterTestament('NT')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                filterTestament === 'NT'
                  ? 'bg-white text-[#3B1F6E] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              {t('New Testament (8)', 'নতুন নিয়ম (৮)')}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-72 rounded-2xl bg-[#EFECE6] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredStories.map((st) => {
              const globalIdx = stories.findIndex((x) => x.id === st.id);
              const key = st.kidsTopicKey || `story_${st.id}`;
              const script = KIDS_STORYBOOKS[key] || buildFallbackScript(st, globalIdx);
              const isSelected = activeStory?.id === st.id;
              const isDone = completedKeys.includes(key);
              const cardFailKey = `card_${st.id}`;

              return (
                <article
                  key={st.id}
                  className={`bg-white rounded-2xl overflow-hidden flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'border-2 border-[#5B21B6] shadow-md'
                      : 'border border-[#E6E1D6] hover:border-[#C4B5FD] shadow-xs'
                  }`}
                >
                  <div>
                    {/* Story Card Artwork */}
                    <button
                      type="button"
                      onClick={() => openStoryInTheater(st, 'view')}
                      className="w-full aspect-[4/3] bg-[#FFF4E8] overflow-hidden block relative group cursor-pointer"
                    >
                      {!failedImages[cardFailKey] ? (
                        <img
                          src={script.coverImage}
                          alt={t(st.titleEn, st.titleBn)}
                          referrerPolicy="no-referrer"
                          onError={() => markImageFailed(cardFailKey)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FFF4E8] to-[#FDE68A]/50">
                          <BookOpen className="w-10 h-10 text-[#D97706]" />
                        </div>
                      )}
                    </button>

                    {/* Story Title & Clean Unboxed Metadata */}
                    <div className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5D556B] font-mono-tabular">
                        <span>
                          {String(script.orderNumber).padStart(2, '0')} · {st.verseRange}
                        </span>
                        {isDone && (
                          <span className="inline-flex items-center gap-1 text-[#15803D] font-sans font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t('Read', 'পড়া সম্পন্ন')}
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[#1C1329] leading-snug">
                        {t(st.titleEn, st.titleBn)}
                      </h3>

                      <p className="text-xs text-[#5D556B] line-clamp-2 leading-relaxed">
                        {t(st.summaryEn, st.summaryBn)}
                      </p>
                    </div>
                  </div>

                  {/* Watch & Read, Listen, and Quiz Actions */}
                  <div className="px-4 pb-4 pt-2 border-t border-[#F3EFE6] space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openStoryInTheater(st, 'watch')}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold text-[#1C1329] bg-[#FDE047] hover:bg-[#FACC15] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {t('Watch & Read', 'দেখুন ও পড়ুন')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openStoryInTheater(st, 'listen')}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold text-[#5B21B6] bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        {t('Listen', 'শুনুন')}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={starting}
                      onClick={() => startKidsQuiz(key)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {t(
                        `Play Quiz (${st.questionCount ?? 0} Qs)`,
                        `কুইজ খেলুন (${st.questionCount ?? 0} প্রশ্ন)`
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
