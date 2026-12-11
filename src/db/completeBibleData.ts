import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export interface CompactChapterData {
  c: number;
  hEn?: string;
  hBn?: string;
  /** [verseNumber, webEn, kjvEn, irvBn, ocvBn] */
  v: [number, string, string, string, string][];
}

export interface CompactBookData {
  b: number; // bookNumber 1..66
  chapters: CompactChapterData[];
}

export interface BundleSearchHit {
  bookNumber: number;
  chapterNumber: number;
  verseNumber: number;
  textEn: string;
  textBn: string;
}

let cachedIndex: Map<number, Map<number, CompactChapterData>> | null = null;

function resolveBundlePath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'src/data/bible-complete.json.gz'),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), '../data/bible-complete.json.gz'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

export function loadCompleteBibleIndex(): Map<number, Map<number, CompactChapterData>> {
  if (cachedIndex) return cachedIndex;

  const bundlePath = resolveBundlePath();
  if (!fs.existsSync(bundlePath)) {
    console.warn(`Complete Bible bundle not found at ${bundlePath}`);
    cachedIndex = new Map();
    return cachedIndex;
  }

  const compressed = fs.readFileSync(bundlePath);
  const rawJson = zlib.gunzipSync(compressed).toString('utf8');
  const books = JSON.parse(rawJson) as CompactBookData[];

  const map = new Map<number, Map<number, CompactChapterData>>();
  for (const book of books) {
    const chMap = new Map<number, CompactChapterData>();
    for (const ch of book.chapters) {
      chMap.set(ch.c, ch);
    }
    map.set(book.b, chMap);
  }
  cachedIndex = map;
  return cachedIndex;
}

export function getChapterVersesFromBundle(
  bookNumber: number,
  chapterNumber: number
): CompactChapterData | undefined {
  const idx = loadCompleteBibleIndex();
  return idx.get(bookNumber)?.get(chapterNumber);
}

// Santali CC BY-SA 4.0 (sat_wft: Luke 1-24, Acts 1-28)
type SantaliBundleShape = Record<string, Record<string, [number, string][]>>;
let cachedSantaliIndex: Map<number, Map<number, [number, string][]>> | null = null;

function resolveSantaliBundlePath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'src/data/santali-sat-wft.json.gz'),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), '../data/santali-sat-wft.json.gz'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

export function loadSantaliWftIndex(): Map<number, Map<number, [number, string][]>> {
  if (cachedSantaliIndex) return cachedSantaliIndex;
  const bundlePath = resolveSantaliBundlePath();
  if (!fs.existsSync(bundlePath)) {
    cachedSantaliIndex = new Map();
    return cachedSantaliIndex;
  }
  const compressed = fs.readFileSync(bundlePath);
  const parsed = JSON.parse(zlib.gunzipSync(compressed).toString('utf8')) as SantaliBundleShape;
  const map = new Map<number, Map<number, [number, string][]>>();
  for (const [bookNumStr, chaptersObj] of Object.entries(parsed)) {
    const chMap = new Map<number, [number, string][]>();
    for (const [chNumStr, verses] of Object.entries(chaptersObj)) {
      chMap.set(Number(chNumStr), verses);
    }
    map.set(Number(bookNumStr), chMap);
  }
  cachedSantaliIndex = map;
  return cachedSantaliIndex;
}

export function getSantaliChapterFromBundle(
  bookNumber: number,
  chapterNumber: number
): [number, string][] | undefined {
  return loadSantaliWftIndex().get(bookNumber)?.get(chapterNumber);
}

export function hasSantaliBundledBook(bookNumber: number): boolean {
  return loadSantaliWftIndex().has(bookNumber);
}

export function searchCompleteBibleBundle(
  query: string,
  versionCode: string,
  limit = 60
): BundleSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q || q.length < 2) return [];

  const idx = loadCompleteBibleIndex();
  const santaliIdx = loadSantaliWftIndex();
  const hits: BundleSearchHit[] = [];
  const upperCode = versionCode.toUpperCase();

  for (let bookNum = 1; bookNum <= 66; bookNum++) {
    const chMap = idx.get(bookNum);
    if (!chMap) continue;
    const satBookMap = upperCode === 'SANTALI' ? santaliIdx.get(bookNum) : undefined;
    for (const [chNum, chData] of chMap.entries()) {
      const satChVerses = satBookMap?.get(chNum);
      const satVerseMap = satChVerses ? new Map(satChVerses) : null;

      for (const [vn, webEn, kjvEn, irvBn, ocvBn] of chData.v) {
        const textEn = upperCode === 'CAREY' || upperCode === 'KJV' ? kjvEn : webEn;
        const textBn =
          upperCode === 'SANTALI' && satVerseMap?.has(vn)
            ? satVerseMap.get(vn)!
            : upperCode === 'KJV'
              ? ocvBn
              : irvBn;
        if (
          textEn.toLowerCase().includes(q) ||
          textBn.toLowerCase().includes(q) ||
          webEn.toLowerCase().includes(q) ||
          kjvEn.toLowerCase().includes(q) ||
          irvBn.toLowerCase().includes(q) ||
          ocvBn.toLowerCase().includes(q)
        ) {
          hits.push({
            bookNumber: bookNum,
            chapterNumber: chNum,
            verseNumber: vn,
            textEn,
            textBn,
          });
          if (hits.length >= limit) {
            return hits;
          }
        }
      }
    }
  }
  return hits;
}

