import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  Languages,
  Play,
  Search,
  Share2,
  Square,
  Type,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { VerseShareModal, type ShareableVerse } from './VerseShareModal.tsx';
import type {
  ActiveQuizSession,
  BibleBook,
  BibleChapter,
  BibleStory,
  BibleVerse,
  RegionalTranslationStatus,
} from '../types/index.ts';

type ReaderLangMode = 'both' | 'bn' | 'en';
type ReaderFontSize = 'sm' | 'md' | 'lg' | 'xl';
type ReaderTheme = 'paper' | 'parchment' | 'night';

const STANDARD_EDITIONS = [
  { code: 'CAREY', labelEn: 'Carey Bible (William Carey)', labelBn: 'কেরি বাইবেল (উইলিয়াম কেরি)' },
  { code: 'WEB_BN', labelEn: 'World English & Bengali', labelBn: 'বাংলা ও English (WEB)' },
  { code: 'KJV', labelEn: 'King James Version (KJV)', labelBn: 'কিং জেমস সংস্করণ (KJV)' },
] as const;

const REGIONAL_EDITIONS = [
  { code: 'GARO', labelEn: 'Garo', labelBn: 'গারো (Garo)', scriptTag: 'A·chik' },
  { code: 'BAWM', labelEn: 'Bawm', labelBn: 'বম (Bawm)', scriptTag: 'Bawm' },
  { code: 'CHAKMA', labelEn: 'Chakma', labelBn: 'চাকমা (Chakma)', scriptTag: 'চাকমা' },
  { code: 'MARMA', labelEn: 'Marma', labelBn: 'মারমা (Marma)', scriptTag: 'মারমা' },
  { code: 'SANTALI', labelEn: 'Santali', labelBn: 'সাঁওতালি (Santali)', scriptTag: 'Latin' },
] as const;

interface LastReadRecord {
  bookId: number;
  bookNameEn: string;
  bookNameBn: string;
  chapterId: number;
  chapterNumber: number;
  chapterTitleEn: string;
  chapterTitleBn: string;
}

