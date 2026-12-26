"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { AppLang } from "@/lib/types";

const STORAGE_KEY = "padi-voice-lang";

interface LanguageContextValue {
  /** UI text is always English (typed as AppLang so existing copy branches typecheck). */
  lang: AppLang;
  /** Spoken audio & AI reply language chosen by the user. */
  aiLang: AppLang;
  /** True until the user picks a reading/voice language on first visit. */
  needsChoice: boolean;
  setAiLang: (next: AppLang) => void;
  /** Kept as no-op for backward compatibility. */
  setLang: (l: AppLang) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  aiLang: "en",
  needsChoice: false,
  setAiLang: () => {},
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [aiLang, setAiLangState] = useState<AppLang>("en");
  const [needsChoice, setNeedsChoice] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "ta") {
        setAiLangState(saved);
        setNeedsChoice(false);
      } else {
        setNeedsChoice(true);
      }
    } catch {
      setNeedsChoice(false);
    }
  }, []);

  const setAiLang = (next: AppLang) => {
    setAiLangState(next);
    setNeedsChoice(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        lang: "en",
        aiLang,
        needsChoice,
        setAiLang,
        setLang: () => {},
        toggleLang: () => {},
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
