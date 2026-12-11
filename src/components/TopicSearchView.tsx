import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Lightbulb,
  Search,
  Share2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { VerseShareModal, type ShareableVerse } from './VerseShareModal.tsx';
import type { TopicItem, TopicVerseResult } from '../types/index.ts';

export const TopicSearchView: React.FC = () => {
  const {
    apiFetch,
    t,
    lang,
    firebaseUser,
    signInWithGoogle,
    bibleVersions,
    selectedVersionCode,
    setSelectedVersionCode,
    openChapterInBible,
  } = useApp();

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<TopicItem | null>(null);
  const [matchedTopics, setMatchedTopics] = useState<TopicItem[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TopicVerseResult[]>([]);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [showStudyGuide, setShowStudyGuide] = useState(true);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableVerse | null>(null);

  useEffect(() => {
    apiFetch<TopicItem[]>('/api/topics')
      .then((data) => {
        setTopics(data);
        if (data[0]) {
          loadTopicVerses(data[0], selectedVersionCode);
        }
      })
      .catch((err) => console.error(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadTopicVerses = async (topic: TopicItem, versionOverride?: string) => {
    setSelectedTopic(topic);
    setMatchedTopics([]);
    setTestamentFilter('ALL');
    setLoading(true);
    const vCode = versionOverride || selectedVersionCode;
    try {
      const res = await apiFetch<{ topic: TopicItem; results: TopicVerseResult[] }>(
        `/api/topics/${topic.id}/verses?version=${encodeURIComponent(vCode)}`
      );
      setSelectedTopic(res.topic);
      setResults(res.results);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const runSearchQuery = async (trimmed: string, versionOverride?: string) => {
    if (!trimmed) return;
    setSelectedTopic(null);
    setTestamentFilter('ALL');
    setLoading(true);
    const vCode = versionOverride || selectedVersionCode;
    try {
      const res = await apiFetch<{
        query: string;
        matchedTopics: TopicItem[];
        verses: TopicVerseResult[];
      }>(`/api/bible/search?q=${encodeURIComponent(trimmed)}&version=${encodeURIComponent(vCode)}`);
      setMatchedTopics(res.matchedTopics || []);
      setResults(res.verses || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearchQuery(query.trim());
  };

  useEffect(() => {
    if (selectedTopic) {
      loadTopicVerses(selectedTopic, selectedVersionCode);
    } else if (query.trim()) {
      runSearchQuery(query.trim(), selectedVersionCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVersionCode]);

  const filteredResults = useMemo(() => {
    if (testamentFilter === 'ALL') return results;
    return results.filter((r) => r.testamentCode === testamentFilter);
  }, [results, testamentFilter]);

  const otResultCount = useMemo(
    () => results.filter((r) => r.testamentCode === 'OT').length,
    [results]
  );
  const ntResultCount = useMemo(
    () => results.filter((r) => r.testamentCode === 'NT').length,
    [results]
  );

  const handleBookmark = async (verseId: number) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    try {
      await apiFetch('/api/bookmarks', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'verse', verseId }),
      });
      setNotice(t('Verse bookmarked', 'পদ বুকমার্ক করা হয়েছে'));
      setTimeout(() => setNotice(null), 2200);
    } catch (err) {
      console.error(err);
    }
  };

  const handleShare = (v: TopicVerseResult) => {
    setShareTarget({
      reference: v.reference,
      textEn: v.textEn,
      textBn: v.textBn,
      versionLabel:
        lang === 'bn'
          ? v.versionNameBn || v.versionCode
          : v.versionNameEn || v.versionCode,
      noteEn: v.relevanceNoteEn,
      noteBn: v.relevanceNoteBn,
    });
  };

  const speakVerse = (v: TopicVerseResult) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const text = lang === 'bn' ? v.textBn : `${v.reference}. ${v.textEn}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const selectTopicBySlug = (slug: string) => {
    const found = topics.find((tp) => tp.slug === slug);
    if (found) {
      setQuery('');
      loadTopicVerses(found);
    }
  };

  const activeStudyTopic = selectedTopic ?? (matchedTopics.length === 1 ? matchedTopics[0] : null);
  const studyGuide = activeStudyTopic?.studyGuide ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Search Controls */}
      <div className="bg-[#F6F4FF] border border-[#DDD6FE] rounded-2xl p-6 sm:p-8 space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6]">
            {t(
              'Find Answers Fast! · Bilingual Study Guides & Testament Context',
              'দ্রুত উত্তর ও শাস্ত্রপদ খুঁজুন · বিষয়ভিত্তিক ব্যাখ্যা ও প্রেক্ষাপট'
            )}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1329] mt-1 text-balance">
            {t('Bible Stories & Topic Search', 'গল্প ও বিষয়ভিত্তিক বাইবেল অনুসন্ধান')}
          </h1>
          <p className="text-sm text-[#5D556B] mt-1 max-w-3xl">
            {t(
              'Explore 18 core biblical themes with Old & New Testament insights, practical life applications, Carey & English Bible translations, and verified Scripture passages.',
              '১৮টি মূল বাইবেলীয় বিষয় নিয়ে পুরাতন ও নতুন নিয়মের দৃষ্টিভঙ্গি, বাস্তব জীবনের প্রয়োগ, কেরি ও ইংরেজি বাইবেল অনুবাদ এবং যাচাইকৃত শাস্ত্রপদ অনুসন্ধান করুন।'
            )}
          </p>
        </div>

        {/* Search Input & Bible Version Selector */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5D556B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'Search in English or বাংলা (e.g., Grace, Salvation, যীশুর জন্ম, সাহস, Matthew 1...)',
                'বাংলা বা ইংরেজিতে খুঁজুন (যেমন: পরিত্রাণ, অনুগ্রহ, সাহস, জন্ম, প্রার্থনা, Matthew 1...)'
              )}
              className="w-full pl-11 pr-4 py-3 text-sm bg-white border border-[#D4CEC2] rounded-xl focus:outline-none focus:border-[#5B21B6]"
            />
          </div>
          {bibleVersions.length > 0 && (
            <select
              aria-label={t('Bible Version', 'বাইবেল সংস্করণ')}
              value={selectedVersionCode}
              onChange={(e) => setSelectedVersionCode(e.target.value)}
              className="px-4 py-3 text-xs sm:text-sm font-semibold bg-white border border-[#D4CEC2] rounded-xl focus:outline-none focus:border-[#5B21B6]"
            >
              {bibleVersions.map((ver) => (
                <option key={ver.id} value={ver.code}>
                  {lang === 'bn' ? ver.nameBn : ver.nameEn}
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            className="px-6 py-3 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('Search Scripture', 'শাস্ত্রপদ খুঁজুন')}
          </button>
        </form>

        {/* Topic Selector Grid (18 Core Topics with Verse Counts) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#5D556B]">
            <span className="font-medium">
              {t('Browse Biblical Topics', 'বাইবেলীয় বিষয় নির্বাচন করুন')} · {topics.length}{' '}
              {t('Topics', 'টি বিষয়')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {topics.map((tp) => {
              const active = selectedTopic?.id === tp.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    loadTopicVerses(tp);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                      : 'bg-white text-[#1C1329] border-[#E6E1D6] hover:border-[#5B21B6]'
                  }`}
                >
                  <span>
                    {lang === 'bn' ? `${tp.nameBn} (${tp.nameEn})` : `${tp.nameEn} · ${tp.nameBn}`}
                  </span>
                  {typeof tp.verseCount === 'number' && tp.verseCount > 0 && (
                    <span
                      className={`ml-1.5 font-mono-tabular ${
                        active ? 'text-[#EDE9FE]' : 'text-[#5D556B]'
                      }`}
                    >
                      ({tp.verseCount})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs font-medium text-[#15803D] flex items-center gap-2">
          <Check className="w-4 h-4" />
          {notice}
        </div>
      )}

      {/* Matched Topics Banner when searching by keyword */}
      {!selectedTopic && matchedTopics.length > 0 && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 space-y-3">
          <p className="text-xs font-semibold text-[#5B21B6]">
            {t('Matching Topics Found — Click to view full study guide', 'মিলে যাওয়া বিষয়সমূহ — বিস্তারিত অধ্যয়নের জন্য ক্লিক করুন')}
          </p>
          <div className="flex flex-wrap gap-2">
            {matchedTopics.map((mt) => (
              <button
                key={mt.id}
                type="button"
                onClick={() => {
                  setQuery('');
                  loadTopicVerses(mt);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#5B21B6] hover:bg-[#EDE9FE] cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn' ? `${mt.nameBn} (${mt.nameEn})` : `${mt.nameEn} · ${mt.nameBn}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Enriched Topic Study Guide & Context Panel */}
      {activeStudyTopic && (
        <section className="bg-white border border-[#E6E1D6] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E1D6] pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5D556B] font-mono-tabular">
                <span className="font-semibold text-[#5B21B6]">
                  {t('Topic Study Guide', 'বিষয়ভিত্তিক অধ্যয়ন সহায়িকা')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {results.length} {t('Verses', 'টি পদ')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('OT', 'পুরাতন নিয়ম')}: {activeStudyTopic.otCount ?? otResultCount}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('NT', 'নতুন নিয়ম')}: {activeStudyTopic.ntCount ?? ntResultCount}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1329]">
                {lang === 'bn'
                  ? `${activeStudyTopic.nameBn} (${activeStudyTopic.nameEn})`
                  : `${activeStudyTopic.nameEn} · ${activeStudyTopic.nameBn}`}
              </h2>
              <p className="text-sm text-[#5D556B] max-w-3xl">
                {t(activeStudyTopic.descriptionEn, activeStudyTopic.descriptionBn)}
              </p>
            </div>

            {studyGuide && (
              <button
                type="button"
                onClick={() => setShowStudyGuide((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CEC2] text-[#1C1329] hover:bg-[#FAF9F6] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                {showStudyGuide ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    {t('Hide Study Details', 'অধ্যয়ন তথ্য লুকান')}
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    {t('Show Study Details', 'বিস্তারিত তথ্য দেখুন')}
                  </>
                )}
              </button>
            )}
          </div>

          {studyGuide && showStudyGuide && (
            <div className="space-y-6">
              {/* Biblical Overview */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[#5B21B6]">
                  {t('Biblical Overview & Meaning', 'শাস্ত্রীয় সারসংক্ষেপ ও তাৎপর্য')}
                </h3>
                <p className="text-sm sm:text-base text-[#1C1329] leading-relaxed">
                  {t(studyGuide.summaryEn, studyGuide.summaryBn)}
                </p>
              </div>

              {/* OT & NT Perspectives + Practical Application */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-[#E6E1D6]">
                <div className="space-y-1.5 pt-2">
                  <p className="text-xs font-semibold text-[#B45309]">
                    {t('Old Testament Perspective', 'পুরাতন নিয়মের দৃষ্টিভঙ্গি')}
                  </p>
                  <p className="text-sm text-[#5D556B] leading-relaxed">
                    {t(studyGuide.otPerspectiveEn, studyGuide.otPerspectiveBn)}
                  </p>
                </div>
                <div className="space-y-1.5 pt-2">
                  <p className="text-xs font-semibold text-[#5B21B6]">
                    {t('New Testament Perspective', 'নতুন নিয়মের দৃষ্টিভঙ্গি')}
                  </p>
                  <p className="text-sm text-[#5D556B] leading-relaxed">
                    {t(studyGuide.ntPerspectiveEn, studyGuide.ntPerspectiveBn)}
                  </p>
                </div>
                <div className="space-y-1.5 pt-2">
                  <p className="text-xs font-semibold text-[#15803D]">
                    {t('Daily Life Application', 'দৈনন্দিন জীবনে প্রয়োগ')}
                  </p>
                  <p className="text-sm text-[#5D556B] leading-relaxed">
                    {t(studyGuide.practicalApplicationEn, studyGuide.practicalApplicationBn)}
                  </p>
                </div>
              </div>

              {/* Key Takeaway & Related Topics */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E1D6]">
                <div className="flex items-start gap-3">
                  <Lightbulb className="w-4 h-4 text-[#B45309] mt-0.5 shrink-0" />
                  <div className="text-sm text-[#1C1329]">
                    <span className="font-semibold">
                      {t('Key Takeaway:', 'মূল শিক্ষা:')}{' '}
                    </span>
                    <span className="text-[#5D556B]">
                      {t(studyGuide.keyTakeawayEn, studyGuide.keyTakeawayBn)}
                    </span>
                  </div>
                </div>

                {studyGuide.relatedSlugs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D556B]">
                      <Compass className="w-3.5 h-3.5" />
                      {t('Related:', 'সম্পর্কিত:')}
                    </span>
                    {studyGuide.relatedSlugs.map((slug) => {
                      const relTopic = topics.find((tp) => tp.slug === slug);
                      if (!relTopic) return null;
                      return (
                        <button
                          key={slug}
                          type="button"
                          onClick={() => selectTopicBySlug(slug)}
                          className="px-2.5 py-1 text-xs font-semibold text-[#5B21B6] bg-white border border-[#D4CEC2] hover:border-[#5B21B6] rounded-md cursor-pointer whitespace-nowrap"
                        >
                          {lang === 'bn' ? relTopic.nameBn : relTopic.nameEn}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Keywords Index */}
              <div className="text-xs text-[#5D556B]">
                <span className="font-semibold text-[#1C1329]">
                  {t('Search Keywords:', 'সম্পর্কিত কীওয়ার্ড:')}{' '}
                </span>
                <span>
                  {lang === 'bn' ? activeStudyTopic.keywordsBn : activeStudyTopic.keywordsEn}
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Results Header & Testament Filter */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-[#1C1329] tabular-nums">
            {selectedTopic
              ? t(
                  `Scripture Verses for "${selectedTopic.nameEn}" (${filteredResults.length})`,
                  `“${selectedTopic.nameBn}” বিষয়ক শাস্ত্রপদ (${filteredResults.length}টি)`
                )
              : t(
                  `Search Results for "${query}" (${filteredResults.length})`,
                  `“${query}” অনুসন্ধানের ফলাফল (${filteredResults.length}টি)`
                )}
          </div>

          {results.length > 0 && (
            <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
              <button
                type="button"
                onClick={() => setTestamentFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  testamentFilter === 'ALL'
                    ? 'bg-white text-[#5B21B6] shadow-xs'
                    : 'text-[#5D556B] hover:text-[#1C1329]'
                }`}
              >
                {t('All', 'সকল')} ({results.length})
              </button>
              <button
                type="button"
                onClick={() => setTestamentFilter('OT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  testamentFilter === 'OT'
                    ? 'bg-white text-[#5B21B6] shadow-xs'
                    : 'text-[#5D556B] hover:text-[#1C1329]'
                }`}
              >
                {t('Old Testament', 'পুরাতন নিয়ম')} ({otResultCount})
              </button>
              <button
                type="button"
                onClick={() => setTestamentFilter('NT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  testamentFilter === 'NT'
                    ? 'bg-white text-[#5B21B6] shadow-xs'
                    : 'text-[#5D556B] hover:text-[#1C1329]'
                }`}
              >
                {t('New Testament', 'নতুন নিয়ম')} ({ntResultCount})
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-xl bg-[#EFECE6] animate-pulse" />
            ))}
          </div>
        ) : filteredResults.length === 0 ? (
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-8 text-center space-y-2">
            <p className="text-base font-semibold text-[#1C1329]">
              {t('No matching verses found', 'কোনো মিল পাওয়া যায়নি')}
            </p>
            <p className="text-sm text-[#5D556B]">
              {t(
                'Try another keyword in Bengali or English, switch the Testament filter above, or select one of the 18 core topics.',
                'বাংলা বা ইংরেজিতে অন্য শব্দ দিয়ে খুঁজুন, উপরের টেস্টামেন্ট ফিল্টার পরিবর্তন করুন অথবা ১৮টি বিষয় থেকে একটি বেছে নিন।'
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredResults.map((r) => {
              const contextNote = lang === 'bn' ? r.relevanceNoteBn : r.relevanceNoteEn;
              return (
                <div
                  key={`${r.verseId}-${r.topicNameEn}-${r.versionCode ?? ''}`}
                  className="bg-white border border-[#E6E1D6] rounded-2xl p-6 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5D556B]">
                      <span className="font-semibold text-[#5B21B6]">
                        {lang === 'bn' ? r.topicNameBn : r.topicNameEn}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-semibold text-[#1C1329]">
                        {r.reference}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lang === 'bn' ? r.bookNameBn : r.bookNameEn} ·{' '}
                        {t('Ch.', 'অধ্যায়')} {r.chapterNumber}:{r.verseNumber}
                      </span>
                      {r.testamentCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {r.testamentCode === 'NT'
                              ? t('New Testament', 'নতুন নিয়ম')
                              : t('Old Testament', 'পুরাতন নিয়ম')}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'bn' ? r.versionNameBn : r.versionNameEn}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakVerse(r)}
                        title={t('Listen to verse', 'পদটি শুনুন')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#D4CEC2] rounded-lg hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#5B21B6]" />
                        {t('Listen', 'শুনুন')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openChapterInBible(r.bookId, r.chapterNumber)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#D4CEC2] rounded-lg hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#B45309]" />
                        {t('Read Chapter', 'অধ্যায় পড়ুন')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBookmark(r.verseId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#D4CEC2] rounded-lg hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-[#5B21B6]" />
                        {t('Bookmark', 'বুকমার্ক')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShare(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#D4CEC2] rounded-lg hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#5D556B]" />
                        {t('Share', 'শেয়ার')}
                      </button>
                    </div>
                  </div>

                  <p className="text-base sm:text-lg text-[#1C1329] leading-relaxed">
                    {lang === 'bn' ? r.textBn : r.textEn}
                  </p>
                  <p className="text-sm text-[#5D556B] leading-relaxed">
                    {lang === 'bn' ? r.textEn : r.textBn}
                  </p>

                  {contextNote && (
                    <div className="pt-2.5 border-t border-[#EFECE6] text-xs text-[#5D556B] leading-relaxed">
                      <span className="font-semibold text-[#15803D]">
                        {t('Topic Insight:', 'প্রাসঙ্গিক ব্যাখ্যা:')}{' '}
                      </span>
                      <span>{contextNote}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <VerseShareModal verse={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};
