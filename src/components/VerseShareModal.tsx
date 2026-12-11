import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Instagram,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export interface ShareableVerse {
  reference: string;
  textEn: string;
  textBn: string;
  versionLabel?: string;
  noteEn?: string;
  noteBn?: string;
}

interface VerseShareModalProps {
  verse: ShareableVerse | null;
  onClose: () => void;
}

type ShareLangChoice = 'both' | 'bn' | 'en';
type CardStyleChoice = 'ivory' | 'plum' | 'midnight';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function renderVerseCardToDataUrl(
  verse: ShareableVerse,
  langChoice: ShareLangChoice,
  styleChoice: CardStyleChoice,
  primaryAppLang: 'en' | 'bn'
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background
  if (styleChoice === 'plum') {
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#2E1065');
    grad.addColorStop(1, '#4C1D95');
    ctx.fillStyle = grad;
  } else if (styleChoice === 'midnight') {
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#130F1D');
    grad.addColorStop(1, '#221B33');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = '#FAF9F6';
  }
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle architectural border frame
  const borderColor =
    styleChoice === 'ivory'
      ? '#DDD6FE'
      : styleChoice === 'plum'
        ? 'rgba(253, 230, 138, 0.35)'
        : 'rgba(245, 158, 11, 0.32)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 968, 968);

  const accentColor = styleChoice === 'ivory' ? '#5B21B6' : '#FDE68A';
  const mainTextColor = styleChoice === 'ivory' ? '#1C1329' : '#FFFFFF';
  const mutedTextColor =
    styleChoice === 'ivory' ? '#5D556B' : styleChoice === 'plum' ? '#E9D5FF' : '#C4B5FD';

  // Header reference label
  ctx.textAlign = 'center';
  ctx.fillStyle = accentColor;
  ctx.font = '600 32px Georgia, serif';
  ctx.fillText(verse.reference.toUpperCase(), 540, 152);

  // Short accent divider
  ctx.fillStyle = accentColor;
  ctx.fillRect(460, 180, 160, 4);

  const primaryText =
    langChoice === 'bn'
      ? verse.textBn
      : langChoice === 'en'
        ? verse.textEn
        : primaryAppLang === 'bn'
          ? verse.textBn
          : verse.textEn;

  const secondaryText =
    langChoice === 'both'
      ? primaryAppLang === 'bn'
        ? verse.textEn
        : verse.textBn
      : '';

  // Dynamic font sizing to ensure zero clipping even on longer verses
  const maxWidth = 860;
  let mainFontSize = primaryText.length > 180 ? 34 : primaryText.length > 110 ? 40 : 46;
  ctx.font = `500 ${mainFontSize}px "Noto Serif Bengali", Georgia, serif`;
  let primaryLines = wrapCanvasText(ctx, `“${primaryText}”`, maxWidth);
  while (primaryLines.length > 9 && mainFontSize > 26) {
    mainFontSize -= 3;
    ctx.font = `500 ${mainFontSize}px "Noto Serif Bengali", Georgia, serif`;
    primaryLines = wrapCanvasText(ctx, `“${primaryText}”`, maxWidth);
  }

  let secondaryLines: string[] = [];
  let secFontSize = 28;
  if (secondaryText) {
    secFontSize = secondaryText.length > 180 ? 22 : 26;
    ctx.font = `400 ${secFontSize}px "Noto Sans Bengali", system-ui, sans-serif`;
    secondaryLines = wrapCanvasText(ctx, secondaryText, maxWidth).slice(0, 7);
  }

  const mainLineHeight = Math.round(mainFontSize * 1.48);
  const secLineHeight = Math.round(secFontSize * 1.45);
  const totalHeight =
    primaryLines.length * mainLineHeight +
    (secondaryLines.length > 0 ? 36 + secondaryLines.length * secLineHeight : 0);

  const centerAreaTop = 230;
  const centerAreaBottom = 890;
  let y = Math.max(
    centerAreaTop + mainFontSize,
    Math.round((centerAreaTop + centerAreaBottom - totalHeight) / 2) + mainFontSize
  );

  // Draw primary verse lines
  ctx.fillStyle = mainTextColor;
  ctx.font = `500 ${mainFontSize}px "Noto Serif Bengali", Georgia, serif`;
  for (const line of primaryLines) {
    ctx.fillText(line, 540, y);
    y += mainLineHeight;
  }

  // Draw secondary translation lines
  if (secondaryLines.length > 0) {
    y += 28;
    ctx.fillStyle = mutedTextColor;
    ctx.font = `400 ${secFontSize}px "Noto Sans Bengali", system-ui, sans-serif`;
    for (const line of secondaryLines) {
      ctx.fillText(line, 540, y);
      y += secLineHeight;
    }
  }

  // Footer branding
  ctx.fillStyle = mutedTextColor;
  ctx.font = '600 24px system-ui, sans-serif';
  const footerText = verse.versionLabel
    ? `${verse.versionLabel} · Holy Bible`
    : 'Holy Bible · পবিত্র বাইবেল';
  ctx.fillText(footerText, 540, 965);

  return canvas.toDataURL('image/png');
}

