"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { AppLang } from "@/lib/types";
import { normalizeVoiceLang, type VoiceLangCode } from "@/lib/languages";
import { getUI, type UIStrings } from "@/lib/i18n";

const STORAGE_KEY = "shutterlog-voice-lang";

interface LanguageContextValue {
  /** Legacy shorthand ("ta" when Tamil, else "en") kept for backward compatibility. */
  lang: AppLang;
  /** User-selected language powering the entire app UI, Happy Note, AI replies, STT, and Bulbul TTS. */
  voiceLang: VoiceLangCode;
  /** Full translated UI strings for the active language. */
  ui: UIStrings;
  /** Alias for voiceLang-derived shorthand. */
  aiLang: AppLang;
  /** True until the user picks a language on first visit. */
  needsChoice: boolean;
  setVoiceLang: (next: VoiceLangCode) => void;
  setAiLang: (next: AppLang) => void;
  setLang: (l: AppLang) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  voiceLang: "en-IN",
  ui: getUI("en-IN"),
  aiLang: "en",
  needsChoice: false,
  setVoiceLang: () => {},
  setAiLang: () => {},
  setLang: () => {},
  toggleLang: () => {},
});

const HTML_LANG_MAP: Record<VoiceLangCode, string> = {
  "en-IN": "en",
  "ta-IN": "ta",
  "kn-IN": "kn",
  "te-IN": "te",
  "hi-IN": "hi",
};

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [voiceLang, setVoiceLangState] = useState<VoiceLangCode>("en-IN");
  const [needsChoice, setNeedsChoice] = useState(false);

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem("padi-voice-lang");
      if (saved) {
        setVoiceLangState(normalizeVoiceLang(saved));
        setNeedsChoice(false);
      } else {
        setNeedsChoice(true);
      }
    } catch {
      setNeedsChoice(false);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = HTML_LANG_MAP[voiceLang] ?? "en";
    }
  }, [voiceLang]);

  const setVoiceLang = (next: VoiceLangCode) => {
    setVoiceLangState(next);
    setNeedsChoice(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const ui = useMemo(() => getUI(voiceLang), [voiceLang]);
  const shortLang: AppLang = voiceLang === "ta-IN" ? "ta" : "en";

  return (
    <LanguageContext.Provider
      value={{
        lang: shortLang,
        voiceLang,
        ui,
        aiLang: shortLang,
        needsChoice,
        setVoiceLang,
        setAiLang: (next) => setVoiceLang(normalizeVoiceLang(next)),
        setLang: (next) => setVoiceLang(normalizeVoiceLang(next)),
        toggleLang: () => setVoiceLang(voiceLang === "ta-IN" ? "en-IN" : "ta-IN"),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
