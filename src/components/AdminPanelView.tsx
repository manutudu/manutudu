import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Sparkles, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { BibleVersionItem } from '../types/index.ts';

interface AdminStats {
  totalUsers: number;
  totalBooks: number;
  totalChapters: number;
  totalStories: number;
  totalQuestions: number;
  totalQuizAttempts: number;
  certificatesIssued: number;
  draftQuestionsPendingReview: number;
}

interface AdminQuestion {
  id: number;
  difficulty: string;
  questionEn: string;
  questionBn: string;
  bibleReference: string;
  correctOption: string;
  publishStatus: 'draft' | 'review' | 'approved' | 'published';
  isAiGenerated: boolean;
  isKids: boolean;
}

interface AdminLevel {
  id: number;
  stageId: number;
  levelNumber: number;
  questionCount: number;
  difficulty: string;
  passingPercentage: string;
  isPublished: boolean;
  titleEn: string;
}

interface AdminCert {
  id: number;
  certificateId: string;
  userName: string;
  testamentCode: string;
  stageNameEn: string;
  finalPercentage: string;
  isRevoked: boolean;
  revokedReason: string;
}

interface AdminUserRow {
  id: number;
  email: string;
  displayName: string;
  role: string;
}

interface AuditLogRow {
  id: number;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  detailsJson: string;
  createdAt: string;
}

