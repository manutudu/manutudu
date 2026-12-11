import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { TopNav } from './components/TopNav.tsx';
import { HomeView } from './components/HomeView.tsx';
import { BibleExplorerView } from './components/BibleExplorerView.tsx';
import { LearningTracksView } from './components/LearningTracksView.tsx';
import { QuizEngineView } from './components/QuizEngineView.tsx';
import { KidsModeView } from './components/KidsModeView.tsx';
import { TopicSearchView } from './components/TopicSearchView.tsx';
import { CertificatesView } from './components/CertificatesView.tsx';
import { ProgressProfileView } from './components/ProgressProfileView.tsx';
import { AdminPanelView } from './components/AdminPanelView.tsx';

const MainShell: React.FC = () => {
  const { activeView, activeQuiz, setActiveView, openReadOnlyBible, t } = useApp();

  const footerHighlights = [
    { en: 'Bilingual (বাংলা + English)', bn: 'দ্বিভাষিক (বাংলা + English)' },
    { en: '39 OT Books + 27 NT Books', bn: '৩৯ পুরাতন + ২৭ নতুন নিয়ম বই' },
    { en: '3 Levels per Section', bn: 'প্রতি বিভাগে ৩টি ধাপ' },
    { en: 'Kids Mode (5+)', bn: 'শিশু মোড (৫+)' },
    { en: 'Topic-wise Search', bn: 'বিষয়ভিত্তিক অনুসন্ধান' },
    { en: 'Certificates & Rewards', bn: 'সার্টিফিকেট ও পুরস্কার' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#F4F3FC] via-[#F8F7FC] to-[#FAF9F6] text-[#1C1329] pb-16 md:pb-0">
      <TopNav />

      <main className="flex-1">
        {activeQuiz ? (
          <QuizEngineView />
        ) : (
          <>
            {activeView === 'home' && <HomeView />}
            {activeView === 'bible' && <BibleExplorerView />}
            {activeView === 'quiz' && <LearningTracksView />}
            {activeView === 'search' && <TopicSearchView />}
            {activeView === 'kids' && <KidsModeView />}
            {activeView === 'certificates' && <CertificatesView />}
            {activeView === 'verify' && <CertificatesView publicVerifyMode />}
            {activeView === 'profile' && <ProgressProfileView />}
            {activeView === 'admin' && <AdminPanelView />}
          </>
        )}
      </main>

      <footer className="no-print mt-14 bg-gradient-to-r from-[#3B1F6E] via-[#4C1D95] to-[#3B1F6E] text-white border-t border-[#5B21B6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
          <div className="flex flex-wrap items-center justify-center lg:justify-between gap-x-5 gap-y-2 pb-4 border-b border-white/15 text-xs font-medium text-white/95">
            {footerHighlights.map((item) => (
              <span key={item.en} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                <span>{t(item.en, item.bn)}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-white/80">
            <span>
              Bible Quiz Master ·{' '}
              {t(
                'Learn the Bible. Test Your Knowledge. Grow in Faith.',
                'বাইবেল শিখুন। জ্ঞান যাচাই করুন। বিশ্বাসে বৃদ্ধি পান।'
              )}
            </span>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => openReadOnlyBible()}
                className="hover:text-[#FACC15] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('Read Bible Only', 'শুধুমাত্র বাইবেল পড়ুন')}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('bible')}
                className="hover:text-[#FACC15] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('66 Books', '৬৬টি বই')}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('kids')}
                className="hover:text-[#FACC15] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('Kids Mode', 'শিশু মোড')}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('verify')}
                className="hover:text-[#FACC15] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('Verify Certificate', 'সার্টিফিকেট যাচাই')}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