export const BibleExplorerView: React.FC = () => {
  const {
    apiFetch,
    t,
    lang,
    firebaseUser,
    signInWithGoogle,
    setActiveQuiz,
    bibleVersions,
    selectedVersionCode,
    setSelectedVersionCode,
    pendingBibleTarget,
    clearPendingBibleTarget,
    bibleReadOnlyMode,
    setBibleReadOnlyMode,
  } = useApp();

  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [onlyReadableBooks, setOnlyReadableBooks] = useState(false);
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [bookSearch, setBookSearch] = useState('');
  const [loadingBooks, setLoadingBooks] = useState(true);

  const [selectedBook, setSelectedBook] = useState<BibleBook | null>(null);
  const [chapters, setChapters] = useState<BibleChapter[]>([]);
  const [stories, setStories] = useState<BibleStory[]>([]);
  const [bookQCount, setBookQCount] = useState(0);
  const [loadingBook, setLoadingBook] = useState(false);

  const [selectedChapter, setSelectedChapter] = useState<BibleChapter | null>(null);
  const [chapterVerses, setChapterVerses] = useState<BibleVerse[]>([]);
  const [chapterStories, setChapterStories] = useState<BibleStory[]>([]);
  const [regionalStatus, setRegionalStatus] = useState<RegionalTranslationStatus | null>(null);
  const [loadingChapter, setLoadingChapter] = useState(false);

  const [selectedStory, setSelectedStory] = useState<BibleStory | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableVerse | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [openLangMenu, setOpenLangMenu] = useState<'standard' | 'regional' | null>(null);
  const langPickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (langPickerRef.current && !langPickerRef.current.contains(e.target as Node)) {
        setOpenLangMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Reading customization preferences (persisted locally for Bible-only readers)
  const [readerLangMode, setReaderLangMode] = useState<ReaderLangMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('bqm_reader_lang');
      if (saved === 'both' || saved === 'bn' || saved === 'en') return saved;
    }
    return 'both';
  });
  const [readerFontSize, setReaderFontSize] = useState<ReaderFontSize>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('bqm_reader_font');
      if (saved === 'sm' || saved === 'md' || saved === 'lg' || saved === 'xl') return saved;
    }
    return 'md';
  });
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('bqm_reader_theme');
      if (saved === 'paper' || saved === 'parchment' || saved === 'night') return saved;
    }
    return 'paper';
  });
  const [compareAllVersions, setCompareAllVersions] = useState(false);
  const [showVerseNumbers, setShowVerseNumbers] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [lastRead, setLastRead] = useState<LastReadRecord | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('bqm_last_bible_read');
        return raw ? (JSON.parse(raw) as LastReadRecord) : null;
      } catch {
        return null;
      }
    }
    return null;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('bqm_reader_lang', readerLangMode);
    }
  }, [readerLangMode]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('bqm_reader_font', readerFontSize);
    }
  }, [readerFontSize]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('bqm_reader_theme', readerTheme);
    }
  }, [readerTheme]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    setLoadingBooks(true);
    apiFetch<BibleBook[]>('/api/books')
      .then((data) => setBooks(data))
      .catch((err) => console.error(err))
      .finally(() => setLoadingBooks(false));
  }, [apiFetch]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return books.filter((b) => {
      if (testamentFilter !== 'ALL' && b.testamentCode !== testamentFilter) return false;
      if (onlyReadableBooks && (b.seededStoryCount ?? 0) === 0) {
        return false;
      }
      if (!q) return true;
      return (
        b.nameEn.toLowerCase().includes(q) ||
        b.nameBn.toLowerCase().includes(q) ||
        b.abbreviation.toLowerCase().includes(q)
      );
    });
  }, [books, testamentFilter, onlyReadableBooks, bookSearch]);

  const storyBooksCount = useMemo(
    () => books.filter((b) => (b.seededStoryCount ?? 0) > 0).length,
    [books]
  );

  const openBook = async (book: BibleBook) => {
    setSelectedBook(book);
    setSelectedChapter(null);
    setSelectedStory(null);
    setQuizError(null);
    setLoadingBook(true);
    try {
      const data = await apiFetch<{
        book: BibleBook;
        chapters: BibleChapter[];
        stories: BibleStory[];
        questionCount: number;
      }>(`/api/books/${book.id}`);
      setChapters(data.chapters);
      setStories(data.stories);
      setBookQCount(data.questionCount);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBook(false);
    }
  };

  const openChapter = async (
    ch: BibleChapter,
    versionCodeOverride?: string,
    bookOverride?: BibleBook
  ) => {
    stopSpeech();
    setSelectedChapter(ch);
    setSelectedStory(null);
    setQuizError(null);
    setLoadingChapter(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    const vCode = compareAllVersions ? 'ALL' : versionCodeOverride || selectedVersionCode;
    try {
      const data = await apiFetch<{
        chapter: BibleChapter;
        verses: BibleVerse[];
        stories: BibleStory[];
        regionalStatus?: RegionalTranslationStatus | null;
      }>(`/api/chapters/${ch.id}?version=${encodeURIComponent(vCode)}`);
      setChapterVerses(data.verses);
      setChapterStories(data.stories);
      setRegionalStatus(data.regionalStatus ?? null);

      const targetBook = bookOverride ?? selectedBook;
      if (targetBook && typeof window !== 'undefined') {
        const rec: LastReadRecord = {
          bookId: targetBook.id,
          bookNameEn: targetBook.nameEn,
          bookNameBn: targetBook.nameBn,
          chapterId: ch.id,
          chapterNumber: ch.chapterNumber,
          chapterTitleEn: ch.titleEn,
          chapterTitleBn: ch.titleBn,
        };
        setLastRead(rec);
        window.localStorage.setItem('bqm_last_bible_read', JSON.stringify(rec));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingChapter(false);
    }
  };

  useEffect(() => {
    if (selectedChapter) {
      openChapter(selectedChapter, selectedVersionCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVersionCode, compareAllVersions]);

  useEffect(() => {
    if (!pendingBibleTarget || books.length === 0) return;
    const targetBook = books.find((b) => b.id === pendingBibleTarget.bookId);
    if (!targetBook) return;
    clearPendingBibleTarget();
    (async () => {
      setSelectedBook(targetBook);
      setSelectedChapter(null);
      setSelectedStory(null);
      setQuizError(null);
      try {
        const data = await apiFetch<{
          book: BibleBook;
          chapters: BibleChapter[];
          stories: BibleStory[];
          questionCount: number;
        }>(`/api/books/${targetBook.id}`);
        setChapters(data.chapters);
        setStories(data.stories);
        setBookQCount(data.questionCount);
        const targetCh = data.chapters.find(
          (c) => c.chapterNumber === pendingBibleTarget.chapterNumber
        );
        if (targetCh) {
          await openChapter(targetCh, selectedVersionCode, targetBook);
        }
      } catch (err) {
        console.error(err);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBibleTarget, books]);

  const resumeLastRead = async () => {
    if (!lastRead) return;
    const book = books.find((b) => b.id === lastRead.bookId);
    if (!book) return;
    setSelectedBook(book);
    setSelectedStory(null);
    setQuizError(null);
    try {
      const data = await apiFetch<{
        book: BibleBook;
        chapters: BibleChapter[];
        stories: BibleStory[];
        questionCount: number;
      }>(`/api/books/${book.id}`);
      setChapters(data.chapters);
      setStories(data.stories);
      setBookQCount(data.questionCount);
      const ch = data.chapters.find((c) => c.id === lastRead.chapterId) ?? data.chapters[0];
      if (ch) {
        await openChapter(ch, selectedVersionCode, book);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakText = (text: string, preferLang?: 'en' | 'bn') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const targetLang = preferLang ?? (readerLangMode === 'en' ? 'en' : readerLangMode === 'bn' ? 'bn' : lang);
    const upperVer = selectedVersionCode.toUpperCase();
    const isLatinRegional = upperVer === 'GARO' || upperVer === 'BAWM' || upperVer === 'SANTALI';
    utter.lang = targetLang === 'en' ? 'en-US' : isLatinRegional ? 'en-IN' : 'bn-BD';
    utter.rate = 0.92;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const speakWholeChapter = () => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    if (chapterVerses.length === 0) return;
    const primaryVerses = compareAllVersions
      ? Array.from(
          new Map(chapterVerses.map((v) => [v.verseNumber, v])).values()
        )
      : chapterVerses;
    const speakBn = readerLangMode === 'bn' || (readerLangMode === 'both' && lang === 'bn');
    const joined = primaryVerses
      .map((v) =>
        speakBn ? v.textNative || v.textBn : `${v.reference}. ${v.parallelEn || v.textEn}`
      )
      .join(' ');
    speakText(joined, speakBn ? 'bn' : 'en');
  };

  const handleBookmark = async (itemType: 'verse' | 'story', id: number) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    try {
      await apiFetch('/api/bookmarks', {
        method: 'POST',
        body: JSON.stringify({
          itemType,
          verseId: itemType === 'verse' ? id : undefined,
          storyId: itemType === 'story' ? id : undefined,
        }),
      });
      setSavedNotice(t('Saved to Bookmarks', 'বুকমার্কে সংরক্ষিত হয়েছে'));
      setTimeout(() => setSavedNotice(null), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  const openShareModalForVerse = (v: BibleVerse) => {
    setShareTarget({
      reference: v.reference,
      textEn: v.parallelEn || v.textEn,
      textBn: v.textNative || v.textBn,
      versionLabel:
        lang === 'bn'
          ? v.versionNameBn || v.versionCode || selectedVersionCode
          : v.versionNameEn || v.versionCode || selectedVersionCode,
    });
  };

  const startQuiz = async (
    mode: 'book' | 'chapter' | 'story' | 'testament',
    payload: Record<string, unknown>
  ) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setStartingQuiz(true);
    setQuizError(null);
    try {
      const session = await apiFetch<ActiveQuizSession>('/api/quizzes/start', {
        method: 'POST',
        body: JSON.stringify({ mode, ...payload }),
      });
      setActiveQuiz(session);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Unable to start quiz');
    } finally {
      setStartingQuiz(false);
    }
  };

  // Group verses by verseNumber when comparing all versions side-by-side
  const verseGroups = useMemo(() => {
    const map = new Map<number, BibleVerse[]>();
    for (const v of chapterVerses) {
      const arr = map.get(v.verseNumber) ?? [];
      arr.push(v);
      map.set(v.verseNumber, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [chapterVerses]);

  const fontSizeClass =
    readerFontSize === 'sm'
      ? 'text-sm sm:text-base'
      : readerFontSize === 'lg'
        ? 'text-lg sm:text-xl'
        : readerFontSize === 'xl'
          ? 'text-xl sm:text-2xl'
          : 'text-base sm:text-lg';

  const secondaryFontSizeClass =
    readerFontSize === 'sm'
      ? 'text-xs sm:text-sm'
      : readerFontSize === 'lg'
        ? 'text-base'
        : readerFontSize === 'xl'
          ? 'text-base sm:text-lg'
          : 'text-sm';

  const themeSurface =
    readerTheme === 'parchment'
      ? 'bg-[#FBF7EE] border-[#E5DEC9] text-[#2A2118]'
      : readerTheme === 'night'
        ? 'bg-[#171321] border-[#312945] text-[#F5F2EB]'
        : 'bg-white border-[#E6E1D6] text-[#1C1329]';

  const themeMuted =
    readerTheme === 'parchment'
      ? 'text-[#6B5D4D]'
      : readerTheme === 'night'
        ? 'text-[#B8AFC8]'
        : 'text-[#5D556B]';

  const themeDivider =
    readerTheme === 'parchment'
      ? 'divide-[#E5DEC9]'
      : readerTheme === 'night'
        ? 'divide-[#312945]'
        : 'divide-[#E6E1D6]';

  const themeBorder =
    readerTheme === 'parchment'
      ? 'border-[#E5DEC9]'
      : readerTheme === 'night'
        ? 'border-[#312945]'
        : 'border-[#E6E1D6]';

  const currentChapterIndex = selectedChapter
    ? chapters.findIndex((c) => c.id === selectedChapter.id)
    : -1;
  const prevChapter = currentChapterIndex > 0 ? chapters[currentChapterIndex - 1] : null;
  const nextChapter =
    currentChapterIndex >= 0 && currentChapterIndex + 1 < chapters.length
      ? chapters[currentChapterIndex + 1]
      : null;

  // Reusable Read-Only Mode Switch Pill-Free Bar
  const renderReadOnlyToggle = () => (
    <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
      <button
        type="button"
        onClick={() => setBibleReadOnlyMode(true)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          bibleReadOnlyMode
            ? 'bg-white text-[#5B21B6] shadow-xs'
            : 'text-[#5D556B] hover:text-[#1C1329]'
        }`}
      >
        <Eye className="w-3.5 h-3.5" />
        {t('Read Only', 'শুধুমাত্র পাঠ')}
      </button>
      <button
        type="button"
        onClick={() => setBibleReadOnlyMode(false)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          !bibleReadOnlyMode
            ? 'bg-white text-[#1C1329] shadow-xs'
            : 'text-[#5D556B] hover:text-[#1C1329]'
        }`}
      >
        <BookOpen className="w-3.5 h-3.5" />
        {t('Read + Quiz', 'পাঠ ও কুইজ')}
      </button>
    </div>
  );

  const activeRegionalMeta = useMemo(
    () =>
      REGIONAL_EDITIONS.find((r) => r.code === selectedVersionCode.toUpperCase()) ?? null,
    [selectedVersionCode]
  );

  const activeStandardMeta = useMemo(
    () =>
      STANDARD_EDITIONS.find((s) => s.code === selectedVersionCode.toUpperCase()) ?? null,
    [selectedVersionCode]
  );

  // Compact Two-Option Mother-Tongue & Standard Bible Language Picker
  // Option 1: বাংলা ও English (contains Carey, WEB, KJV inside)
  // Option 2: নিজস্ব ভাষা (contains Garo, Bawm, Chakma, Marma, Santali inside)
  const renderBibleLanguageSelector = (compact = false) => {
    const lukeBook = books.find((b) => b.bookNumber === 42);
    const actsBook = books.find((b) => b.bookNumber === 44);
    const isStandardSelected = Boolean(activeStandardMeta) && !compareAllVersions;
    const isRegionalSelected = Boolean(activeRegionalMeta) && !compareAllVersions;

    return (
      <div
        ref={langPickerRef}
        className="bg-white border border-[#E6E1D6] rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-[#5B21B6]" />
            <span className="text-sm font-semibold text-[#1C1329]">
              {t('Bible Language:', 'বাইবেলের ভাষা:')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Option 1: বাংলা ও English */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenLangMenu((prev) => (prev === 'standard' ? null : 'standard'))
                }
                aria-expanded={openLangMenu === 'standard'}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  isStandardSelected
                    ? 'bg-[#1C1329] text-white border-[#1C1329]'
                    : 'bg-[#FAF9F6] text-[#1C1329] border-[#D4CEC2] hover:border-[#5B21B6]'
                }`}
              >
                <span>
                  {t('Bengali & English', 'বাংলা ও English')}
                  {activeStandardMeta
                    ? ` · ${t(activeStandardMeta.labelEn, activeStandardMeta.labelBn)}`
                    : ''}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    openLangMenu === 'standard' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openLangMenu === 'standard' && (
                <div className="absolute left-0 mt-2 w-64 bg-white border border-[#D4CEC2] rounded-xl shadow-lg p-1.5 z-30 space-y-1">
                  {STANDARD_EDITIONS.map((ed) => {
                    const active =
                      selectedVersionCode.toUpperCase() === ed.code && !compareAllVersions;
                    return (
                      <button
                        key={ed.code}
                        type="button"
                        onClick={() => {
                          setCompareAllVersions(false);
                          setSelectedVersionCode(ed.code);
                          setOpenLangMenu(null);
                        }}
                        className={`w-full text-left flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F5F3FF] text-[#5B21B6]'
                            : 'text-[#1C1329] hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <span>{t(ed.labelEn, ed.labelBn)}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#5B21B6]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Option 2: নিজস্ব ভাষা */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenLangMenu((prev) => (prev === 'regional' ? null : 'regional'))
                }
                aria-expanded={openLangMenu === 'regional'}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  isRegionalSelected
                    ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                    : 'bg-[#F5F3FF] text-[#4C1D95] border-[#DDD6FE] hover:bg-[#EDE9FE]'
                }`}
              >
                <span>
                  {t('Own Language', 'নিজস্ব ভাষা')}
                  {activeRegionalMeta
                    ? ` · ${t(activeRegionalMeta.labelEn, activeRegionalMeta.labelBn)}`
                    : ''}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    openLangMenu === 'regional' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openLangMenu === 'regional' && (
                <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-64 bg-white border border-[#DDD6FE] rounded-xl shadow-lg p-1.5 z-30 space-y-1">
                  {REGIONAL_EDITIONS.map((ed) => {
                    const active =
                      selectedVersionCode.toUpperCase() === ed.code && !compareAllVersions;
                    return (
                      <button
                        key={ed.code}
                        type="button"
                        onClick={() => {
                          setCompareAllVersions(false);
                          setSelectedVersionCode(ed.code);
                          setOpenLangMenu(null);
                        }}
                        className={`w-full text-left flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#5B21B6] text-white'
                            : 'text-[#1C1329] hover:bg-[#F5F3FF]'
                        }`}
                      >
                        <span>{t(ed.labelEn, ed.labelBn)}</span>
                        <span
                          className={`text-[11px] font-normal ${
                            active ? 'text-white/85' : 'text-[#5D556B]'
                          }`}
                        >
                          {ed.scriptTag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {!compact && activeRegionalMeta && (
          <div className="pt-2.5 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5D556B]">
              {activeRegionalMeta.code === 'SANTALI'
                ? t(
                    'Santali Bible (Roman/Latin) active — Luke (24 ch.) & Acts (28 ch.) are pre-loaded, and other chapters are also available.',
                    'সাঁওতালি বাইবেল (Roman/Latin) নির্বাচিত — লূক (২৪ অধ্যায়) ও প্রেরিত (২৮ অধ্যায়) সম্পূর্ণ প্রস্তুত রয়েছে; অন্যান্য অধ্যায়ও পড়তে পারবেন।'
                  )
                : t(
                    `${activeRegionalMeta.labelEn} Bible active — open any book and chapter to read in ${activeRegionalMeta.labelEn} alongside Bengali & English.`,
                    `${activeRegionalMeta.labelBn} নির্বাচিত — যেকোনো বই ও অধ্যায় খুলে আপনার নিজস্ব ভাষায় (পাশাপাশি বাংলা ও English রেফারেন্সসহ) পড়ুন।`
                  )}
            </p>
            {activeRegionalMeta.code === 'SANTALI' && (lukeBook || actsBook) && (
              <div className="flex flex-wrap items-center gap-2">
                {lukeBook && (
                  <button
                    type="button"
                    onClick={() => openBook(lukeBook)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {t('Open Luke (24 Ch.)', 'লূক খুলুন (২৪ অধ্যায়)')}
                  </button>
                )}
                {actsBook && (
                  <button
                    type="button"
                    onClick={() => openBook(actsBook)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#15803D] bg-[#ECFDF5] border border-[#BBF7D0] hover:bg-[#DCFCE7] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {t('Open Acts (28 Ch.)', 'প্রেরিত খুলুন (২৮ অধ্যায়)')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Reusable Reader Options Toolbar (Language Display, Font Size, Paper Theme, Compare)
  const renderReaderOptionsBar = (showCompareAndVerseNumbers = true) => (
    <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
      {/* Display Language */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#5D556B]">
          {t('Scripture Language:', 'পাঠের ভাষা:')}
        </span>
        <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg">
          {([
            {
              id: 'both',
              en: activeRegionalMeta ? `${activeRegionalMeta.labelEn} + Bn/En` : 'Both',
              bn: activeRegionalMeta ? `${activeRegionalMeta.labelEn} + বাংলা` : 'উভয়',
            },
            {
              id: 'bn',
              en: activeRegionalMeta ? `${activeRegionalMeta.labelEn} Only` : 'Bengali',
              bn: activeRegionalMeta ? `শুধু ${activeRegionalMeta.labelEn}` : 'বাংলা',
            },
            { id: 'en', en: 'English', bn: 'English' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setReaderLangMode(opt.id)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                readerLangMode === opt.id
                  ? 'bg-white text-[#5B21B6] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              {t(opt.en, opt.bn)}
            </button>
          ))}
        </div>
      </div>

      {/* Font Size */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D556B]">
          <Type className="w-3.5 h-3.5" />
          {t('Text Size:', 'অক্ষর:')}
        </span>
        <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg">
          {([
            { id: 'sm', label: 'S' },
            { id: 'md', label: 'M' },
            { id: 'lg', label: 'L' },
            { id: 'xl', label: 'XL' },
          ] as const).map((sz) => (
            <button
              key={sz.id}
              type="button"
              onClick={() => setReaderFontSize(sz.id)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                readerFontSize === sz.id
                  ? 'bg-white text-[#1C1329] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              {sz.label}
            </button>
          ))}
        </div>
      </div>

      {/* Paper Theme */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#5D556B]">
          {t('Theme:', 'পটভূমি:')}
        </span>
        <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg">
          {([
            { id: 'paper', en: 'White', bn: 'সাদা' },
            { id: 'parchment', en: 'Parchment', bn: 'হালকা ক্রিম' },
            { id: 'night', en: 'Night', bn: 'রাত' },
          ] as const).map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => setReaderTheme(th.id)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                readerTheme === th.id
                  ? 'bg-white text-[#1C1329] shadow-xs'
                  : 'text-[#5D556B] hover:text-[#1C1329]'
              }`}
            >
              {t(th.en, th.bn)}
            </button>
          ))}
        </div>
      </div>

      {/* Compare Versions & Verse Numbers */}
      {showCompareAndVerseNumbers && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompareAllVersions((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              compareAllVersions
                ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                : 'bg-[#FAF9F6] text-[#1C1329] border-[#D4CEC2] hover:border-[#5B21B6]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            {t('Compare Translations', 'অনুবাদ তুলনা')}
          </button>
          <button
            type="button"
            onClick={() => setShowVerseNumbers((v) => !v)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              showVerseNumbers
                ? 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]'
                : 'bg-[#FAF9F6] text-[#5D556B] border-[#D4CEC2]'
            }`}
          >
            {t('Verse #', 'পদ নম্বর')}
          </button>
        </div>
      )}
    </div>
  );

  // Story Reader View
  if (selectedStory && selectedBook) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setSelectedStory(null);
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5B21B6] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t(`Back to ${selectedBook.nameEn}`, `${selectedBook.nameBn}-এ ফিরে যান`)}
          </button>
          {renderReadOnlyToggle()}
        </div>

        {renderReaderOptionsBar(false)}

        <article className={`border rounded-2xl p-6 sm:p-10 space-y-6 ${themeSurface}`}>
          <div className={`flex flex-wrap items-center justify-between gap-4 border-b pb-5 ${themeBorder}`}>
            <div>
              <p className={`text-xs font-medium ${themeMuted}`}>
                {t(selectedBook.nameEn, selectedBook.nameBn)} · {selectedStory.verseRange}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
                {t(selectedStory.titleEn, selectedStory.titleBn)}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  isSpeaking
                    ? stopSpeech()
                    : speakText(
                        readerLangMode === 'bn'
                          ? selectedStory.contentBn
                          : readerLangMode === 'en'
                            ? selectedStory.contentEn
                            : lang === 'bn'
                              ? selectedStory.contentBn
                              : selectedStory.contentEn
                      )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CEC2] bg-white text-[#1C1329] rounded-lg hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 text-red-600" />
                    {t('Stop Audio', 'থামান')}
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#5B21B6]" />
                    {t('Listen', 'শুনুন')}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleBookmark('story', selectedStory.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CEC2] bg-white text-[#1C1329] rounded-lg hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
              >
                <Bookmark className="w-4 h-4 text-[#5B21B6]" />
                {t('Bookmark', 'বুকমার্ক')}
              </button>
              {!bibleReadOnlyMode && (
                <button
                  type="button"
                  disabled={startingQuiz}
                  onClick={() => startQuiz('story', { storyId: selectedStory.id })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  {t('Start Story Quiz', 'গল্পের কুইজ দিন')}
                </button>
              )}
            </div>
          </div>

          {savedNotice && (
            <div className="p-3 rounded-lg bg-[#ECFDF5] text-[#15803D] text-xs font-medium flex items-center gap-2">
              <Check className="w-4 h-4" />
              {savedNotice}
            </div>
          )}
          {quizError && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              {quizError}
            </div>
          )}

          {(readerLangMode === 'both' || (readerLangMode === 'bn' && lang === 'bn') || (readerLangMode === 'en' && lang === 'en')) && (
            <p className={`${fontSizeClass} leading-relaxed`}>
              {readerLangMode === 'bn'
                ? selectedStory.contentBn
                : readerLangMode === 'en'
                  ? selectedStory.contentEn
                  : lang === 'bn'
                    ? selectedStory.contentBn
                    : selectedStory.contentEn}
            </p>
          )}

          {readerLangMode === 'bn' && lang !== 'bn' && (
            <p className={`${fontSizeClass} leading-relaxed`}>{selectedStory.contentBn}</p>
          )}
          {readerLangMode === 'en' && lang !== 'en' && (
            <p className={`${fontSizeClass} leading-relaxed`}>{selectedStory.contentEn}</p>
          )}

          {readerLangMode === 'both' && (
            <div className={`pt-4 border-t ${themeBorder} flex flex-col gap-2`}>
              <span className={`text-xs font-medium ${themeMuted}`}>
                {lang === 'bn' ? 'English Reference Summary' : 'বাংলা সারাংশ'}
              </span>
              <p className={`${secondaryFontSizeClass} ${themeMuted} leading-relaxed`}>
                {lang === 'bn' ? selectedStory.contentEn : selectedStory.contentBn}
              </p>
            </div>
          )}
        </article>
      </div>
    );
  }

  // Chapter Detail View
  if (selectedChapter && selectedBook) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setSelectedChapter(null);
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5B21B6] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t(`Back to ${selectedBook.nameEn}`, `${selectedBook.nameBn}-এ ফিরে যান`)}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {renderReadOnlyToggle()}
          </div>
        </div>

        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#5D556B]">
              {t(selectedBook.nameEn, selectedBook.nameBn)} · {t('Chapter', 'অধ্যায়')}{' '}
              <span className="tabular-nums">{selectedChapter.chapterNumber}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1329] mt-1">
              {t(selectedChapter.titleEn, selectedChapter.titleBn)}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {chapterVerses.length > 0 && (
              <button
                type="button"
                onClick={speakWholeChapter}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border border-[#D4CEC2] text-[#1C1329] bg-[#FAF9F6] hover:bg-[#EFECE6] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-4 h-4 text-red-600" />
                    {t('Stop Audio', 'অডিও থামান')}
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#5B21B6]" />
                    {t('Listen to Chapter', 'অধ্যায় শুনুন')}
                  </>
                )}
              </button>
            )}
            {!bibleReadOnlyMode && (
              <button
                type="button"
                disabled={startingQuiz}
                onClick={() => startQuiz('chapter', { chapterId: selectedChapter.id })}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4" />
                {t('Start Chapter Quiz', 'অধ্যায়ের কুইজ দিন')}
              </button>
            )}
          </div>
        </div>

        {/* Mother-Tongue & Standard Language Selector */}
        {renderBibleLanguageSelector(true)}

        {/* Rich Reading Options Bar */}
        {renderReaderOptionsBar(true)}

        {regionalStatus && regionalStatus.isRegional && !regionalStatus.available && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm leading-relaxed">
            {t(
              regionalStatus.messageEn || 'Showing Bengali and English Scripture reference below.',
              regionalStatus.messageBn || 'নিচে বাংলা ও English পাঠ প্রদর্শিত হচ্ছে।'
            )}
          </div>
        )}

        {savedNotice && (
          <div className="p-3 rounded-lg bg-[#ECFDF5] text-[#15803D] text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4" />
            {savedNotice}
          </div>
        )}
        {quizError && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            {quizError}
          </div>
        )}

        {chapterStories.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#1C1329]">
              {t('Stories in this Chapter', 'এই অধ্যায়ের গল্পসমূহ')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {chapterStories.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStory(st)}
                  className="text-left bg-white border border-[#E6E1D6] hover:border-[#5B21B6] rounded-xl p-5 cursor-pointer"
                >
                  <p className="text-xs text-[#B45309] font-medium">{st.verseRange}</p>
                  <h3 className="font-semibold text-[#1C1329] mt-1">
                    {t(st.titleEn, st.titleBn)}
                  </h3>
                  <p className="text-sm text-[#5D556B] mt-1.5 line-clamp-2">
                    {t(st.summaryEn, st.summaryBn)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Scripture Passage Container */}
        <div className={`border rounded-2xl divide-y ${themeSurface} ${themeDivider}`}>
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">
                {compareAllVersions
                  ? t('Parallel Translation Comparison', 'সমান্তরাল অনুবাদ তুলনা')
                  : activeRegionalMeta && regionalStatus?.available
                    ? t(
                        `Scripture Reading (${activeRegionalMeta.labelEn})`,
                        `পবিত্র শাস্ত্র পাঠ (${activeRegionalMeta.labelBn})`
                      )
                    : readerLangMode === 'bn'
                      ? t('Scripture Reading (Bengali)', 'পবিত্র শাস্ত্র পাঠ (বাংলা)')
                      : readerLangMode === 'en'
                        ? t('Scripture Reading (English)', 'পবিত্র শাস্ত্র পাঠ (English)')
                        : t('Scripture Reading (Bilingual)', 'পবিত্র শাস্ত্র পাঠ (বাংলা ও English)')}
              </h2>
              <span className={`text-xs tabular-nums ${themeMuted}`}>
                {verseGroups.length} {t('verses', 'টি পদ')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {chapters.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <label className={`text-xs font-medium ${themeMuted}`}>
                    {t('Chapter:', 'অধ্যায়:')}
                  </label>
                  <select
                    aria-label={t('Jump to Chapter', 'অধ্যায় পরিবর্তন')}
                    value={selectedChapter.id}
                    onChange={(e) => {
                      const target = chapters.find((c) => c.id === Number(e.target.value));
                      if (target) openChapter(target);
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#FAF9F6] text-[#1C1329] border border-[#D4CEC2] rounded-lg focus:outline-none focus:border-[#5B21B6]"
                  >
                    {chapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {t(`Ch. ${c.chapterNumber}`, `অধ্যায় ${c.chapterNumber}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {verseGroups.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <label className={`text-xs font-medium ${themeMuted}`}>
                    {t('Verse:', 'পদ:')}
                  </label>
                  <select
                    aria-label={t('Jump to Verse', 'পদে যান')}
                    defaultValue=""
                    onChange={(e) => {
                      const vNum = e.target.value;
                      if (!vNum) return;
                      const el = document.getElementById(`verse-${vNum}`);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#FAF9F6] text-[#1C1329] border border-[#D4CEC2] rounded-lg focus:outline-none focus:border-[#5B21B6]"
                  >
                    <option value="">
                      {t('Go to v...', 'পদ বাছুন...')}
                    </option>
                    {verseGroups.map(([vn]) => (
                      <option key={vn} value={vn}>
                        {t(`v. ${vn}`, `পদ ${vn}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

            </div>
          </div>

          {loadingChapter ? (
            <div className="p-6 space-y-4">
              {activeRegionalMeta && (
                <p className={`text-xs font-medium ${themeMuted}`}>
                  {t(
                    `Preparing ${activeRegionalMeta.labelEn} Scripture chapter...`,
                    `${activeRegionalMeta.labelBn} ভাষায় অধ্যায়টি প্রস্তুত করা হচ্ছে...`
                  )}
                </p>
              )}
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-16 rounded-xl bg-[#EFECE6]/70 animate-pulse" />
              ))}
            </div>
          ) : verseGroups.length === 0 ? (
            <div className={`p-6 text-sm ${themeMuted}`}>
              {t(
                'Read the linked story above or switch to another chapter below.',
                'উপরের গল্পটি পড়ুন অথবা নিচের বাটন থেকে অন্য অধ্যায়ে যান।'
              )}
            </div>
          ) : compareAllVersions ? (
            verseGroups.map(([verseNum, versionsForVerse]) => {
              const primary = versionsForVerse[0];
              return (
                <div key={verseNum} id={`verse-${verseNum}`} className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono-tabular text-xs font-semibold text-[#5B21B6]">
                      {primary.reference}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          speakText(lang === 'bn' ? primary.textBn : `${primary.reference}. ${primary.textEn}`)
                        }
                        className={`inline-flex items-center gap-1 text-xs ${themeMuted} hover:text-[#5B21B6] cursor-pointer`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        {t('Listen', 'শুনুন')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openShareModalForVerse(primary)}
                        className={`inline-flex items-center gap-1 text-xs ${themeMuted} hover:text-[#5B21B6] cursor-pointer`}
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        {t('Share', 'শেয়ার')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBookmark('verse', primary.id)}
                        className={`inline-flex items-center gap-1 text-xs ${themeMuted} hover:text-[#5B21B6] cursor-pointer`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        {t('Save', 'সংরক্ষণ')}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {versionsForVerse.map((v) => (
                      <div
                        key={v.id}
                        className={`p-4 rounded-xl border ${themeBorder} space-y-1.5`}
                      >
                        <p className="text-[11px] font-semibold text-[#B45309]">
                          {lang === 'bn' ? v.versionNameBn : v.versionNameEn}
                        </p>
                        {readerLangMode !== 'en' && (
                          <p className="text-sm leading-relaxed">{v.textBn}</p>
                        )}
                        {readerLangMode !== 'bn' && (
                          <p className={`text-xs leading-relaxed ${themeMuted}`}>{v.textEn}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          ) : (
            chapterVerses.map((v) => (
              <div key={v.id} id={`verse-${v.verseNumber}`} className="p-6 space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono-tabular text-xs font-semibold text-[#5B21B6]">
                    {showVerseNumbers ? v.reference : `${selectedBook.nameEn} ${selectedChapter.chapterNumber}`}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        speakText(
                          readerLangMode === 'bn'
                            ? v.textNative || v.textBn
                            : readerLangMode === 'en'
                              ? `${v.reference}. ${v.parallelEn || v.textEn}`
                              : lang === 'bn'
                                ? v.textNative || v.textBn
                                : `${v.reference}. ${v.parallelEn || v.textEn}`
                        )
                      }
                      className={`inline-flex items-center gap-1 text-xs ${themeMuted} hover:text-[#5B21B6] cursor-pointer`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {t('Listen', 'শুনুন')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openShareModalForVerse(v)}
                      className={`inline-flex items-center gap-1 text-xs ${themeMuted} hover:text-[#5B21B6] cursor-pointer`}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      {t('Share', 'শেয়ার')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookmark('verse', v.id)}
                      className={`inline-flex items-center gap-1 text-xs ${themeMuted} hover:text-[#5B21B6] cursor-pointer`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {t('Save', 'সংরক্ষণ')}
                    </button>
                  </div>
                </div>

                {v.isRegionalVersion && v.textNative ? (
                  readerLangMode === 'en' ? (
                    <p className={`${fontSizeClass} leading-relaxed`}>
                      {showVerseNumbers && (
                        <span className="font-mono-tabular text-xs font-bold text-[#5B21B6] mr-2">
                          {v.verseNumber}
                        </span>
                      )}
                      {v.parallelEn || v.textEn}
                    </p>
                  ) : readerLangMode === 'bn' ? (
                    <p className={`${fontSizeClass} leading-relaxed`}>
                      {showVerseNumbers && (
                        <span className="font-mono-tabular text-xs font-bold text-[#5B21B6] mr-2">
                          {v.verseNumber}
                        </span>
                      )}
                      {v.textNative}
                    </p>
                  ) : (
                    <>
                      <p className={`${fontSizeClass} leading-relaxed font-medium`}>
                        {showVerseNumbers && (
                          <span className="font-mono-tabular text-xs font-bold text-[#5B21B6] mr-2">
                            {v.verseNumber}
                          </span>
                        )}
                        {v.textNative}
                      </p>
                      <p className={`${secondaryFontSizeClass} ${themeMuted} leading-relaxed`}>
                        {lang === 'bn'
                          ? v.parallelBn || v.textBn
                          : v.parallelEn || v.textEn}
                      </p>
                    </>
                  )
                ) : readerLangMode === 'bn' ? (
                  <p className={`${fontSizeClass} leading-relaxed`}>
                    {showVerseNumbers && (
                      <span className="font-mono-tabular text-xs font-bold text-[#5B21B6] mr-2">
                        {v.verseNumber}
                      </span>
                    )}
                    {v.textBn}
                  </p>
                ) : readerLangMode === 'en' ? (
                  <p className={`${fontSizeClass} leading-relaxed`}>
                    {showVerseNumbers && (
                      <span className="font-mono-tabular text-xs font-bold text-[#5B21B6] mr-2">
                        {v.verseNumber}
                      </span>
                    )}
                    {v.textEn}
                  </p>
                ) : (
                  <>
                    <p className={`${fontSizeClass} leading-relaxed`}>
                      {showVerseNumbers && (
                        <span className="font-mono-tabular text-xs font-bold text-[#5B21B6] mr-2">
                          {v.verseNumber}
                        </span>
                      )}
                      {lang === 'bn' ? v.textBn : v.textEn}
                    </p>
                    <p className={`${secondaryFontSizeClass} ${themeMuted} leading-relaxed`}>
                      {lang === 'bn' ? v.textEn : v.textBn}
                    </p>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        {/* Previous / Next Chapter Navigation */}
        {(prevChapter || nextChapter) && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            {prevChapter ? (
              <button
                type="button"
                onClick={() => openChapter(prevChapter)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-white border border-[#D4CEC2] text-[#1C1329] hover:border-[#5B21B6] rounded-xl cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>
                  {t(`Previous: Ch. ${prevChapter.chapterNumber}`, `পূর্ববর্তী: অধ্যায় ${prevChapter.chapterNumber}`)}
                </span>
              </button>
            ) : (
              <div />
            )}

            {nextChapter && (
              <button
                type="button"
                onClick={() => openChapter(nextChapter)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#5B21B6] text-white hover:bg-[#4C1D95] rounded-xl cursor-pointer"
              >
                <span>
                  {t(`Next: Ch. ${nextChapter.chapterNumber}`, `পরবর্তী: অধ্যায় ${nextChapter.chapterNumber}`)}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <VerseShareModal verse={shareTarget} onClose={() => setShareTarget(null)} />
      </div>
    );
  }

  // Book Detail View
  if (selectedBook) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedBook(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5B21B6] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('Back to All 66 Books', 'সকল ৬৬টি বইয়ে ফিরে যান')}
          </button>
          {renderReadOnlyToggle()}
        </div>

        {renderBibleLanguageSelector(true)}

        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-[#5D556B]">
              {selectedBook.testamentCode === 'OT'
                ? t('Old Testament', 'পুরাতন নিয়ম')
                : t('New Testament', 'নতুন নিয়ম')}{' '}
              · {t('Book', 'বই')} #{selectedBook.bookNumber} · {selectedBook.chapterCount}{' '}
              {t('Chapters', 'অধ্যায়')}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1C1329]">
              {t(selectedBook.nameEn, selectedBook.nameBn)}
            </h1>
            <p className="text-sm text-[#5D556B] leading-relaxed">
              {t(selectedBook.summaryEn, selectedBook.summaryBn)}
            </p>
          </div>
          {!bibleReadOnlyMode && (
            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              <button
                type="button"
                disabled={startingQuiz || bookQCount === 0}
                onClick={() => startQuiz('book', { bookId: selectedBook.id })}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] disabled:opacity-50 rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                {t('Complete Book Quiz', 'সম্পূর্ণ বইয়ের কুইজ')}
              </button>
              <span className="text-xs text-[#5D556B] tabular-nums">
                {bookQCount > 0
                  ? t(`${bookQCount} verified questions`, `${bookQCount}টি যাচাইকৃত প্রশ্ন`)
                  : t('Study summaries available', 'বইয়ের সারসংক্ষেপ উপলব্ধ')}
              </span>
            </div>
          )}
        </div>

        {quizError && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            {quizError}
          </div>
        )}

        {/* Chapters List (Serial 1..N with quick-jump number grid) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#1C1329]">
              {t(
                `All Chapters · Serial 1–${chapters.length || selectedBook.chapterCount}`,
                `সকল অধ্যায় · ক্রমিক ১–${chapters.length || selectedBook.chapterCount}`
              )}
            </h2>
            <span className="text-xs text-[#5D556B]">
              {t('Select any chapter to read every verse serial by serial', 'ধারাবাহিকভাবে সকল পদ পড়তে যেকোনো অধ্যায় বাছুন')}
            </span>
          </div>

          {loadingBook ? (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-[#EFECE6] animate-pulse" />
              ))}
            </div>
          ) : chapters.length === 0 ? (
            <div className="bg-white border border-[#E6E1D6] rounded-xl p-6 text-sm text-[#5D556B]">
              {t('Loading chapters...', 'অধ্যায়সমূহ লোড হচ্ছে...')}
            </div>
          ) : (
            <>
              {/* Quick Serial Chapter Number Buttons */}
              <div className="bg-white border border-[#E6E1D6] rounded-2xl p-4">
                <p className="text-xs font-medium text-[#5D556B] mb-3">
                  {t('Quick Jump by Chapter Number:', 'সরাসরি অধ্যায় নম্বর বেছে নিন:')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => openChapter(ch)}
                      className="min-w-10 px-2.5 py-1.5 text-xs font-mono-tabular font-semibold bg-[#FAF9F6] hover:bg-[#5B21B6] text-[#1C1329] hover:text-white border border-[#E6E1D6] hover:border-[#5B21B6] rounded-lg transition-colors cursor-pointer"
                    >
                      {ch.chapterNumber}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => openChapter(ch)}
                    className="text-left bg-white border border-[#E6E1D6] hover:border-[#5B21B6] rounded-xl p-5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-semibold text-[#5B21B6]">
                        {t('Chapter', 'অধ্যায়')} {ch.chapterNumber}
                      </span>
                      <span className="tabular-nums text-[#5D556B]">
                        {ch.verseCount} {t('verses', 'পদ')}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#1C1329] mt-1">
                      {t(ch.titleEn, ch.titleBn)}
                    </h3>
                    <p className="text-xs text-[#5D556B] mt-1.5 line-clamp-2">
                      {t(ch.summaryEn, ch.summaryBn)}
                    </p>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Stories in Book */}
        {stories.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#1C1329]">
              {t('Bible Stories in this Book', 'এই বইয়ের গল্পসমূহ')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {stories.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStory(st)}
                  className="text-left bg-white border border-[#E6E1D6] hover:border-[#5B21B6] rounded-xl p-5 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-medium text-[#B45309]">{st.verseRange}</p>
                  <h3 className="text-base font-semibold text-[#1C1329] mt-1">
                    {t(st.titleEn, st.titleBn)}
                  </h3>
                  <p className="text-sm text-[#5D556B] mt-1.5">
                    {t(st.summaryEn, st.summaryBn)}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // All 66 Books Directory
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5B21B6]">
            {bibleReadOnlyMode
              ? t('Read-Only Scripture Sanctuary · Quiz Prompts Hidden', 'শুদ্ধ বাইবেল পাঠ মোড · কোনো কুইজ বিভ্রান্তি ছাড়াই পড়ুন')
              : t('Bible Structure · 66 Canonical Books', 'বাইবেল কাঠামো · ৬৬টি বই')}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1329] mt-1">
            {bibleReadOnlyMode
              ? t('Holy Bible Reader', 'পবিত্র বাইবেল পাঠ')
              : t('Bible Explorer', 'বাইবেল এক্সপ্লোরার')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {renderReadOnlyToggle()}

          <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg">
            {(['ALL', 'OT', 'NT'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setTestamentFilter(code)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  testamentFilter === code
                    ? 'bg-white text-[#1C1329] shadow-xs'
                    : 'text-[#5D556B] hover:text-[#1C1329]'
                }`}
              >
                {code === 'ALL'
                  ? t('All 66 Books', 'সকল ৬৬টি বই')
                  : code === 'OT'
                    ? t('Old Testament (39)', 'পুরাতন নিয়ম (৩৯)')
                    : t('New Testament (27)', 'নতুন নিয়ম (২৭)')}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#5D556B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder={t('Filter book name...', 'বইয়ের নাম খুঁজুন...')}
              className="pl-9 pr-3 py-2 text-sm bg-white border border-[#D4CEC2] rounded-lg focus:outline-none focus:border-[#5B21B6]"
            />
          </div>
        </div>
      </div>

      {/* Mother-Tongue & Standard Bible Language Selector */}
      {renderBibleLanguageSelector(false)}

      {/* Continue Reading & Quick Book Filter Bar */}
      <div className="bg-white border border-[#E6E1D6] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setOnlyReadableBooks((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              onlyReadableBooks
                ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                : 'bg-[#FAF9F6] text-[#1C1329] border-[#D4CEC2] hover:border-[#5B21B6]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            {t(
              `Books with Illustrated Stories (${storyBooksCount})`,
              `বাইবেল গল্পসহ বই (${storyBooksCount})`
            )}
          </button>
          <span className="text-xs text-[#5D556B]">
            {t(
              'All 66 books · 1,189 chapters · every verse in serial order across Bengali, English, Garo, Bawm, Chakma, Marma & Santali.',
              '৬৬টি বই · ১,১৮৯টি অধ্যায় · বাংলা, English, গারো, বম, চাকমা, মারমা ও সাঁওতালি ভাষায় ধারাবাহিকভাবে পাঠ করুন।'
            )}
          </span>
        </div>

        {lastRead && (
          <button
            type="button"
            onClick={resumeLastRead}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {t(
                `Resume: ${lastRead.bookNameEn} Ch. ${lastRead.chapterNumber}`,
                `আগের পাঠ: ${lastRead.bookNameBn} অধ্যায় ${lastRead.chapterNumber}`
              )}
            </span>
          </button>
        )}
      </div>

      {/* Testament-Wide Quick Quizzes (hidden in Read-Only Bible Mode) */}
      {!bibleReadOnlyMode && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#5D556B]">{t('39 Books', '৩৯টি বই')}</p>
              <h2 className="text-base font-semibold text-[#1C1329]">
                {t('Complete Old Testament Quiz', 'সম্পূর্ণ পুরাতন নিয়ম কুইজ')}
              </h2>
            </div>
            <button
              type="button"
              disabled={startingQuiz}
              onClick={() => startQuiz('testament', { testamentCode: 'OT' })}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Start OT Quiz', 'OT কুইজ')}
            </button>
          </div>

          <div className="bg-white border border-[#E6E1D6] rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#5D556B]">{t('27 Books', '২৭টি বই')}</p>
              <h2 className="text-base font-semibold text-[#1C1329]">
                {t('Complete New Testament Quiz', 'সম্পূর্ণ নতুন নিয়ম কুইজ')}
              </h2>
            </div>
            <button
              type="button"
              disabled={startingQuiz}
              onClick={() => startQuiz('testament', { testamentCode: 'NT' })}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('Start NT Quiz', 'NT কুইজ')}
            </button>
          </div>
        </div>
      )}

      {loadingBooks ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-xl bg-[#EFECE6] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => openBook(book)}
              className="text-left bg-white border border-[#E6E1D6] hover:border-[#5B21B6] rounded-xl p-5 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between text-xs text-[#5D556B]">
                <span className="font-mono-tabular font-semibold text-[#5B21B6]">
                  #{book.bookNumber} ·{' '}
                  {book.testamentCode === 'OT' ? t('OT', 'পুরাতন') : t('NT', 'নতুন')}
                </span>
                <span className="tabular-nums">
                  {book.chapterCount} {t('Ch.', 'অধ্যায়')}
                  {selectedVersionCode.toUpperCase() === 'SANTALI' && book.hasBundledSantali ? (
                    <span className="text-[#15803D] font-semibold">
                      {' '}· {t('Santali Ready', 'সাঁওতালি প্রস্তুত')}
                    </span>
                  ) : (
                    (book.seededChapterCount ?? 0) > 0 && (
                      <span className="text-[#15803D] font-medium">
                        {' '}· {(book.seededChapterCount ?? 0) >= book.chapterCount
                          ? t('All Ready', 'সব প্রস্তুত')
                          : `${book.seededChapterCount} ${t('Ready', 'প্রস্তুত')}`}
                      </span>
                    )
                  )}
                </span>
              </div>
              <h2 className="text-base font-semibold text-[#1C1329] mt-1.5 group-hover:text-[#5B21B6] transition-colors">
                {lang === 'bn' ? `${book.nameBn} (${book.nameEn})` : `${book.nameEn} · ${book.nameBn}`}
              </h2>
              <p className="text-xs text-[#5D556B] mt-1.5 line-clamp-2 leading-relaxed">
                {t(book.summaryEn, book.summaryBn)}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
