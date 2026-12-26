"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { AppLang } from "@/lib/types";

interface LanguageContextValue {
  lang: AppLang;
  setLang: (l: AppLang) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "ta",
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>("ta");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("padi-lang");
      if (saved === "en" || saved === "ta") {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = (next: AppLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem("padi-lang", next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === "ta" ? "en" : "ta");

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