export const AdminPanelView: React.FC = () => {
  const { apiFetch, t, isAdmin, dbUser, refreshVersions } = useApp();

  const [section, setSection] = useState<
    'overview' | 'questions' | 'levels' | 'versions' | 'certificates' | 'users' | 'audit'
  >('overview');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [levels, setLevels] = useState<AdminLevel[]>([]);
  const [versionsList, setVersionsList] = useState<BibleVersionItem[]>([]);
  const [certs, setCerts] = useState<AdminCert[]>([]);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newVer, setNewVer] = useState({
    code: '',
    nameEn: '',
    nameBn: '',
    language: 'bilingual',
    licenseInfo: 'Public Domain',
  });

  // New Question Form
  const [showNewQ, setShowNewQ] = useState(false);
  const [qForm, setQForm] = useState({
    testamentId: '1',
    difficulty: 'beginner',
    questionEn: '',
    questionBn: '',
    optionAEn: '',
    optionABn: '',
    optionBEn: '',
    optionBBn: '',
    optionCEn: '',
    optionCBn: '',
    optionDEn: '',
    optionDBn: '',
    correctOption: 'A',
    explanationEn: '',
    explanationBn: '',
    bibleReference: '',
    isKids: false,
  });

  // AI Draft Generator
  const [aiBook, setAiBook] = useState('Genesis');
  const [aiChapter, setAiChapter] = useState('1');
  const [aiDiff, setAiDiff] = useState('beginner');
  const [aiTestament, setAiTestament] = useState('OT');
  const [aiLoading, setAiLoading] = useState(false);

  // JSON Import
  const [importJsonText, setImportJsonText] = useState('');
  const [showImport, setShowImport] = useState(false);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [dash, qs, lvls, vers, cs, us, aud] = await Promise.all([
        apiFetch<AdminStats>('/api/admin/dashboard'),
        apiFetch<AdminQuestion[]>('/api/admin/questions'),
        apiFetch<{ levels: AdminLevel[] }>('/api/admin/levels'),
        apiFetch<BibleVersionItem[]>('/api/admin/translations'),
        apiFetch<AdminCert[]>('/api/admin/certificates'),
        apiFetch<AdminUserRow[]>('/api/admin/users'),
        apiFetch<AuditLogRow[]>('/api/admin/audit-logs'),
      ]);
      setStats(dash);
      setQuestions(qs);
      setLevels(lvls.levels);
      setVersionsList(vers);
      setCerts(cs);
      setUsersList(us);
      setLogs(aud);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin data');
    }
  }, [apiFetch, isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white border border-[#E6E1D6] rounded-2xl p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#1C1329]">
            {t('Admin Access Restricted', 'অ্যাডমিন প্রবেশাধিকার সংরক্ষিত')}
          </h1>
          <p className="text-sm text-[#5D556B] mt-2">
            {t(
              'You need Super Admin, Content Admin, Quiz Editor, or Reviewer permissions to access this workspace.',
              'এই অংশে প্রবেশের জন্য অ্যাডমিন বা রিভিউয়ার অনুমতি প্রয়োজন।'
            )}
          </p>
        </div>
      </div>
    );
  }

  const createQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/questions', {
        method: 'POST',
        body: JSON.stringify({
          ...qForm,
          testamentId: Number(qForm.testamentId),
        }),
      });
      setShowNewQ(false);
      flash('Question saved as Draft for review.');
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create question');
    }
  };

  const updateWorkflow = async (id: number, publishStatus: string) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/questions/${id}/workflow`, {
        method: 'PATCH',
        body: JSON.stringify({ publishStatus }),
      });
      flash(`Question #${id} moved to ${publishStatus}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Workflow transition failed');
    }
  };

  const generateAiDrafts = async () => {
    setAiLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ drafts: AdminQuestion[] }>(
        '/api/admin/questions/ai-generate',
        {
          method: 'POST',
          body: JSON.stringify({
            bookName: aiBook,
            chapterNumber: Number(aiChapter) || undefined,
            difficulty: aiDiff,
            testamentCode: aiTestament,
            count: 3,
          }),
        }
      );
      flash(
        `Generated ${res.drafts.length} AI drafts. Review & approve before publishing.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI generation failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleBulkImport = async () => {
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(importJsonText);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions;
      const res = await apiFetch<{ inserted: number; skippedDuplicates: number }>(
        '/api/admin/questions/import',
        {
          method: 'POST',
          body: JSON.stringify({ questions: arr }),
        }
      );
      setShowImport(false);
      setImportJsonText('');
      flash(
        `Imported ${res.inserted} questions (${res.skippedDuplicates} duplicates skipped).`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON format');
    }
  };

  const updateLevelCount = async (lvl: AdminLevel, delta: number) => {
    const nextCount = Math.max(5, lvl.questionCount + delta);
    try {
      await apiFetch(`/api/admin/levels/${lvl.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ questionCount: nextCount }),
      });
      flash(`Level ${lvl.levelNumber} updated to ${nextCount} questions.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const toggleCertRevoke = async (cert: AdminCert) => {
    try {
      await apiFetch(`/api/admin/certificates/${cert.id}/revoke`, {
        method: 'POST',
        body: JSON.stringify({
          revoke: !cert.isRevoked,
          reason: !cert.isRevoked ? 'Revoked via Admin Console' : '',
        }),
      });
      flash(
        cert.isRevoked
          ? `Certificate ${cert.certificateId} restored.`
          : `Certificate ${cert.certificateId} revoked.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const updateUserRole = async (userId: number, role: string) => {
    try {
      await apiFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      flash(`User role updated to ${role}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Role update failed');
    }
  };

  const toggleVersionActive = async (v: BibleVersionItem) => {
    try {
      await apiFetch(`/api/admin/translations/${v.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !v.isActive }),
      });
      flash(`${v.nameEn} ${v.isActive ? 'disabled' : 'enabled'}.`);
      await Promise.all([loadAll(), refreshVersions()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Version update failed');
    }
  };

  const createVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiFetch('/api/admin/translations', {
        method: 'POST',
        body: JSON.stringify(newVer),
      });
      setNewVer({
        code: '',
        nameEn: '',
        nameBn: '',
        language: 'bilingual',
        licenseInfo: 'Public Domain',
      });
      flash('Bible version added.');
      await Promise.all([loadAll(), refreshVersions()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add Bible version');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8]">
            {t('Admin Console · Role:', 'অ্যাডমিন কনসোল · ভূমিকা:')} {dbUser?.role}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1329] mt-1">
            {t('Content & Quiz Management', 'কনটেন্ট ও কুইজ ব্যবস্থাপনা')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#DBEAFE] rounded-xl">
          {(
            [
              ['overview', t('Overview', 'ওভারভিউ')],
              ['questions', t('Questions & AI', 'প্রশ্ন ও AI')],
              ['levels', t('Levels', 'লেভেল')],
              ['versions', t('Versions', 'সংস্করণ')],
              ['certificates', t('Certificates', 'সার্টিফিকেট')],
              ['users', t('Users & Roles', 'ব্যবহারকারী')],
              ['audit', t('Audit Logs', 'অডিট লগ')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                section === id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#334155]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs font-medium text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {section === 'overview' && stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Total Users', stats.totalUsers],
            ['Bible Books', stats.totalBooks],
            ['Bible Chapters', stats.totalChapters],
            ['Bible Stories', stats.totalStories],
            ['Total Questions', stats.totalQuestions],
            ['Quiz Attempts', stats.totalQuizAttempts],
            ['Certificates Issued', stats.certificatesIssued],
            ['Drafts Pending Review', stats.draftQuestionsPendingReview],
          ].map(([label, val]) => (
            <div key={String(label)} className="bg-white border border-[#E6E1D6] rounded-xl p-5">
              <p className="text-xs text-[#5D556B]">{label}</p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#1C1329] mt-1">
                {val}
              </p>
            </div>
          ))}
        </div>
      )}

      {section === 'questions' && (
        <div className="space-y-6">
          {/* AI Draft Generator + Manual Create + JSON Import */}
          <div className="bg-white border border-[#E6E1D6] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#1C1329]">
                  {t('Question Authoring & Review Workflow', 'প্রশ্ন তৈরি ও অনুমোদন')}
                </h2>
                <p className="text-xs text-[#5D556B]">
                  {t(
                    'Workflow: Draft → Review → Approved → Published. AI-generated drafts always require human Reviewer/Admin approval.',
                    'প্রক্রিয়া: Draft → Review → Approved → Published। AI প্রশ্ন সরাসরি প্রকাশ হয় না।'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewQ((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#5B21B6] rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('New Question', 'নতুন প্রশ্ন')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowImport((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CEC2] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t('Import JSON', 'JSON ইমপোর্ট')}
                </button>
              </div>
            </div>

            {/* AI Draft Bar */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E1D6] flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#5D556B]">Testament</label>
                <select
                  value={aiTestament}
                  onChange={(e) => setAiTestament(e.target.value)}
                  className="mt-1 px-2.5 py-1.5 text-xs bg-white border border-[#D4CEC2] rounded-lg"
                >
                  <option value="OT">Old Testament</option>
                  <option value="NT">New Testament</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5D556B]">Book</label>
                <input
                  type="text"
                  value={aiBook}
                  onChange={(e) => setAiBook(e.target.value)}
                  className="mt-1 px-2.5 py-1.5 text-xs bg-white border border-[#D4CEC2] rounded-lg w-32"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5D556B]">Chapter</label>
                <input
                  type="text"
                  value={aiChapter}
                  onChange={(e) => setAiChapter(e.target.value)}
                  className="mt-1 px-2.5 py-1.5 text-xs bg-white border border-[#D4CEC2] rounded-lg w-20"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5D556B]">Difficulty</label>
                <select
                  value={aiDiff}
                  onChange={(e) => setAiDiff(e.target.value)}
                  className="mt-1 px-2.5 py-1.5 text-xs bg-white border border-[#D4CEC2] rounded-lg"
                >
                  <option value="beginner">Beginner</option>
                  <option value="medium">Medium</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={generateAiDrafts}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B45309] hover:bg-[#92400E] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiLoading ? 'Generating Drafts...' : 'Generate 3 Bilingual AI Drafts'}
              </button>
            </div>

            {showImport && (
              <div className="space-y-2 p-4 rounded-xl border border-[#D4CEC2]">
                <textarea
                  rows={4}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder='[{"questionEn":"...","questionBn":"...","optionAEn":"...","optionABn":"...","optionBEn":"...","optionBBn":"...","optionCEn":"...","optionCBn":"...","optionDEn":"...","optionDBn":"...","correctOption":"A","explanationEn":"...","explanationBn":"...","bibleReference":"Genesis 1:1"}]'
                  className="w-full p-2.5 text-xs font-mono-tabular border border-[#D4CEC2] rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="px-4 py-2 text-xs font-semibold bg-[#5B21B6] text-white rounded-lg cursor-pointer"
                >
                  Submit Bulk Import (Enters Review Queue)
                </button>
              </div>
            )}

            {showNewQ && (
              <form
                onSubmit={createQuestion}
                className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl border border-[#D4CEC2]"
              >
                <input
                  required
                  placeholder="English Question"
                  value={qForm.questionEn}
                  onChange={(e) => setQForm({ ...qForm, questionEn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Bengali Question (বাংলা প্রশ্ন)"
                  value={qForm.questionBn}
                  onChange={(e) => setQForm({ ...qForm, questionBn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option A (EN)"
                  value={qForm.optionAEn}
                  onChange={(e) => setQForm({ ...qForm, optionAEn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option A (BN)"
                  value={qForm.optionABn}
                  onChange={(e) => setQForm({ ...qForm, optionABn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option B (EN)"
                  value={qForm.optionBEn}
                  onChange={(e) => setQForm({ ...qForm, optionBEn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option B (BN)"
                  value={qForm.optionBBn}
                  onChange={(e) => setQForm({ ...qForm, optionBBn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option C (EN)"
                  value={qForm.optionCEn}
                  onChange={(e) => setQForm({ ...qForm, optionCEn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option C (BN)"
                  value={qForm.optionCBn}
                  onChange={(e) => setQForm({ ...qForm, optionCBn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option D (EN)"
                  value={qForm.optionDEn}
                  onChange={(e) => setQForm({ ...qForm, optionDEn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Option D (BN)"
                  value={qForm.optionDBn}
                  onChange={(e) => setQForm({ ...qForm, optionDBn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  required
                  placeholder="Bible Reference (e.g. John 3:16)"
                  value={qForm.bibleReference}
                  onChange={(e) => setQForm({ ...qForm, bibleReference: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <div className="flex gap-2">
                  <select
                    value={qForm.correctOption}
                    onChange={(e) => setQForm({ ...qForm, correctOption: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                  >
                    <option value="A">Correct: A</option>
                    <option value="B">Correct: B</option>
                    <option value="C">Correct: C</option>
                    <option value="D">Correct: D</option>
                  </select>
                  <select
                    value={qForm.difficulty}
                    onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="medium">Medium</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <input
                  placeholder="English Explanation"
                  value={qForm.explanationEn}
                  onChange={(e) => setQForm({ ...qForm, explanationEn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <input
                  placeholder="Bengali Explanation"
                  value={qForm.explanationBn}
                  onChange={(e) => setQForm({ ...qForm, explanationBn: e.target.value })}
                  className="px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
                />
                <button
                  type="submit"
                  className="md:col-span-2 py-2 text-xs font-semibold text-white bg-[#5B21B6] rounded-lg cursor-pointer"
                >
                  Save Question Draft
                </button>
              </form>
            )}
          </div>

          {/* Questions Table */}
          <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] border-b border-[#E6E1D6] text-[#5D556B]">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Question</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Difficulty</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E1D6]">
                {questions.map((q) => (
                  <tr key={q.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3 font-mono-tabular">#{q.id}</td>
                    <td className="px-4 py-3 max-w-md">
                      <p className="font-medium text-[#1C1329] truncate">{q.questionEn}</p>
                      <p className="text-[#5D556B] truncate">{q.questionBn}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap">
                      {q.bibleReference}
                    </td>
                    <td className="px-4 py-3 capitalize">{q.difficulty}</td>
                    <td className="px-4 py-3 font-semibold">
                      {q.publishStatus}
                      {q.isAiGenerated ? ' (AI)' : ''}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {q.publishStatus === 'draft' && (
                        <button
                          type="button"
                          onClick={() => updateWorkflow(q.id, 'review')}
                          className="px-2.5 py-1 border border-[#D4CEC2] rounded hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          Send to Review
                        </button>
                      )}
                      {q.publishStatus === 'review' && (
                        <button
                          type="button"
                          onClick={() => updateWorkflow(q.id, 'approved')}
                          className="px-2.5 py-1 border border-[#15803D] text-[#15803D] rounded cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {(q.publishStatus === 'approved' || q.publishStatus === 'review') && (
                        <button
                          type="button"
                          onClick={() => updateWorkflow(q.id, 'published')}
                          className="px-2.5 py-1 bg-[#5B21B6] text-white rounded cursor-pointer"
                        >
                          Publish
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'levels' && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] border-b border-[#E6E1D6] text-[#5D556B]">
              <tr>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Difficulty</th>
                <th className="px-4 py-3">Question Count</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3 text-right">Adjust Questions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E1D6]">
              {levels.slice(0, 45).map((lvl) => (
                <tr key={lvl.id}>
                  <td className="px-4 py-3 font-medium text-[#1C1329]">{lvl.titleEn}</td>
                  <td className="px-4 py-3 capitalize">{lvl.difficulty}</td>
                  <td className="px-4 py-3 font-mono-tabular font-semibold">{lvl.questionCount}</td>
                  <td className="px-4 py-3">{lvl.isPublished ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => updateLevelCount(lvl, -5)}
                      className="px-2 py-1 border border-[#D4CEC2] rounded cursor-pointer"
                    >
                      -5
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLevelCount(lvl, 5)}
                      className="px-2 py-1 border border-[#D4CEC2] rounded cursor-pointer"
                    >
                      +5
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === 'versions' && (
        <div className="space-y-6">
          <form
            onSubmit={createVersion}
            className="bg-white border border-[#E6E1D6] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-[#5D556B]">Code</label>
              <input
                required
                placeholder="e.g. CAREY"
                value={newVer.code}
                onChange={(e) => setNewVer({ ...newVer, code: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#5D556B]">English Name</label>
              <input
                required
                placeholder="Carey Bible Version"
                value={newVer.nameEn}
                onChange={(e) => setNewVer({ ...newVer, nameEn: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#5D556B]">Bengali Name</label>
              <input
                required
                placeholder="কেরি বাইবেল"
                value={newVer.nameBn}
                onChange={(e) => setNewVer({ ...newVer, nameBn: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#5D556B]">License</label>
              <input
                value={newVer.licenseInfo}
                onChange={(e) => setNewVer({ ...newVer, licenseInfo: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-xs border border-[#D4CEC2] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg cursor-pointer"
            >
              + {t('Add Bible Version', 'সংস্করণ যোগ করুন')}
            </button>
          </form>

          <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] border-b border-[#E6E1D6] text-[#5D556B]">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">English Name</th>
                  <th className="px-4 py-3">Bengali Name</th>
                  <th className="px-4 py-3">License</th>
                  <th className="px-4 py-3">Verses</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E1D6]">
                {versionsList.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3 font-mono-tabular font-semibold">{v.code}</td>
                    <td className="px-4 py-3 font-medium text-[#1C1329]">{v.nameEn}</td>
                    <td className="px-4 py-3">{v.nameBn}</td>
                    <td className="px-4 py-3 text-[#5D556B]">{v.licenseInfo}</td>
                    <td className="px-4 py-3 font-mono-tabular">{v.verseCount ?? 0}</td>
                    <td className="px-4 py-3">{v.isActive ? 'Active' : 'Disabled'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleVersionActive(v)}
                        className="px-3 py-1 border border-[#D4CEC2] rounded cursor-pointer"
                      >
                        {v.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'certificates' && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] border-b border-[#E6E1D6] text-[#5D556B]">
              <tr>
                <th className="px-4 py-3">Certificate ID</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Track / Stage</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E1D6]">
              {certs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#5D556B]">
                    No certificates issued yet.
                  </td>
                </tr>
              ) : (
                certs.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono-tabular">{c.certificateId}</td>
                    <td className="px-4 py-3 font-medium">{c.userName}</td>
                    <td className="px-4 py-3">
                      {c.testamentCode} · {c.stageNameEn}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular">{c.finalPercentage}%</td>
                    <td className="px-4 py-3">
                      {c.isRevoked ? 'Revoked' : 'Valid'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleCertRevoke(c)}
                        className="px-3 py-1 border border-[#D4CEC2] rounded cursor-pointer"
                      >
                        {c.isRevoked ? 'Restore' : 'Revoke'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {section === 'users' && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] border-b border-[#E6E1D6] text-[#5D556B]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E1D6]">
              {usersList.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-mono-tabular">#{u.id}</td>
                  <td className="px-4 py-3 font-medium">{u.displayName}</td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={dbUser?.role !== 'super_admin'}
                      onChange={(e) => updateUserRole(u.id, e.target.value)}
                      className="px-2 py-1 border border-[#D4CEC2] rounded bg-white"
                    >
                      <option value="user">User</option>
                      <option value="reviewer">Reviewer</option>
                      <option value="quiz_editor">Quiz Editor</option>
                      <option value="content_admin">Content Admin</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === 'audit' && (
        <div className="bg-white border border-[#E6E1D6] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] border-b border-[#E6E1D6] text-[#5D556B]">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E1D6]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 whitespace-nowrap font-mono-tabular">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">{l.actorEmail}</td>
                  <td className="px-4 py-3 font-semibold">{l.action}</td>
                  <td className="px-4 py-3 font-mono-tabular">
                    {l.targetType}:{l.targetId}
                  </td>
                  <td className="px-4 py-3 text-[#5D556B] max-w-xs truncate">
                    {l.detailsJson}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
