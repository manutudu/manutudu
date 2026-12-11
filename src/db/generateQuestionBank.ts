import { ALL_66_BOOKS, type SeedBook } from './seedBooks.ts';
import { loadCompleteBibleIndex } from './completeBibleData.ts';
import { SEED_QUESTIONS } from './seedQuestions.ts';

export interface GeneratedQuestionRow {
  testament: 'OT' | 'NT';
  bookNumber: number;
  chapterNumber: number | null;
  difficulty: 'beginner' | 'medium' | 'advanced';
  quizType: 'standard';
  questionEn: string;
  questionBn: string;
  optionAEn: string;
  optionABn: string;
  optionBEn: string;
  optionBBn: string;
  optionCEn: string;
  optionCBn: string;
  optionDEn: string;
  optionDBn: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanationEn: string;
  explanationBn: string;
  bibleReference: string;
}

interface VocabWord {
  en: string;
  labelEn: string;
  labelBn: string;
  bnWords: string[];
  cat: 'place' | 'nation' | 'person' | 'virtue' | 'sacred' | 'role' | 'nature' | 'object';
}

const VOCAB: VocabWord[] = [
  // Places
  { en: 'Jerusalem', labelEn: 'Jerusalem', labelBn: 'যিরূশালেম', bnWords: ['যিরূশালেম'], cat: 'place' },
  { en: 'Egypt', labelEn: 'Egypt', labelBn: 'মিসর', bnWords: ['মিসর'], cat: 'place' },
  { en: 'Babylon', labelEn: 'Babylon', labelBn: 'বাবিল', bnWords: ['বাবিল'], cat: 'place' },
  { en: 'Galilee', labelEn: 'Galilee', labelBn: 'গালীল', bnWords: ['গালীল'], cat: 'place' },
  { en: 'Judah', labelEn: 'Judah', labelBn: 'যিহূদা', bnWords: ['যিহূদা'], cat: 'place' },
  { en: 'Jordan', labelEn: 'Jordan', labelBn: 'যর্দন', bnWords: ['যর্দন'], cat: 'place' },
  { en: 'Bethlehem', labelEn: 'Bethlehem', labelBn: 'বৈৎলেহম', bnWords: ['বৈৎলেহম'], cat: 'place' },
  { en: 'Nazareth', labelEn: 'Nazareth', labelBn: 'নাসরৎ', bnWords: ['নাসরৎ'], cat: 'place' },
  { en: 'Zion', labelEn: 'Zion', labelBn: 'সিয়োন', bnWords: ['সিয়োন'], cat: 'place' },
  { en: 'Samaria', labelEn: 'Samaria', labelBn: 'শমরিয়া', bnWords: ['শমরিয়া'], cat: 'place' },
  // Nations & Peoples
  { en: 'Israel', labelEn: 'Israel', labelBn: 'ইস্রায়েল', bnWords: ['ইস্রায়েল'], cat: 'nation' },
  { en: 'Gentiles', labelEn: 'Gentiles', labelBn: 'পরজাতীয়', bnWords: ['পরজাতীয়', 'অযিহূদী'], cat: 'nation' },
  { en: 'Philistines', labelEn: 'Philistines', labelBn: 'পলেষ্টীয়', bnWords: ['পলেষ্টীয়'], cat: 'nation' },
  { en: 'Egyptians', labelEn: 'Egyptians', labelBn: 'মিসরীয়', bnWords: ['মিসরীয়'], cat: 'nation' },
  // Persons
  { en: 'David', labelEn: 'David', labelBn: 'দায়ূদ', bnWords: ['দায়ূদ'], cat: 'person' },
  { en: 'Moses', labelEn: 'Moses', labelBn: 'মোশি', bnWords: ['মোশি'], cat: 'person' },
  { en: 'Abraham', labelEn: 'Abraham', labelBn: 'অব্রাহাম', bnWords: ['অব্রাহাম'], cat: 'person' },
  { en: 'Solomon', labelEn: 'Solomon', labelBn: 'শলোমন', bnWords: ['শলোমন'], cat: 'person' },
  { en: 'Jacob', labelEn: 'Jacob', labelBn: 'যাকোব', bnWords: ['যাকোব'], cat: 'person' },
  { en: 'Joseph', labelEn: 'Joseph', labelBn: 'যোষেফ', bnWords: ['যোষেফ'], cat: 'person' },
  { en: 'Samuel', labelEn: 'Samuel', labelBn: 'শমূয়েল', bnWords: ['শমূয়েল'], cat: 'person' },
  { en: 'Elijah', labelEn: 'Elijah', labelBn: 'এলিয়', bnWords: ['এলিয়'], cat: 'person' },
  { en: 'Paul', labelEn: 'Paul', labelBn: 'পৌল', bnWords: ['পৌল'], cat: 'person' },
  { en: 'Peter', labelEn: 'Peter', labelBn: 'পিতর', bnWords: ['পিতর'], cat: 'person' },
  { en: 'John', labelEn: 'John', labelBn: 'যোহন', bnWords: ['যোহন'], cat: 'person' },
  { en: 'Mary', labelEn: 'Mary', labelBn: 'মরিয়ম', bnWords: ['মরিয়ম'], cat: 'person' },
  { en: 'Joshua', labelEn: 'Joshua', labelBn: 'যিহোশূয়', bnWords: ['যিহোশূয়'], cat: 'person' },
  { en: 'Aaron', labelEn: 'Aaron', labelBn: 'হারোণ', bnWords: ['হারোণ'], cat: 'person' },
  // Virtues
  { en: 'faith', labelEn: 'Faith', labelBn: 'বিশ্বাস', bnWords: ['বিশ্বাস'], cat: 'virtue' },
  { en: 'love', labelEn: 'Love', labelBn: 'ভালবাসা / প্রেম', bnWords: ['ভালবাসা', 'প্রেম'], cat: 'virtue' },
  { en: 'peace', labelEn: 'Peace', labelBn: 'শান্তি', bnWords: ['শান্তি'], cat: 'virtue' },
  { en: 'grace', labelEn: 'Grace', labelBn: 'অনুগ্রহ', bnWords: ['অনুগ্রহ'], cat: 'virtue' },
  { en: 'wisdom', labelEn: 'Wisdom', labelBn: 'প্রজ্ঞা / জ্ঞান', bnWords: ['প্রজ্ঞা', 'জ্ঞান'], cat: 'virtue' },
  { en: 'mercy', labelEn: 'Mercy', labelBn: 'দয়া / করুণা', bnWords: ['দয়া', 'করুণা'], cat: 'virtue' },
  { en: 'hope', labelEn: 'Hope', labelBn: 'আশা / প্রত্যাশা', bnWords: ['আশা', 'প্রত্যাশা'], cat: 'virtue' },
  { en: 'truth', labelEn: 'Truth', labelBn: 'সত্য', bnWords: ['সত্য'], cat: 'virtue' },
  { en: 'joy', labelEn: 'Joy', labelBn: 'আনন্দ', bnWords: ['আনন্দ'], cat: 'virtue' },
  { en: 'righteousness', labelEn: 'Righteousness', labelBn: 'ধার্মিকতা', bnWords: ['ধার্মিকতা', 'ধার্ম্মিকতা'], cat: 'virtue' },
  { en: 'salvation', labelEn: 'Salvation', labelBn: 'পরিত্রাণ', bnWords: ['পরিত্রাণ', 'উদ্ধার'], cat: 'virtue' },
  { en: 'heart', labelEn: 'Heart', labelBn: 'হৃদয়', bnWords: ['হৃদয়', 'অন্তর'], cat: 'virtue' },
  { en: 'glory', labelEn: 'Glory', labelBn: 'মহিমা / গৌরব', bnWords: ['মহিমা', 'গৌরব'], cat: 'virtue' },
  // Sacred Terms
  { en: 'covenant', labelEn: 'Covenant', labelBn: 'নিয়ম', bnWords: ['নিয়ম'], cat: 'sacred' },
  { en: 'temple', labelEn: 'Temple', labelBn: 'মন্দির', bnWords: ['মন্দির'], cat: 'sacred' },
  { en: 'altar', labelEn: 'Altar', labelBn: 'বেদি', bnWords: ['বেদি', 'যজ্ঞবেদি'], cat: 'sacred' },
  { en: 'sacrifice', labelEn: 'Sacrifice', labelBn: 'বলি', bnWords: ['বলি', 'উৎসর্গ'], cat: 'sacred' },
  { en: 'kingdom', labelEn: 'Kingdom', labelBn: 'রাজ্য', bnWords: ['রাজ্য'], cat: 'sacred' },
  { en: 'blood', labelEn: 'Blood', labelBn: 'রক্ত', bnWords: ['রক্ত'], cat: 'sacred' },
  { en: 'spirit', labelEn: 'Spirit', labelBn: 'আত্মা', bnWords: ['আত্মা'], cat: 'sacred' },
  { en: 'prayer', labelEn: 'Prayer', labelBn: 'প্রার্থনা', bnWords: ['প্রার্থনা'], cat: 'sacred' },
  { en: 'church', labelEn: 'Church', labelBn: 'মণ্ডলী', bnWords: ['মণ্ডলী'], cat: 'sacred' },
  { en: 'gospel', labelEn: 'Gospel', labelBn: 'সুসমাচার', bnWords: ['সুসমাচার'], cat: 'sacred' },
  { en: 'cross', labelEn: 'Cross', labelBn: 'ক্রুশ', bnWords: ['ক্রুশ'], cat: 'sacred' },
  // Roles
  { en: 'prophet', labelEn: 'Prophet', labelBn: 'ভাববাদী', bnWords: ['ভাববাদী', 'নবী'], cat: 'role' },
  { en: 'shepherd', labelEn: 'Shepherd', labelBn: 'পালক / মেষপালক', bnWords: ['পালক', 'মেষপালক'], cat: 'role' },
  { en: 'apostle', labelEn: 'Apostle', labelBn: 'প্রেরিত', bnWords: ['প্রেরিত'], cat: 'role' },
  { en: 'angel', labelEn: 'Angel', labelBn: 'স্বর্গদূত', bnWords: ['স্বর্গদূত'], cat: 'role' },
  { en: 'king', labelEn: 'King', labelBn: 'রাজা', bnWords: ['রাজা'], cat: 'role' },
  { en: 'priest', labelEn: 'Priest', labelBn: 'যাজক', bnWords: ['যাজক'], cat: 'role' },
  // Nature
  { en: 'heaven', labelEn: 'Heaven', labelBn: 'স্বর্গ', bnWords: ['স্বর্গ'], cat: 'nature' },
  { en: 'earth', labelEn: 'Earth', labelBn: 'পৃথিবী', bnWords: ['পৃথিবী'], cat: 'nature' },
  { en: 'water', labelEn: 'Water', labelBn: 'জল', bnWords: ['জল'], cat: 'nature' },
  { en: 'fire', labelEn: 'Fire', labelBn: 'আগুন / অগ্নি', bnWords: ['আগুন', 'অগ্নি'], cat: 'nature' },
  { en: 'mountain', labelEn: 'Mountain', labelBn: 'পর্বত', bnWords: ['পর্বত'], cat: 'nature' },
  { en: 'sea', labelEn: 'Sea', labelBn: 'সমুদ্র', bnWords: ['সমুদ্র'], cat: 'nature' },
  { en: 'light', labelEn: 'Light', labelBn: 'আলো / দীপ্তি', bnWords: ['আলো', 'দীপ্তি'], cat: 'nature' },
  { en: 'darkness', labelEn: 'Darkness', labelBn: 'অন্ধকার', bnWords: ['অন্ধকার'], cat: 'nature' },
  { en: 'sheep', labelEn: 'Sheep', labelBn: 'মেষ', bnWords: ['মেষ'], cat: 'nature' },
  // Objects
  { en: 'throne', labelEn: 'Throne', labelBn: 'সিংহাসন', bnWords: ['সিংহাসন'], cat: 'object' },
  { en: 'sword', labelEn: 'Sword', labelBn: 'তরবারি', bnWords: ['তরবারি', 'খড়্গ'], cat: 'object' },
  { en: 'bread', labelEn: 'Bread', labelBn: 'রুটি / খাদ্য', bnWords: ['রুটি', 'খাদ্য'], cat: 'object' },
  { en: 'gold', labelEn: 'Gold', labelBn: 'সোনা / স্বর্ণ', bnWords: ['সোনা', 'স্বর্ণ'], cat: 'object' },
];

