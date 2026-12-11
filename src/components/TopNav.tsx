import React from 'react';
import { BookOpen, Compass, Home, Search, User } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { AppView } from '../types/index.ts';

export const TopNav: React.FC = () => {
  const {
    activeView,
    setActiveView,
    t,
    firebaseUser,
    signInWithGoogle,
    authBusy,
  } = useApp();

  const navItems: Array<{ id: AppView; labelEn: string; labelBn: string; icon: React.ReactNode }> = [
    { id: 'home', labelEn: 'Home', labelBn: 'হোম', icon: <Home className="w-4 h-4" /> },
    { id: 'bible', labelEn: 'Bible', labelBn: 'বাইবেল', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'quiz', labelEn: 'Quiz', labelBn: 'কুইজ', icon: <Compass className="w-4 h-4" /> },
    { id: 'search', labelEn: 'Search', labelBn: 'অনুসন্ধান', icon: <Search className="w-4 h-4" /> },
    { id: 'profile', labelEn: 'Profile', labelBn: 'প্রোফাইল', icon: <User className="w-4 h-4" /> },
  ];

  return (
    <>
      <header className="no-print sticky top-0 z-30 bg-gradient-to-r from-[#3B1F6E] via-[#4C1D95] to-[#3B1F6E] text-white border-b border-[#5B21B6]/50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark (single text element, one line) */}
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#FDE047] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
          >
            Bible Quiz Master
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-white/85"
          >
            {navItems.map((item) => {
              const isActive =
                activeView === item.id ||
                (item.id === 'profile' &&
                  (activeView === 'certificates' || activeView === 'admin'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${
                    isActive
                      ? 'text-[#FDE047] border-[#FDE047]'
                      : 'border-transparent hover:text-white hover:border-white/40'
                  }`}
                >
                  {t(item.labelEn, item.labelBn)}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => setActiveView('quiz')}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1329] bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {t('Start Quiz', 'কুইজ শুরু করুন')}
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => signInWithGoogle()}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1329] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {authBusy ? t('Signing In...', 'প্রবেশ হচ্ছে...') : t('Sign In', 'সাইন ইন')}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (<= 15% height cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-[#E6E1D6] flex items-center justify-around px-2"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-w-[52px] min-h-[44px] text-[11px] font-medium whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#5B21B6]' : 'text-[#5D556B]'
              }`}
            >
              {item.icon}
              <span>{t(item.labelEn, item.labelBn)}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
