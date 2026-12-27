"use client";

import React from "react";
import { useLanguage } from "./LanguageContext";
import { BuddyMascot } from "./ToemArtwork";
import { SUPPORTED_LANGUAGES } from "@/lib/languages";

/**
 * Shown once on first visit so the user picks their preferred language
 * for the entire SHUTTERLOG app UI, Happy Note, voice reading, chat, and Story Radio.
 */
export function VoiceLangModal() {
  const { needsChoice, setVoiceLang, ui } = useLanguage();

  if (!needsChoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-lang-title"
    >
      <div className="anim-pop-in toem-card max-h-[90dvh] w-full max-w-md overflow-y-auto p-4 text-center shadow-[5px_5px_0_#121212] space-y-3 sm:p-6 sm:shadow-[7px_7px_0_#121212] sm:space-y-4">
        <div className="mx-auto flex justify-center">
          <BuddyMascot pose="wave" className="h-18 w-18 sm:h-24 sm:w-24" />
        </div>

        <div className="space-y-1">
          <p className="font-toem-mono text-[9.5px] font-bold uppercase tracking-widest text-[#6b6b66] sm:text-[10px]">
            {ui.voiceModal.eyebrow}
          </p>
          <h2
            id="voice-lang-title"
            className="font-toem-display text-[22px] font-bold leading-tight text-[#121212] sm:text-[26px]"
          >
            {ui.voiceModal.title}
          </h2>
          <p className="text-[12.5px] text-[#555550] sm:text-[13px]">
            {ui.voiceModal.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setVoiceLang(l.code)}
              className="toem-card-sm group flex flex-col items-center gap-0.5 px-2 py-2.5 transition hover:-translate-y-0.5 hover:bg-[#121212] hover:text-white cursor-pointer sm:px-3 sm:py-3.5"
            >
              <span className="font-toem-display text-[17px] font-bold leading-tight sm:text-[19px]">
                {l.nativeLabel}
              </span>
              <span className="font-toem-mono text-[9.5px] font-bold uppercase text-[#6b6b66] group-hover:text-neutral-300">
                {l.label}
              </span>
            </button>
          ))}
        </div>

        <p className="font-toem-mono text-[10px] text-[#6b6b66]">
          {ui.voiceModal.hint}
        </p>
      </div>
    </div>
  );
}
