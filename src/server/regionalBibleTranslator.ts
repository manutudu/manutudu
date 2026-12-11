import { GoogleGenAI, Type } from '@google/genai';

export const REGIONAL_VERSION_CODES = ['GARO', 'BAWM', 'CHAKMA', 'MARMA', 'SANTALI'] as const;
export type RegionalVersionCode = (typeof REGIONAL_VERSION_CODES)[number];

export function isRegionalVersionCode(code?: string | null): code is RegionalVersionCode {
  if (!code) return false;
  return (REGIONAL_VERSION_CODES as readonly string[]).includes(code.trim().toUpperCase());
}

export function hasServerTranslationSupport(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

const LANGUAGE_GUIDES: Record<
  RegionalVersionCode,
  {
    name: string;
    scriptNote: string;
    termsNote: string;
  }
> = {
  GARO: {
    name: 'Garo (A·chik / A·chikku)',
    scriptNote: 'Standard Garo Latin/Roman orthography using middle dot where natural (A·chik).',
    termsNote: 'Use standard Garo Christian Scripture terms: Isol (God), Gitel (Lord), Jisu Kristo (Jesus Christ), Gisik Rongtalgipa (Holy Spirit).',
  },
  BAWM: {
    name: 'Bawm (Bawm Lai Chin)',
    scriptNote: 'Standard Bawm Latin/Roman orthography.',
    termsNote: 'Use standard Bawm Christian Scripture terms: Pathian (God), Bawipa (Lord), Jesuh Khrih (Jesus Christ), Thlarau Thianghlim (Holy Spirit).',
  },
  CHAKMA: {
    name: 'Chakma (Changma Vaj)',
    scriptNote: 'Write natural spoken/literary Chakma clearly in readable Bengali script as used by Chakma churches in Bangladesh.',
    termsNote: 'Preserve faithful Christian Biblical meaning in authentic Chakma phrasing and grammar.',
  },
  MARMA: {
    name: 'Marma (Marma / Rakhaing-Marma)',
    scriptNote: 'Write natural spoken/literary Marma clearly in readable Bengali script so all readers can read smoothly across devices.',
    termsNote: 'Preserve faithful Christian Biblical meaning in authentic Marma phrasing.',
  },
  SANTALI: {
    name: 'Santali (Roman / Latin Christian Orthography)',
    scriptNote:
      'Write in Standard Roman/Latin Santali (Bodding / Bangladesh Bible Society orthography): use h-aspirates (bh, ch, dh, gh, jh, kh, ph, th, ṭh, ḍh), nasalized vowels (ã, ẽ, ĩ, õ, ũ), retroflex and nasal dotted letters (ḍ, ṭ, ṛ, ṅ, ń, ṇ), word-final glottalized/checked stops with U+0313 modifier (c̓, k̓, p̓, t̓), and vowel quality marks (ạ, ẹ, ọ). Never output Devanagari or Ol Chiki.',
    termsNote:
      'Use standard Roman Santali Christian terms: Isor (God), Probhu (Lord), Jisu Mạsi (Jesus Christ), Sonot Jiu (Holy Spirit), hoṛ (person), dulạṛ (love).',
  },
};

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function translateChapterVerses(opts: {
  versionCode: RegionalVersionCode;
  bookNameEn: string;
  chapterNumber: number;
  verses: Array<{ verseNumber: number; textEn: string; textBn: string }>;
}): Promise<Map<number, string>> {
  if (!hasServerTranslationSupport()) {
    throw new Error('Translation service is not configured on the server.');
  }

  const ai = getGeminiClient();
  const guide = LANGUAGE_GUIDES[opts.versionCode];
  const translatedMap = new Map<number, string>();

  // Process in chunks of 30 verses to preserve accuracy and avoid output limits
  const chunkSize = 30;
  for (let i = 0; i < opts.verses.length; i += chunkSize) {
    const chunk = opts.verses.slice(i, i + chunkSize);
    const inputList = chunk.map((v) => ({
      verseNumber: v.verseNumber,
      english: v.textEn,
      bengali: v.textBn,
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Translate the following Holy Bible verses from ${opts.bookNameEn} Chapter ${opts.chapterNumber} into ${guide.name}. Return every verseNumber with its faithful translation.\n\nVerses:\n${JSON.stringify(inputList)}`,
      config: {
        systemInstruction: `You are an expert Christian Bible translator fluent in ${guide.name}, English, and Bengali. ${guide.scriptNote} ${guide.termsNote} Translate faithfully verse by verse without adding commentary or omitting verse numbers.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              verseNumber: {
                type: Type.INTEGER,
                description: 'The canonical verse number matching the input.',
              },
              text: {
                type: Type.STRING,
                description: `The verse text translated into ${guide.name}.`,
              },
            },
            required: ['verseNumber', 'text'],
          },
        },
      },
    });

    const raw = (response.text ?? '[]').trim();
    const parsed = JSON.parse(raw) as Array<{ verseNumber: number; text: string }>;
    for (const item of parsed) {
      if (Number.isInteger(item.verseNumber) && typeof item.text === 'string' && item.text.trim()) {
        translatedMap.set(item.verseNumber, item.text.trim());
      }
    }
  }

  return translatedMap;
}
