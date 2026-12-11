import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Award, CheckCircle2, Printer, Search, Share2, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { CertificateItem } from '../types/index.ts';

export const CertificatesView: React.FC<{ publicVerifyMode?: boolean }> = ({
  publicVerifyMode = false,
}) => {
  const {
    apiFetch,
    t,
    firebaseUser,
    signInWithGoogle,
    verifyCertCode,
    setVerifyCertCode,
    setActiveView,
  } = useApp();

  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Verification lookup
  const [lookupId, setLookupId] = useState(verifyCertCode || '');
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    certificate?: CertificateItem;
    error?: string;
  } | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    if (publicVerifyMode && verifyCertCode) {
      runVerification(verifyCertCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicVerifyMode, verifyCertCode]);

  useEffect(() => {
    if (!firebaseUser || publicVerifyMode) return;
    setLoading(true);
    apiFetch<CertificateItem[]>('/api/certificates')
      .then((rows) => {
        setCerts(rows);
        if (rows[0]) setSelectedCert(rows[0]);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [apiFetch, firebaseUser, publicVerifyMode]);

  const activeCert = publicVerifyMode ? verifyResult?.certificate ?? null : selectedCert;

  useEffect(() => {
    if (!activeCert) {
      setQrDataUrl('');
      return;
    }
    const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(
      activeCert.certificateId
    )}`;
    QRCode.toDataURL(verifyUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#1C1329', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [activeCert]);

  const runVerification = async (idToCheck: string) => {
    const clean = idToCheck.trim();
    if (!clean) return;
    setLoading(true);
    setVerifyResult(null);
    try {
      const res = await fetch(`/api/certificates/verify/${encodeURIComponent(clean)}`);
      const data = await res.json();
      setVerifyResult(data);
    } catch {
      setVerifyResult({ valid: false, error: 'Verification request failed.' });
    } finally {
      setLoading(false);
    }
  };

  const handleShareCert = async (cert: CertificateItem) => {
    const url = `${window.location.origin}/?verify=${encodeURIComponent(cert.certificateId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="no-print bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#B45309]">
            {t('Server-Verified Achievement Registry', 'সার্ভার-যাচাইকৃত অর্জন ও সার্টিফিকেট')}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1329] mt-1">
            {publicVerifyMode
              ? t('Certificate Verification', 'সার্টিফিকেট যাচাই')
              : t('My Certificates & Verification', 'আমার সার্টিফিকেটসমূহ')}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            if (publicVerifyMode) {
              setVerifyCertCode('');
              setActiveView('certificates');
            } else {
              setActiveView('verify');
            }
          }}
          className="px-4 py-2.5 text-xs font-semibold border border-[#F59E0B] text-[#92400E] bg-white rounded-xl hover:bg-[#FEF3C7] cursor-pointer"
        >
          {publicVerifyMode
            ? t('Back to My Certificates', 'আমার সার্টিফিকেটে ফিরুন')
            : t('Verify a Certificate ID', 'সার্টিফিকেট যাচাই করুন')}
        </button>
      </div>

      {/* Public Verification Search Box */}
      <div className="no-print bg-white border border-[#E6E1D6] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#1C1329]">
          {t('Public Certificate ID Verification', 'সার্টিফিকেট আইডি যাচাই')}
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runVerification(lookupId);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5D556B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="e.g. BQM-OT-BEG-A1B2C3D4"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono-tabular bg-[#FAF9F6] border border-[#D4CEC2] rounded-xl focus:outline-none focus:border-[#5B21B6]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-xl cursor-pointer whitespace-nowrap"
          >
            {t('Verify Certificate', 'যাচাই করুন')}
          </button>
        </form>

        {verifyResult && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-3 ${
              verifyResult.valid
                ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#15803D]'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {verifyResult.valid ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 shrink-0" />
            )}
            <div>
              {verifyResult.valid && verifyResult.certificate ? (
                <p>
                  <strong>{t('Authentic Certificate Verified', 'বৈধ সার্টিফিকেট নিশ্চিত হয়েছে')}</strong> —{' '}
                  {verifyResult.certificate.userName} ({verifyResult.certificate.finalPercentage}%)
                </p>
              ) : (
                <p>
                  {verifyResult.certificate?.isRevoked
                    ? `${t('Revoked:', 'বাতিলকৃত:')} ${verifyResult.certificate.revokedReason}`
                    : verifyResult.error || t('Invalid or unknown Certificate ID.', 'সার্টিফিকেট আইডি পাওয়া যায়নি।')}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Certificate Gallery (Logged-in User) */}
      {!publicVerifyMode && (
        <>
          {!firebaseUser ? (
            <div className="no-print bg-white border border-[#E6E1D6] rounded-2xl p-8 text-center space-y-4">
              <Award className="w-10 h-10 text-[#B45309] mx-auto" />
              <h2 className="text-lg font-semibold text-[#1C1329]">
                {t('Sign in to view your earned certificates', 'আপনার অর্জিত সার্টিফিকেট দেখতে সাইন ইন করুন')}
              </h2>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] rounded-xl cursor-pointer"
              >
                {t('Sign In with Google', 'Google দিয়ে সাইন ইন')}
              </button>
            </div>
          ) : loading ? (
            <div className="h-48 rounded-2xl bg-[#EFECE6] animate-pulse" />
          ) : certs.length === 0 ? (
            <div className="no-print bg-white border border-[#E6E1D6] rounded-2xl p-8 text-center space-y-3">
              <Award className="w-10 h-10 text-[#B45309] mx-auto" />
              <h2 className="text-lg font-semibold text-[#1C1329]">
                {t('No certificates issued yet', 'এখনও কোনো সার্টিফিকেট অর্জিত হয়নি')}
              </h2>
              <p className="text-sm text-[#5D556B] max-w-md mx-auto">
                {t(
                  'Complete all levels of a Beginner, Medium, or Advanced stage in either the Old or New Testament Learning Track to earn your official certificate.',
                  'পুরাতন বা নতুন নিয়মের Beginner, Medium বা Advanced ধাপের সব লেভেল সম্পন্ন করলে আপনার সার্টিফিকেট স্বয়ংক্রিয়ভাবে তৈরি হবে।'
                )}
              </p>
              <button
                type="button"
                onClick={() => setActiveView('quiz')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] rounded-xl cursor-pointer"
              >
                {t('Go to Learning Tracks', 'লার্নিং ট্র্যাকে যান')}
              </button>
            </div>
          ) : (
            <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {certs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCert(c)}
                  className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                    selectedCert?.id === c.id
                      ? 'bg-[#FFFDF7] border-[#B45309] ring-1 ring-[#B45309]'
                      : 'bg-white border-[#E6E1D6] hover:border-[#F59E0B]'
                  }`}
                >
                  <p className="text-xs font-mono-tabular text-[#B45309] font-semibold">
                    {c.certificateId}
                  </p>
                  <h3 className="text-base font-semibold text-[#1C1329] mt-1">
                    {c.testamentCode === 'OT'
                      ? t('Old Testament', 'পুরাতন নিয়ম')
                      : t('New Testament', 'নতুন নিয়ম')}{' '}
                    · {t(c.stageNameEn, c.stageNameBn)}
                  </h3>
                  <p className="text-xs text-[#5D556B] mt-2 tabular-nums">
                    {t('Score:', 'স্কোর:')} <strong>{c.finalPercentage}%</strong> ({c.correctAnswers}/{c.totalQuestions})
                  </p>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Certificate Layout Preview (Matching PRD §7.4) */}
      {activeCert && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => handleShareCert(activeCert)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#D4CEC2] bg-white rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#5B21B6]" />
              {shareCopied
                ? t('Verification Link Copied!', 'লিংক কপি হয়েছে!')
                : t('Share Verification Link', 'যাচাই লিংক শেয়ার করুন')}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {t('Download / Print PDF', 'PDF ডাউনলোড / প্রিন্ট')}
            </button>
          </div>

          <div className="print-only-cert bg-[#FFFEFA] border-2 border-[#B45309] rounded-2xl p-8 sm:p-12 shadow-sm">
            <div className="border border-[#E6D5A9] rounded-xl p-6 sm:p-10 space-y-8 text-center">
              <div className="flex flex-col items-center space-y-3">
                <img
                  src="/src/assets/images/certificate_crest_emblem_1796112714539.jpg"
                  alt="Bible Quiz Master Crest"
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-contain rounded-full border border-[#E6D5A9]"
                />
                <p className="text-xs font-semibold tracking-widest text-[#5B21B6]">
                  BIBLE QUIZ MASTER
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#1C1329]">
                  CERTIFICATE OF ACHIEVEMENT
                </h2>
              </div>

              {activeCert.isRevoked && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-300 text-red-800 text-sm font-semibold">
                  REVOKED: {activeCert.revokedReason}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-sm text-[#5D556B]">This certificate is proudly presented to</p>
                <p className="font-display text-3xl sm:text-4xl font-semibold text-[#5B21B6]">
                  {activeCert.userName}
                </p>
                <p className="text-sm text-[#5D556B] pt-2">For successfully completing</p>
                <p className="text-lg sm:text-xl font-semibold text-[#1C1329]">
                  {activeCert.stageNameEn.toUpperCase()} —{' '}
                  {activeCert.testamentCode === 'OT' ? 'OLD TESTAMENT' : 'NEW TESTAMENT'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto py-4 border-y border-[#E6E1D6] text-sm">
                <div>
                  <p className="text-xs text-[#5D556B]">Total Questions</p>
                  <p className="font-mono-tabular font-semibold text-[#1C1329] mt-0.5">
                    {activeCert.totalQuestions}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5D556B]">Correct Answers</p>
                  <p className="font-mono-tabular font-semibold text-[#15803D] mt-0.5">
                    {activeCert.correctAnswers}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5D556B]">Wrong Answers</p>
                  <p className="font-mono-tabular font-semibold text-[#1C1329] mt-0.5">
                    {activeCert.wrongAnswers}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5D556B]">Final Score</p>
                  <p className="font-mono-tabular font-bold text-[#B45309] mt-0.5">
                    {activeCert.finalPercentage}%
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-2 text-left">
                <div className="space-y-1 text-xs text-[#5D556B]">
                  <p>
                    <strong>Completion Date:</strong>{' '}
                    {new Date(activeCert.issuedAt).toLocaleDateString()}
                  </p>
                  <p className="font-mono-tabular">
                    <strong>Certificate ID:</strong> {activeCert.certificateId}
                  </p>
                  <p>
                    <strong>Issued by:</strong> Bible Quiz Master
                  </p>
                </div>

                {qrDataUrl && (
                  <div className="flex flex-col items-center gap-1">
                    <img
                      src={qrDataUrl}
                      alt={`QR verification for ${activeCert.certificateId}`}
                      className="w-24 h-24 border border-[#E6E1D6] rounded-lg bg-white p-1"
                    />
                    <span className="text-[10px] text-[#5D556B]">Scan to verify</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
