import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useApp } from '../context/AppContext.tsx';
import type { KidsStorybookScript } from '../data/kidsStorybooks.ts';
import type { BibleStory } from '../types/index.ts';

interface KidsStorybookPlayerProps {
  story: BibleStory;
  script: KidsStorybookScript;
  autoPlaySignal: number;
  listenOnlySignal: number;
  isCompleted: boolean;
  startingQuiz: boolean;
  onStoryCompleted: (topicKey: string) => void;
  onStartQuiz: (topicKey: string) => void;
}

type ReaderMode = 'bn' | 'en' | 'both';

function playSoftChime(type: 'turn' | 'finish', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const notes = type === 'finish' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.09);
      osc.stop(ctx.currentTime + i * 0.09 + 0.3);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore audio context autoplay restrictions gracefully
  }
}

export const KidsStorybookPlayer: React.FC<KidsStorybookPlayerProps> = ({
  story,
  script,
  autoPlaySignal,
  listenOnlySignal,
  isCompleted,
  startingQuiz,
  onStoryCompleted,
  onStartQuiz,
}) => {
  const { lang, t } = useApp();
  const shouldReduceMotion = useReducedMotion();

  const [sceneIdx, setSceneIdx] = useState(0);
  const [readerMode, setReaderMode] = useState<ReaderMode>(lang === 'bn' ? 'bn' : 'en');
  const [bigText, setBigText] = useState(false);
  const [slowPace, setSlowPace] = useState(true);
  const [chimesMuted, setChimesMuted] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isAutoMovie, setIsAutoMovie] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const autoMovieRef = useRef(false);
  const playbackSessionRef = useRef(0);
  const fallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    autoMovieRef.current = isAutoMovie;
  }, [isAutoMovie]);

  useEffect(() => {
    setReaderMode(lang === 'bn' ? 'bn' : 'en');
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  const clearTimersAndSpeech = useCallback(() => {
    playbackSessionRef.current += 1;
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
  }, []);

  // Reset to scene 1 whenever active story changes
  useEffect(() => {
    clearTimersAndSpeech();
    setIsAutoMovie(false);
    setSceneIdx(0);
    setImgFailed(false);
    setVoiceWarning(null);
  }, [story.id, clearTimersAndSpeech]);

  useEffect(() => {
    return () => {
      clearTimersAndSpeech();
    };
  }, [clearTimersAndSpeech]);

  const currentScene = script.scenes[sceneIdx] || script.scenes[0];

  useEffect(() => {
    setImgFailed(false);
  }, [currentScene.image, sceneIdx]);

  // Mark story finished when reaching Scene 4
  useEffect(() => {
    if (sceneIdx === script.scenes.length - 1) {
      onStoryCompleted(script.topicKey);
    }
  }, [sceneIdx, script.scenes.length, script.topicKey, onStoryCompleted]);

  const speakCurrentScene = useCallback(
    (targetIdx: number, continueMovie: boolean) => {
      clearTimersAndSpeech();
      const sessionId = playbackSessionRef.current;
      const scene = script.scenes[targetIdx];
      if (!scene) return;

      const speakLang: 'bn' | 'en' = readerMode === 'en' ? 'en' : readerMode === 'bn' ? 'bn' : lang;
      const titleText =
        targetIdx === 0
          ? speakLang === 'bn'
            ? `${story.titleBn}। ${scene.headingBn}। `
            : `${story.titleEn}. ${scene.headingEn}. `
          : speakLang === 'bn'
            ? `${scene.headingBn}। `
            : `${scene.headingEn}. `;
      const bodyText = speakLang === 'bn' ? scene.textBn : scene.textEn;
      const outroText =
        targetIdx === script.scenes.length - 1
          ? speakLang === 'bn'
            ? ` আজকের শিক্ষা: ${script.moralBn}`
            : ` Moral of the story: ${script.moralEn}`
          : '';
      const fullText = `${titleText}${bodyText}${outroText}`;

      const advanceIfMovie = () => {
        if (playbackSessionRef.current !== sessionId) return;
        setIsSpeaking(false);
        setIsPaused(false);
        if (continueMovie && autoMovieRef.current) {
          if (targetIdx + 1 < script.scenes.length) {
            playSoftChime('turn', chimesMuted);
            const nextIdx = targetIdx + 1;
            setSceneIdx(nextIdx);
            fallbackTimerRef.current = window.setTimeout(() => {
              speakCurrentScene(nextIdx, true);
            }, 450);
          } else {
            playSoftChime('finish', chimesMuted);
            setIsAutoMovie(false);
            onStoryCompleted(script.topicKey);
          }
        }
      };

      const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
      if (!canSpeak) {
        setVoiceWarning(
          t(
            'Audio narration is not supported on this browser, so Auto-Story will advance slides visually.',
            'এই ব্রাউজারে অডিও ভয়েস চালু নেই, তাই গল্পের স্লাইড স্বয়ংক্রিয়ভাবে চলবে।'
          )
        );
        if (continueMovie) {
          setIsSpeaking(true);
          fallbackTimerRef.current = window.setTimeout(advanceIfMovie, 7000);
        }
        return;
      }

      const matchingVoice =
        speakLang === 'bn'
          ? voices.find((v) => v.lang.toLowerCase().startsWith('bn'))
          : voices.find((v) => v.lang.toLowerCase().startsWith('en'));

      if (speakLang === 'bn' && voices.length > 0 && !matchingVoice) {
        setVoiceWarning(
          t(
            'Bengali voice is not installed on this device; slides will play visually or you can switch audio to English.',
            'আপনার ডিভাইসে বাংলা ভয়েস ইনস্টল না থাকলে স্লাইডগুলো সুন্দরভাবে দেখুন অথবা English অডিও শুনুন।'
          )
        );
      } else {
        setVoiceWarning(null);
      }

      // Split into short chunks so browser SpeechSynthesis never truncates
      const rawSentences = fullText
        .split(/(?<=[.!?।])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const chunks = rawSentences.length > 0 ? rawSentences : [fullText];

      setIsSpeaking(true);
      setIsPaused(false);

      let chunkIndex = 0;
      let startedSpeaking = false;

      // Safety fallback if browser speechSynthesis silently hangs without firing onend
      const maxDurationMs = Math.max(8500, chunks.join(' ').length * 85);
      const safetyTimer = window.setTimeout(() => {
        if (!startedSpeaking && playbackSessionRef.current === sessionId) {
          advanceIfMovie();
        }
      }, maxDurationMs);

      const speakNextChunk = () => {
        if (playbackSessionRef.current !== sessionId) {
          window.clearTimeout(safetyTimer);
          return;
        }
        if (chunkIndex >= chunks.length) {
          window.clearTimeout(safetyTimer);
          advanceIfMovie();
          return;
        }
        const utter = new SpeechSynthesisUtterance(chunks[chunkIndex]);
        utter.lang = speakLang === 'bn' ? 'bn-BD' : 'en-US';
        if (matchingVoice) {
          utter.voice = matchingVoice;
        }
        utter.rate = slowPace ? 0.85 : 1.0;
        utter.pitch = 1.05;
        utter.onstart = () => {
          startedSpeaking = true;
        };
        utter.onend = () => {
          chunkIndex += 1;
          speakNextChunk();
        };
        utter.onerror = () => {
          window.clearTimeout(safetyTimer);
          if (continueMovie) {
            fallbackTimerRef.current = window.setTimeout(advanceIfMovie, 6500);
          } else {
            setIsSpeaking(false);
          }
        };
        window.speechSynthesis.speak(utter);
      };

      speakNextChunk();
    },
    [
      chimesMuted,
      clearTimersAndSpeech,
      lang,
      onStoryCompleted,
      readerMode,
      script.moralBn,
      script.moralEn,
      script.scenes,
      script.topicKey,
      slowPace,
      story.titleBn,
      story.titleEn,
      t,
      voices,
    ]
  );

  // Triggered externally when user clicks "Watch Movie" or "Listen" on a gallery card
  useEffect(() => {
    if (autoPlaySignal > 0) {
      setSceneIdx(0);
      setIsAutoMovie(true);
      autoMovieRef.current = true;
      playSoftChime('turn', chimesMuted);
      const timer = window.setTimeout(() => {
        speakCurrentScene(0, true);
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [autoPlaySignal]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (listenOnlySignal > 0) {
      setIsAutoMovie(false);
      autoMovieRef.current = false;
      const timer = window.setTimeout(() => {
        speakCurrentScene(sceneIdx, false);
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [listenOnlySignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTogglePlayListen = () => {
    if (isSpeaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
      return;
    }
    setIsAutoMovie(false);
    autoMovieRef.current = false;
    speakCurrentScene(sceneIdx, false);
  };

  const handleWatchMovie = () => {
    if (isAutoMovie) {
      setIsAutoMovie(false);
      autoMovieRef.current = false;
      clearTimersAndSpeech();
      return;
    }
    const startAt = sceneIdx >= script.scenes.length - 1 ? 0 : sceneIdx;
    setSceneIdx(startAt);
    setIsAutoMovie(true);
    autoMovieRef.current = true;
    playSoftChime('turn', chimesMuted);
    speakCurrentScene(startAt, true);
  };

  const handleStop = () => {
    setIsAutoMovie(false);
    autoMovieRef.current = false;
    clearTimersAndSpeech();
  };

  const goToScene = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= script.scenes.length) return;
    playSoftChime(nextIdx === script.scenes.length - 1 ? 'finish' : 'turn', chimesMuted);
    const keepMovie = isAutoMovie;
    setSceneIdx(nextIdx);
    if (keepMovie || isSpeaking) {
      window.setTimeout(() => {
        speakCurrentScene(nextIdx, keepMovie);
      }, 80);
    }
  };

  const audioBars = useMemo(() => [0.45, 0.9, 0.65, 1, 0.55], []);

  return (
    <section
      id="kids-storybook-theater"
      className="bg-white border-2 border-[#FED7AA] rounded-3xl overflow-hidden shadow-sm"
    >
      {/* Top Theater Control Strip */}
      <div className="bg-gradient-to-r from-[#3B1F6E] via-[#5B21B6] to-[#6D28D9] text-white px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#FDE047]">
            {t(
              `Story ${String(script.orderNumber).padStart(2, '0')} of 16 · ${story.verseRange}`,
              `গল্প ${script.orderNumber} / ১৬ · ${story.verseRange}`
            )}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white truncate">
            {t(story.titleEn, story.titleBn)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Watch Story Movie Auto-Play CTA */}
          <button
            type="button"
            onClick={handleWatchMovie}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
              isAutoMovie
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                : 'bg-[#FACC15] hover:bg-[#EAB308] text-[#1C1329]'
            }`}
          >
            {isAutoMovie ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                {t('Stop Auto-Story', 'স্বয়ংক্রিয় গল্প থামান')}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {t('Watch & Listen Story', 'গল্পটি দেখুন ও শুনুন')}
              </>
            )}
          </button>

          {/* Chime SFX Mute/Unmute */}
          <button
            type="button"
            onClick={() => setChimesMuted((m) => !m)}
            title={t('Toggle gentle sound effects', 'মৃদু সাউন্ড ইফেক্ট চালু বা বন্ধ করুন')}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            {chimesMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Split Stage: Visual Theater (Watch) + Story Reader & Controls (Read & Listen) */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Illustrated Picture Stage (দেখুন) */}
        <div className="lg:col-span-7 bg-[#1A0D33] relative flex flex-col justify-between">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] overflow-hidden bg-[#2D1657]">
            {!imgFailed ? (
              <motion.img
                key={`${script.topicKey}-${sceneIdx}`}
                src={currentScene.image}
                alt={t(currentScene.headingEn, currentScene.headingBn)}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                initial={shouldReduceMotion ? false : { scale: 1.0, opacity: 0.85 }}
                animate={
                  shouldReduceMotion
                    ? { opacity: 1 }
                    : {
                        scale: isAutoMovie || isSpeaking ? 1.06 : 1.02,
                        opacity: 1,
                      }
                }
                transition={{ duration: isAutoMovie ? 7.5 : 1.2, ease: 'easeOut' }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#3B1F6E] via-[#5B21B6] to-[#D97706]">
                <BookOpen className="w-12 h-12 text-[#FDE047] mb-2" />
                <p className="text-white font-semibold">
                  {t(currentScene.headingEn, currentScene.headingBn)}
                </p>
              </div>
            )}

            {/* Gentle Story Gradient & Scene Caption */}
            <div
              className={`absolute inset-0 bg-gradient-to-t ${currentScene.backdropClass} pointer-events-none`}
            />

            {/* Scene Top Counter + Live Audio Equalizer Indicator */}
            <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-3">
              <span className="px-3 py-1 rounded-lg bg-[#1A0D33]/75 text-white text-xs font-semibold backdrop-blur-xs">
                {t(
                  `Scene ${currentScene.sceneNumber} of ${script.scenes.length}`,
                  `দৃশ্য ${currentScene.sceneNumber} / ${script.scenes.length}`
                )}
              </span>

              {(isSpeaking || isAutoMovie) && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1A0D33]/80 text-[#FDE047] text-xs font-semibold backdrop-blur-xs">
                  <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                    {audioBars.map((bar, idx) => (
                      <motion.span
                        key={idx}
                        className="w-1 rounded-full bg-[#FDE047]"
                        animate={
                          isPaused || shouldReduceMotion
                            ? { height: '40%' }
                            : { height: ['30%', `${Math.round(bar * 100)}%`, '35%'] }
                        }
                        transition={{
                          repeat: Infinity,
                          duration: 0.65 + idx * 0.1,
                          ease: 'easeInOut',
                        }}
                      />
                    ))}
                  </span>
                  <span>
                    {isPaused
                      ? t('Paused', 'বিরতি')
                      : t('Narrating...', 'গল্প শোনানো হচ্ছে...')}
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Illustrated Caption */}
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
              <p className="text-xs sm:text-sm font-medium text-[#FDE047]">
                {t(currentScene.captionEn, currentScene.captionBn)}
              </p>
            </div>
          </div>

          {/* Scene Carousel Bar (4 Interactive Story Steps) */}
          <div className="bg-[#231144] px-4 py-3 flex items-center justify-between gap-3 border-t border-white/10">
            <button
              type="button"
              disabled={sceneIdx === 0}
              onClick={() => goToScene(sceneIdx - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 disabled:opacity-40 rounded-lg cursor-pointer disabled:cursor-default whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              {t('Prev', 'আগের দৃশ্য')}
            </button>

            <div className="flex items-center gap-2 overflow-x-auto">
              {script.scenes.map((sc, i) => (
                <button
                  key={sc.sceneNumber}
                  type="button"
                  onClick={() => goToScene(i)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    i === sceneIdx
                      ? 'bg-[#FACC15] text-[#1C1329]'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                >
                  {t(`Part ${sc.sceneNumber}`, `পর্ব ${sc.sceneNumber}`)}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={sceneIdx === script.scenes.length - 1}
              onClick={() => goToScene(sceneIdx + 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 disabled:opacity-40 rounded-lg cursor-pointer disabled:cursor-default whitespace-nowrap"
            >
              {t('Next', 'পরের দৃশ্য')}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Kid-Friendly Story Reader (পড়ুন) + Audio Controls (শুনুন) */}
        <div className="lg:col-span-5 p-5 sm:p-7 flex flex-col justify-between gap-5 bg-[#FFFCF7]">
          <div className="space-y-4">
            {/* Reader & Audio Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE6D8]">
              {/* Language Selector inside Storybook */}
              <div className="inline-flex items-center p-1 bg-[#F3ECE0] rounded-lg">
                <button
                  type="button"
                  onClick={() => setReaderMode('bn')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    readerMode === 'bn' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#5D556B]'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setReaderMode('en')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    readerMode === 'en' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#5D556B]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setReaderMode('both')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    readerMode === 'both' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#5D556B]'
                  }`}
                >
                  {t('Both', 'দুটোই')}
                </button>
              </div>

              {/* Font Size + Audio Speed */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBigText((b) => !b)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${
                    bigText
                      ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                      : 'bg-white text-[#1C1329] border-[#DFD6C7]'
                  }`}
                >
                  {bigText ? 'A+' : 'A'}
                </button>
                <button
                  type="button"
                  onClick={() => setSlowPace((s) => !s)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-[#DFD6C7] bg-white text-[#5D556B] hover:text-[#1C1329] cursor-pointer whitespace-nowrap"
                >
                  {slowPace ? t('0.85x Gentle', 'ধীর গতি') : t('1.0x Normal', 'স্বাভাবিক')}
                </button>
              </div>
            </div>

            {/* Scene Heading & Kid-Friendly Narrative */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1329]">
                  {readerMode === 'en'
                    ? currentScene.headingEn
                    : readerMode === 'bn'
                      ? currentScene.headingBn
                      : `${currentScene.headingBn} · ${currentScene.headingEn}`}
                </h3>
                {isCompleted && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    {t('Done', 'সম্পন্ন')}
                  </span>
                )}
              </div>

              {(readerMode === 'bn' || readerMode === 'both') && (
                <p
                  className={`text-[#1C1329] leading-relaxed ${
                    bigText ? 'text-lg sm:text-xl' : 'text-base sm:text-[17px]'
                  }`}
                >
                  {currentScene.textBn}
                </p>
              )}

              {(readerMode === 'en' || readerMode === 'both') && (
                <p
                  className={`text-[#3C334B] leading-relaxed ${
                    readerMode === 'both' ? 'pt-2 border-t border-[#EFE6D8] text-sm sm:text-base' : bigText ? 'text-lg sm:text-xl' : 'text-base sm:text-[17px]'
                  }`}
                >
                  {currentScene.textEn}
                </p>
              )}
            </div>

            {/* Scene 4 Moral & Little Prayer Box */}
            {sceneIdx === script.scenes.length - 1 && (
              <div className="rounded-2xl bg-[#FFF6EB] border border-[#FED7AA] p-4 space-y-2">
                <p className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 fill-[#F59E0B] text-[#D97706]" />
                  {t("Today's Lesson & Little Prayer", 'আজকের ভালো শিক্ষা ও ছোট্ট প্রার্থনা')}
                </p>
                <p className="text-sm font-medium text-[#1C1329]">
                  {readerMode === 'en' ? script.moralEn : script.moralBn}
                </p>
                <p className="text-xs text-[#5D556B] italic">
                  “{readerMode === 'en' ? script.prayerEn : script.prayerBn}”
                </p>
              </div>
            )}

            {voiceWarning && (
              <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                {voiceWarning}
              </p>
            )}
          </div>

          {/* Listen Controls & Direct Story Quiz CTA */}
          <div className="pt-4 border-t border-[#EFE6D8] space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleTogglePlayListen}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl cursor-pointer whitespace-nowrap"
              >
                {isSpeaking && !isPaused ? (
                  <>
                    <Pause className="w-4 h-4" />
                    {t('Pause Voice', 'বিরতি দিন')}
                  </>
                ) : isPaused ? (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    {t('Resume Voice', 'আবার শুনুন')}
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    {t('Listen to Scene', 'এই দৃশ্যটি শুনুন')}
                  </>
                )}
              </button>

              {(isSpeaking || isAutoMovie) && (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1C1329] bg-[#EFE6D8] hover:bg-[#E4D8C5] rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  {t('Stop', 'বন্ধ করুন')}
                </button>
              )}

              {sceneIdx === script.scenes.length - 1 && (
                <button
                  type="button"
                  onClick={() => goToScene(0)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#5B21B6] bg-[#F5F3FF] hover:bg-[#EDE9FE] rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t('Read Again', 'আবার পড়ুন')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#5D556B]">
                {t('Earn 1 Star for every quiz answer!', 'প্রতিটি সঠিক উত্তরে ১টি স্টার!')}
              </span>
              <button
                type="button"
                disabled={startingQuiz}
                onClick={() => onStartQuiz(script.topicKey)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Play className="w-4 h-4 fill-current" />
                {t('Play Story Quiz', 'এই গল্পের কুইজ খেলুন')} ({story.questionCount ?? 0})
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
