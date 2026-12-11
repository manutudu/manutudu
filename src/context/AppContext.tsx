import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type {
  ActiveQuizSession,
  AppView,
  BibleVersionItem,
  DbUser,
  Language,
  UserProfile,
} from '../types/index.ts';

interface AppContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  dbUser: DbUser | null;
  profile: UserProfile | null;
  lang: Language;
  setLang: (l: Language) => void;
  t: (en: string, bn: string) => string;
  bibleVersions: BibleVersionItem[];
  selectedVersionCode: string;
  setSelectedVersionCode: (code: string) => void;
  refreshVersions: () => Promise<void>;
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  verifyCertCode: string;
  setVerifyCertCode: (code: string) => void;
  activeQuiz: ActiveQuizSession | null;
  setActiveQuiz: (session: ActiveQuizSession | null) => void;
  pendingBibleTarget: { bookId: number; chapterNumber: number } | null;
  clearPendingBibleTarget: () => void;
  openChapterInBible: (bookId: number, chapterNumber: number) => void;
  bibleReadOnlyMode: boolean;
  setBibleReadOnlyMode: (enabled: boolean) => void;
  openReadOnlyBible: (versionCode?: string) => void;
  authBusy: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  isAdmin: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [lang, setLangState] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('bqm_lang') : null;
    return saved === 'bn' ? 'bn' : 'en';
  });
  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('verify')) return 'verify';
    }
    return 'home';
  });
  const [verifyCertCode, setVerifyCertCode] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('verify') || '';
    }
    return '';
  });
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizSession | null>(null);
  const [pendingBibleTarget, setPendingBibleTarget] = useState<{
    bookId: number;
    chapterNumber: number;
  } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bibleVersions, setBibleVersions] = useState<BibleVersionItem[]>([]);
  const [selectedVersionCode, setSelectedVersionState] = useState<string>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('bqm_version') : null;
    return saved || 'CAREY';
  });
  const [bibleReadOnlyMode, setBibleReadOnlyState] = useState<boolean>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('bqm_read_only_bible') : null;
    return saved === 'true';
  });

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init?: RequestInit): Promise<T> => {
      const headers = new Headers(init?.headers || {});
      if (!headers.has('Content-Type') && init?.body) {
        headers.set('Content-Type', 'application/json');
      }
      const currentUser = auth.currentUser;
      if (currentUser) {
        const token = await currentUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setDbUser(null);
      setProfile(null);
      return;
    }
    try {
      const res = await apiFetch<{ user: DbUser; profile: UserProfile | null }>(
        '/api/auth/profile'
      );
      setDbUser(res.user);
      setProfile(res.profile);
      if (res.user?.preferredLanguage === 'bn' || res.user?.preferredLanguage === 'en') {
        setLangState(res.user.preferredLanguage);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  }, [apiFetch]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      if (u) {
        await refreshProfile();
      } else {
        setDbUser(null);
        setProfile(null);
      }
    });
    return () => unsub();
  }, [refreshProfile]);

  const refreshVersions = useCallback(async () => {
    try {
      const list = await apiFetch<BibleVersionItem[]>('/api/versions');
      setBibleVersions(list);
      if (list.length > 0 && !list.some((v) => v.code === selectedVersionCode)) {
        const fallback = list.find((v) => v.code === 'CAREY') ?? list[0];
        setSelectedVersionState(fallback.code);
      }
    } catch {
      // ignore initial offline/load error
    }
  }, [apiFetch, selectedVersionCode]);

  useEffect(() => {
    refreshVersions();
  }, [refreshVersions]);

  const setSelectedVersionCode = useCallback((code: string) => {
    setSelectedVersionState(code);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('bqm_version', code);
    }
  }, []);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('bqm_lang', next);
      }
      if (auth.currentUser) {
        apiFetch('/api/auth/profile', {
          method: 'PUT',
          body: JSON.stringify({ preferredLanguage: next }),
        }).catch(() => {});
      }
    },
    [apiFetch]
  );

  const t = useCallback(
    (en: string, bn: string) => (lang === 'bn' ? bn : en),
    [lang]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await refreshProfile();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, [refreshProfile]);

  const logOut = useCallback(async () => {
    await signOut(auth);
    setDbUser(null);
    setProfile(null);
    setActiveQuiz(null);
  }, []);

  const openChapterInBible = useCallback((bookId: number, chapterNumber: number) => {
    setPendingBibleTarget({ bookId, chapterNumber });
    setActiveQuiz(null);
    setActiveView('bible');
  }, []);

  const clearPendingBibleTarget = useCallback(() => {
    setPendingBibleTarget(null);
  }, []);

  const setBibleReadOnlyMode = useCallback((enabled: boolean) => {
    setBibleReadOnlyState(enabled);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('bqm_read_only_bible', String(enabled));
    }
  }, []);

  const openReadOnlyBible = useCallback(
    (versionCode?: string) => {
      if (versionCode) {
        setSelectedVersionCode(versionCode);
      }
      setBibleReadOnlyMode(true);
      setActiveQuiz(null);
      setActiveView('bible');
    },
    [setBibleReadOnlyMode, setSelectedVersionCode]
  );

  const isAdmin = Boolean(
    dbUser &&
      ['super_admin', 'content_admin', 'quiz_editor', 'reviewer'].includes(dbUser.role)
  );

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        authReady,
        dbUser,
        profile,
        lang,
        setLang,
        t,
        bibleVersions,
        selectedVersionCode,
        setSelectedVersionCode,
        refreshVersions,
        activeView,
        setActiveView,
        verifyCertCode,
        setVerifyCertCode,
        activeQuiz,
        setActiveQuiz,
        pendingBibleTarget,
        clearPendingBibleTarget,
        openChapterInBible,
        bibleReadOnlyMode,
        setBibleReadOnlyMode,
        openReadOnlyBible,
        authBusy,
        authError,
        signInWithGoogle,
        logOut,
        refreshProfile,
        apiFetch,
        isAdmin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