function deterministicRotate<T>(items: T[], seed: number): T[] {
  if (items.length <= 1) return items;
  const shift = ((seed % items.length) + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function buildOptions<T>(
  correct: T,
  distractors: T[],
  seed: number,
  getEn: (item: T) => string,
  getBn: (item: T) => string
): {
  optionAEn: string;
  optionABn: string;
  optionBEn: string;
  optionBBn: string;
  optionCEn: string;
  optionCBn: string;
  optionDEn: string;
  optionDBn: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
} {
  const letters: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
  const correctIdx = Math.abs(seed) % 4;
  const slots: T[] = new Array(4);
  slots[correctIdx] = correct;
  let di = 0;
  for (let i = 0; i < 4; i++) {
    if (i !== correctIdx) {
      slots[i] = distractors[di++];
    }
  }
  return {
    optionAEn: getEn(slots[0]),
    optionABn: getBn(slots[0]),
    optionBEn: getEn(slots[1]),
    optionBBn: getBn(slots[1]),
    optionCEn: getEn(slots[2]),
    optionCBn: getBn(slots[2]),
    optionDEn: getEn(slots[3]),
    optionDBn: getBn(slots[3]),
    correctOption: letters[correctIdx],
  };
}

export function generateNonRepeatingQuestionBank(): GeneratedQuestionRow[] {
  const index = loadCompleteBibleIndex();
  const usedQuestionsEn = new Set<string>(
    SEED_QUESTIONS.map((q) => q.questionEn.trim().toLowerCase())
  );
  const usedRefs = new Set<string>(
    SEED_QUESTIONS.map((q) => q.bibleReference.trim().toLowerCase())
  );

  const otBooks = ALL_66_BOOKS.filter((b) => b.testament === 'OT');
  const ntBooks = ALL_66_BOOKS.filter((b) => b.testament === 'NT');
  const vocabByCat = new Map<VocabWord['cat'], VocabWord[]>();
  for (const v of VOCAB) {
    const arr = vocabByCat.get(v.cat) ?? [];
    arr.push(v);
    vocabByCat.set(v.cat, arr);
  }

  const generatedOT: GeneratedQuestionRow[] = [];
  const generatedNT: GeneratedQuestionRow[] = [];

  const registerQuestion = (
    targetArr: GeneratedQuestionRow[],
    row: GeneratedQuestionRow,
    refKey?: string
  ): boolean => {
    const qKey = row.questionEn.trim().toLowerCase();
    if (usedQuestionsEn.has(qKey)) return false;
    if (refKey && usedRefs.has(refKey.toLowerCase())) return false;
    usedQuestionsEn.add(qKey);
    if (refKey) usedRefs.add(refKey.toLowerCase());
    targetArr.push(row);
    return true;
  };

  // Difficulty distribution helper per Testament:
  // Target: ~430 beginner, ~840 medium, ~1430 advanced (~2700 total per Testament)
  const assignDifficulty = (idx: number): 'beginner' | 'medium' | 'advanced' => {
    const mod = idx % 27;
    if (mod < 5) return 'beginner'; // ~5/27 (~500)
    if (mod < 14) return 'medium'; // ~9/27 (~900)
    return 'advanced'; // ~13/27 (~1300+)
  };

  // 1. Canonical Book Order & Structure Questions (Beginner & Medium)
  const addBookStructureQuestions = (books: SeedBook[], targetArr: GeneratedQuestionRow[]) => {
    for (let i = 0; i < books.length; i++) {
      const b = books[i];
      // Book summary identification
      const others = deterministicRotate(
        books.filter((x) => x.bookNumber !== b.bookNumber),
        b.bookNumber * 7
      ).slice(0, 3);
      const summaryOpts = buildOptions(
        b,
        others,
        b.bookNumber + 1,
        (x) => x.nameEn,
        (x) => x.nameBn
      );
      registerQuestion(targetArr, {
        testament: b.testament,
        bookNumber: b.bookNumber,
        chapterNumber: 1,
        difficulty: i % 2 === 0 ? 'beginner' : 'medium',
        quizType: 'standard',
        questionEn: `Which ${b.testament === 'OT' ? 'Old' : 'New'} Testament book is described as: "${b.summaryEn}"`,
        questionBn: `${b.testament === 'OT' ? 'পুরাতন' : 'নতুন'} নিয়মের কোন বইটি এই বিষয়ের বিবরণ দেয়: "${b.summaryBn}"`,
        ...summaryOpts,
        explanationEn: `${b.nameEn} (${b.chapterCount} chapters): ${b.summaryEn}`,
        explanationBn: `${b.nameBn} (${b.chapterCount} অধ্যায়): ${b.summaryBn}`,
        bibleReference: `${b.nameEn} 1:1`,
      });

      // Next book in canonical order
      if (i + 1 < books.length) {
        const nextBook = books[i + 1];
        const nextDistractors = deterministicRotate(
          books.filter((x) => x.bookNumber !== nextBook.bookNumber && x.bookNumber !== b.bookNumber),
          b.bookNumber * 11
        ).slice(0, 3);
        const orderOpts = buildOptions(
          nextBook,
          nextDistractors,
          b.bookNumber + 3,
          (x) => x.nameEn,
          (x) => x.nameBn
        );
        registerQuestion(targetArr, {
          testament: b.testament,
          bookNumber: nextBook.bookNumber,
          chapterNumber: 1,
          difficulty: i % 3 === 0 ? 'beginner' : 'medium',
          quizType: 'standard',
          questionEn: `Which book comes immediately after ${b.nameEn} in the Bible?`,
          questionBn: `পবিত্র বাইবেলে ${b.nameBn} বইটির ঠিক পরেই কোন বইটি রয়েছে?`,
          ...orderOpts,
          explanationEn: `${nextBook.nameEn} (Book #${nextBook.bookNumber}) immediately follows ${b.nameEn}.`,
          explanationBn: `${b.nameBn}-এর ঠিক পরেই ${nextBook.nameBn} (বই #${nextBook.bookNumber}) অবস্থিত।`,
          bibleReference: `${nextBook.nameEn} 1:1`,
        });
      }

      // Chapter count question
      const candidateCounts = [
        b.chapterCount + 3,
        Math.max(1, b.chapterCount - 2),
        b.chapterCount + 7,
        b.chapterCount + 12,
      ].filter((c) => c !== b.chapterCount);
      const countChoices = candidateCounts.slice(0, 3).map((n) => ({
        en: `${n} chapters`,
        bn: `${n}টি অধ্যায়`,
      }));
      const countOpts = buildOptions(
        { en: `${b.chapterCount} chapters`, bn: `${b.chapterCount}টি অধ্যায়` },
        countChoices,
        b.bookNumber * 5,
        (x) => x.en,
        (x) => x.bn
      );
      registerQuestion(targetArr, {
        testament: b.testament,
        bookNumber: b.bookNumber,
        chapterNumber: null,
        difficulty: b.isPilotContent ? 'beginner' : 'medium',
        quizType: 'standard',
        questionEn: `How many chapters are there in the Book of ${b.nameEn}?`,
        questionBn: `${b.nameBn} (${b.nameEn}) বইটিতে মোট কয়টি অধ্যায় রয়েছে?`,
        ...countOpts,
        explanationEn: `The Book of ${b.nameEn} contains ${b.chapterCount} chapters.`,
        explanationBn: `${b.nameBn} বইটিতে মোট ${b.chapterCount}টি অধ্যায় রয়েছে।`,
        bibleReference: `${b.nameEn} 1-${b.chapterCount}`,
      });
    }
  };

  addBookStructureQuestions(otBooks, generatedOT);
  addBookStructureQuestions(ntBooks, generatedNT);

  // 2. Collect per-book interleaved Fill-in-the-Key-Word & Identify-the-Book candidates
  const fillCandidatesByBook = new Map<number, GeneratedQuestionRow[]>();
  const bookIdCandidatesByBook = new Map<number, GeneratedQuestionRow[]>();

  for (const book of ALL_66_BOOKS) {
    const chMap = index.get(book.bookNumber);
    if (!chMap) continue;

    const testamentBooks = book.testament === 'OT' ? otBooks : ntBooks;
    const fillArr: GeneratedQuestionRow[] = [];
    const idArr: GeneratedQuestionRow[] = [];
    const refBookName = book.nameEn === 'Psalms' ? 'Psalm' : book.nameEn;

    for (const [chNum, chData] of chMap.entries()) {
      for (const [vn, webEn, , irvBn] of chData.v) {
        if (webEn.length < 42 || webEn.length > 165) continue;
        if (irvBn.length < 22 || irvBn.length > 235) continue;

        const reference = `${refBookName} ${chNum}:${vn}`;
        if (usedRefs.has(reference.toLowerCase())) continue;

        // Try Fill-in-the-Key-Word match first
        let matchedFill = false;
        const rotatedVocab = deterministicRotate(VOCAB, book.bookNumber + chNum + vn);
        for (const item of rotatedVocab) {
          const reEnAll = new RegExp(`\\b${item.en}\\b`, 'g');
          const enMatches = webEn.match(reEnAll);
          if (!enMatches || enMatches.length !== 1) continue;

          const bnHit = item.bnWords.find((w) =>
            new RegExp(`(^|[\\s,।;:"'‘“])(${w})(?=[\\s,।;:"'’”]|$)`).test(irvBn)
          );
          if (!bnHit) continue;

          const blankEn = webEn.replace(new RegExp(`\\b${item.en}\\b`), '______');
          const blankBn = irvBn.replace(
            new RegExp(`(^|[\\s,।;:"'‘“])(${bnHit})(?=[\\s,।;:"'’”]|$)`),
            '$1______'
          );
          if (blankEn === webEn || blankBn === irvBn) continue;

          const catPool = (vocabByCat.get(item.cat) ?? VOCAB).filter(
            (x) => x.en !== item.en && x.labelEn !== item.labelEn
          );
          const fallbackPool = VOCAB.filter((x) => x.en !== item.en && x.cat !== item.cat);
          const distractors = deterministicRotate(
            catPool.length >= 3 ? catPool : [...catPool, ...fallbackPool],
            book.bookNumber * 13 + chNum * 7 + vn
          ).slice(0, 3);

          const opts = buildOptions(
            item,
            distractors,
            book.bookNumber + chNum + vn,
            (x) => x.labelEn,
            (x) => x.labelBn
          );

          fillArr.push({
            testament: book.testament,
            bookNumber: book.bookNumber,
            chapterNumber: chNum,
            difficulty: 'medium', // reassigned evenly on insertion
            quizType: 'standard',
            questionEn: `Fill in the missing word in ${reference}: "${blankEn}"`,
            questionBn: `${book.nameBn} ${chNum}:${vn} পদের শূন্যস্থান পূরণ করুন: "${blankBn}"`,
            ...opts,
            explanationEn: `${reference} reads: "${webEn}"`,
            explanationBn: `${book.nameBn} ${chNum}:${vn}: "${irvBn}"`,
            bibleReference: reference,
          });
          matchedFill = true;
          break;
        }

        // Otherwise consider for Identify-the-Book (skip generic phrases mentioning book name)
        if (
          !matchedFill &&
          webEn.length >= 58 &&
          !webEn.toLowerCase().includes(book.nameEn.toLowerCase()) &&
          !irvBn.includes(book.nameBn)
        ) {
          const otherBooks = deterministicRotate(
            testamentBooks.filter((x) => x.bookNumber !== book.bookNumber),
            book.bookNumber * 17 + chNum * 3 + vn
          ).slice(0, 3);
          const opts = buildOptions(
            book,
            otherBooks,
            book.bookNumber + chNum * 5 + vn,
            (x) => x.nameEn,
            (x) => x.nameBn
          );
          idArr.push({
            testament: book.testament,
            bookNumber: book.bookNumber,
            chapterNumber: chNum,
            difficulty: 'advanced', // reassigned evenly on insertion
            quizType: 'standard',
            questionEn: `Which ${book.testament === 'OT' ? 'Old' : 'New'} Testament book contains this verse: "${webEn}"`,
            questionBn: `নিচের পবিত্র পদটি ${book.testament === 'OT' ? 'পুরাতন' : 'নতুন'} নিয়মের কোন বইয়ে রয়েছে: "${irvBn}"`,
            ...opts,
            explanationEn: `This verse is recorded in ${reference}.`,
            explanationBn: `এই পদটি ${book.nameBn} ${chNum}:${vn}-এ লিপিবদ্ধ রয়েছে।`,
            bibleReference: reference,
          });
        }
      }
    }

    fillCandidatesByBook.set(book.bookNumber, fillArr);
    bookIdCandidatesByBook.set(book.bookNumber, idArr);
  }

  // 3. Round-robin interleave across books so every level covers diverse books & question types
  const populateTestamentPool = (
    books: SeedBook[],
    targetArr: GeneratedQuestionRow[],
    targetTotal: number
  ) => {
    const fillCursors = new Map<number, number>();
    const idCursors = new Map<number, number>();
    let round = 0;
    let addedInRound = true;

    while (targetArr.length < targetTotal && addedInRound) {
      addedInRound = false;
      for (const b of books) {
        if (targetArr.length >= targetTotal) break;

        // Alternate Fill-in-Blank and Identify-Book so every level has rich variety
        const useFillFirst = round % 2 === 0;
        const primaryMap = useFillFirst ? fillCandidatesByBook : bookIdCandidatesByBook;
        const primaryCur = useFillFirst ? fillCursors : idCursors;
        const secondaryMap = useFillFirst ? bookIdCandidatesByBook : fillCandidatesByBook;
        const secondaryCur = useFillFirst ? idCursors : fillCursors;

        const pickNext = (
          candMap: Map<number, GeneratedQuestionRow[]>,
          curMap: Map<number, number>
        ): GeneratedQuestionRow | null => {
          const list = candMap.get(b.bookNumber) ?? [];
          let idx = curMap.get(b.bookNumber) ?? 0;
          // Spread across chapters by jumping with stride if lots of candidates
          while (idx < list.length) {
            const candidate = list[idx++];
            const refKey = candidate.bibleReference;
            if (!usedRefs.has(refKey.toLowerCase()) && !usedQuestionsEn.has(candidate.questionEn.toLowerCase())) {
              curMap.set(b.bookNumber, idx);
              return candidate;
            }
          }
          curMap.set(b.bookNumber, idx);
          return null;
        };

        const picked = pickNext(primaryMap, primaryCur) ?? pickNext(secondaryMap, secondaryCur);
        if (picked) {
          const seqIdx = targetArr.length;
          picked.difficulty = assignDifficulty(seqIdx);
          if (registerQuestion(targetArr, picked, picked.bibleReference)) {
            addedInRound = true;
          }
        }
      }
      round++;
    }
  };

  // 2,700 per Testament comfortably exceeds 2,425 total questions across 45 levels
  // (and balances ~500 Beginner > 325, ~900 Medium > 750, ~1300+ Advanced)
  populateTestamentPool(otBooks, generatedOT, 2850);
  populateTestamentPool(ntBooks, generatedNT, 2850);

  return [...generatedOT, ...generatedNT];
}
