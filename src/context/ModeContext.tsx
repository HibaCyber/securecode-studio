import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_CHECKLIST, SAMPLE_PROJECTS } from '@/src/data/mockData';
import type { ChecklistItem, CodeLanguage, SecurityMode } from '@/src/types/security';

interface ModeContextValue {
  mode: SecurityMode;
  setMode: (mode: SecurityMode) => void;
  toggleMode: () => void;
  selectedSampleId: string;
  setSelectedSampleId: (id: string) => void;
  draftCode: string | null;
  setDraftCode: (code: string | null) => void;
  draftLanguage: CodeLanguage;
  setDraftLanguage: (lang: CodeLanguage) => void;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  checklist: ChecklistItem[];
  completeChecklistItem: (id: string) => void;
  scansLeft: number;
  decrementScansLeft: () => void;
  quotaBannerDismissed: boolean;
  dismissQuotaBanner: () => void;
  getStartedDismissed: boolean;
  dismissGetStarted: () => void;
  workspaceName: string;
  setWorkspaceName: (name: string) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
}

const ModeContext = createContext<ModeContextValue | null>(null);

const MODE_STORAGE_KEY = 'securecode-mode';
const FAVORITES_STORAGE_KEY = 'securecode-favorites';

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<SecurityMode>(() => {
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY);
      return saved === 'offensive' ? 'offensive' : 'defensive';
    } catch {
      return 'defensive';
    }
  });

  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_PROJECTS[0].id);
  const [draftCode, setDraftCode] = useState<string | null>(null);
  const [draftLanguage, setDraftLanguage] = useState<CodeLanguage>('Python');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    INITIAL_CHECKLIST.map((item) =>
      item.id === 'chk-offensive' && mode === 'offensive' ? { ...item, completed: true } : item
    )
  );
  const [scansLeft, setScansLeft] = useState<number>(3);
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState<boolean>(false);
  const [getStartedDismissed, setGetStartedDismissed] = useState<boolean>(false);
  const [workspaceName, setWorkspaceName] = useState<string>('SecureCode Lab');
  const [commandOpen, setCommandOpen] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', mode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    if (mode === 'offensive') {
      setChecklist((prev) =>
        prev.map((item) => (item.id === 'chk-offensive' ? { ...item, completed: true } : item))
      );
    }
  }, [mode]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setMode = (next: SecurityMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'defensive' ? 'offensive' : 'defensive'));

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const completeChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: true } : item))
    );
  };

  const decrementScansLeft = () => {
    setScansLeft((prev) => Math.max(0, prev - 1));
  };

  return (
    <ModeContext.Provider
      value={{
        mode,
        setMode,
        toggleMode,
        selectedSampleId,
        setSelectedSampleId,
        draftCode,
        setDraftCode,
        draftLanguage,
        setDraftLanguage,
        favorites,
        toggleFavorite,
        checklist,
        completeChecklistItem,
        scansLeft,
        decrementScansLeft,
        quotaBannerDismissed,
        dismissQuotaBanner: () => setQuotaBannerDismissed(true),
        getStartedDismissed,
        dismissGetStarted: () => setGetStartedDismissed(true),
        workspaceName,
        setWorkspaceName,
        commandOpen,
        setCommandOpen,
      }}
    >
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error('useMode must be used inside ModeProvider');
  return ctx;
}