export const VerseShareModal: React.FC<VerseShareModalProps> = ({ verse, onClose }) => {
  const { lang, t } = useApp();
  const [shareLang, setShareLang] = useState<ShareLangChoice>('both');
  const [cardStyle, setCardStyle] = useState<CardStyleChoice>('plum');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);
  const msgTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!verse) return;
    const url = renderVerseCardToDataUrl(verse, shareLang, cardStyle, lang);
    setCardPreviewUrl(url);
  }, [verse, shareLang, cardStyle, lang]);

  useEffect(() => {
    if (!verse) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [verse, onClose]);

  if (!verse) return null;

  const showFeedback = (msg: string) => {
    setStatusMsg(msg);
    if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current);
    msgTimerRef.current = window.setTimeout(() => setStatusMsg(null), 3500);
  };

  const buildShareText = (): string => {
    const versionSuffix = verse.versionLabel ? ` (${verse.versionLabel})` : '';
    const header = `📖 ${verse.reference}${versionSuffix}`;
    if (shareLang === 'bn') {
      return `${header}\n\n“${verse.textBn}”`;
    }
    if (shareLang === 'en') {
      return `${header}\n\n“${verse.textEn}”`;
    }
    return lang === 'bn'
      ? `${header}\n\n“${verse.textBn}”\n\n"${verse.textEn}"`
      : `${header}\n\n“${verse.textEn}”\n\n"${verse.textBn}"`;
  };

  const formattedText = buildShareText();
  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://biblequizmaster.app';
  const fullPayload = `${formattedText}\n\n${appUrl}`;

  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(fullPayload)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    appUrl
  )}&quote=${encodeURIComponent(formattedText)}`;

  const copyVerseText = async (customToast?: string) => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
      showFeedback(
        customToast ?? t('Verse copied to clipboard!', 'পবিত্র পদটি কপি করা হয়েছে!')
      );
    } catch {
      showFeedback(formattedText);
    }
  };

  const downloadInstagramCard = async (andShareNative = false) => {
    const dataUrl =
      cardPreviewUrl ?? renderVerseCardToDataUrl(verse, shareLang, cardStyle, lang);
    if (!dataUrl) return;

    await copyVerseText(
      t(
        'Verse image downloaded & caption copied for Instagram!',
        'Instagram-এর জন্য পদ কার্ড ডাউনলোড ও লেখা কপি হয়েছে!'
      )
    );

    const safeFileName = `verse-${verse.reference.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;

    if (andShareNative && typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], safeFileName, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: verse.reference,
            text: formattedText,
            files: [file],
          });
          return;
        }
      } catch {
        // Fallback to direct image download below
      }
    }

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = safeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: verse.reference,
          text: formattedText,
          url: appUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported; fallback to clipboard copy
      }
    }
    await copyVerseText();
  };

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-verse-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-[#E6E1D6] rounded-2xl overflow-hidden shadow-xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6E1D6] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#5B21B6]">
              {t('Share Scripture Verse', 'পবিত্র পদ শেয়ার করুন')}
            </p>
            <h2 id="share-verse-title" className="font-display text-xl font-semibold text-[#1C1329]">
              {verse.reference}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close share modal', 'বন্ধ করুন')}
            className="p-2 rounded-lg text-[#5D556B] hover:text-[#1C1329] hover:bg-[#FAF9F6] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Options Row: Language + Card Theme */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#5D556B]">
                {t('Language:', 'ভাষা:')}
              </span>
              <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg">
                {([
                  { id: 'both', en: 'Both', bn: 'উভয়' },
                  { id: 'bn', en: 'বাংলা', bn: 'বাংলা' },
                  { id: 'en', en: 'English', bn: 'English' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setShareLang(opt.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      shareLang === opt.id
                        ? 'bg-white text-[#5B21B6] shadow-xs'
                        : 'text-[#5D556B] hover:text-[#1C1329]'
                    }`}
                  >
                    {t(opt.en, opt.bn)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#5D556B]">
                {t('Card Style:', 'কার্ড ডিজাইন:')}
              </span>
              <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg">
                {([
                  { id: 'plum', en: 'Royal', bn: 'বেগুনি' },
                  { id: 'ivory', en: 'Ivory', bn: 'সাদা' },
                  { id: 'midnight', en: 'Night', bn: 'রাত' },
                ] as const).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setCardStyle(st.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      cardStyle === st.id
                        ? 'bg-white text-[#1C1329] shadow-xs'
                        : 'text-[#5D556B] hover:text-[#1C1329]'
                    }`}
                  >
                    {t(st.en, st.bn)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Preview: Text + Instagram Card Thumbnail */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[#FAF9F6] border border-[#E6E1D6] rounded-xl p-4">
            {cardPreviewUrl && (
              <div className="sm:col-span-4 flex justify-center">
                <img
                  src={cardPreviewUrl}
                  alt={verse.reference}
                  className="w-40 h-40 sm:w-full sm:h-auto aspect-square object-cover rounded-xl border border-[#DDD6FE]"
                />
              </div>
            )}
            <div className="sm:col-span-8 space-y-2">
              <p className="text-xs font-mono-tabular font-semibold text-[#5B21B6]">
                {verse.reference} {verse.versionLabel ? `· ${verse.versionLabel}` : ''}
              </p>
              {shareLang !== 'en' && (
                <p className="text-sm text-[#1C1329] leading-relaxed">{verse.textBn}</p>
              )}
              {shareLang !== 'bn' && (
                <p className="text-xs text-[#5D556B] leading-relaxed">{verse.textEn}</p>
              )}
            </div>
          </div>

          {statusMsg && (
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs font-medium text-[#15803D] flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Social Media Buttons Grid */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#5D556B]">
              {t('Share directly to Social Media', 'সরাসরি সোশ্যাল মিডিয়ায় শেয়ার করুন')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* WhatsApp */}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl bg-[#15803D] hover:bg-[#166534] text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              {/* Facebook */}
              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  copyVerseText(
                    t(
                      'Verse copied! Paste it into your Facebook post if needed.',
                      'পবিত্র পদ কপি হয়েছে! প্রয়োজনে Facebook পোস্টে পেস্ট করুন।'
                    )
                  )
                }
                className="inline-flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Share2 className="w-4 h-4" />
                  <span>Facebook</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              {/* Messenger */}
              <a
                href="https://www.messenger.com/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  copyVerseText(
                    t(
                      'Verse copied! Paste it inside Messenger chat.',
                      'পবিত্র পদ কপি হয়েছে! এখন Messenger চ্যাটে পেস্ট করুন।'
                    )
                  )
                }
                className="inline-flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Send className="w-4 h-4" />
                  <span>Messenger</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              {/* Instagram (Download Card PNG + Copy Caption / Native Share) */}
              <button
                type="button"
                onClick={() => downloadInstagramCard(true)}
                className="inline-flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl bg-[#BE185D] hover:bg-[#9D174D] text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Instagram className="w-4 h-4" />
                  <span>
                    {t('Instagram Card', 'Instagram কার্ড')}
                  </span>
                </span>
                <Download className="w-4 h-4 opacity-90" />
              </button>
            </div>

            {/* Bottom Utility Row: Copy Text, Open Instagram Web, Native System Share */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => copyVerseText()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D4CEC2] bg-[#FAF9F6] hover:bg-[#EFECE6] text-[#1C1329] rounded-lg cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? t('Copied', 'কপি হয়েছে') : t('Copy Verse Text', 'পবিত্র পদ কপি করুন')}
              </button>

              <button
                type="button"
                onClick={() => downloadInstagramCard(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D4CEC2] bg-[#FAF9F6] hover:bg-[#EFECE6] text-[#1C1329] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#BE185D]" />
                {t('Save Image PNG', 'ছবি সেভ (PNG)')}
              </button>

              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  copyVerseText(
                    t(
                      'Caption copied! Upload your saved card image on Instagram.',
                      'লেখা কপি হয়েছে! সেভ করা ছবি Instagram-এ আপলোড করুন।'
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D4CEC2] bg-[#FAF9F6] hover:bg-[#EFECE6] text-[#1C1329] rounded-lg"
              >
                <Instagram className="w-3.5 h-3.5 text-[#BE185D]" />
                {t('Open Instagram', 'Instagram খুলুন')}
                <ExternalLink className="w-3 h-3 text-[#5D556B]" />
              </a>

              {supportsNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#DDD6FE] bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#5B21B6] rounded-lg cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {t('More Apps', 'অন্যান্য অ্যাপ')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
