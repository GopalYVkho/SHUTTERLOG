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
      <div className="anim-pop-in toem-card w-full max-w-md p-6 text-center shadow-[7px_7px_0_#121212] space-y-4">
        <div className="mx-auto flex justify-center">
          <BuddyMascot pose="wave" className="h-24 w-24" />
        </div>

        <div className="space-y-1">
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            {ui.voiceModal.eyebrow}
          </p>
          <h2
            id="voice-lang-title"
            className="font-toem-display text-[26px] font-bold leading-tight text-[#121212]"
          >
            {ui.voiceModal.title}
          </h2>
          <p className="text-[13px] text-[#555550]">
            {ui.voiceModal.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setVoiceLang(l.code)}
              className="toem-card-sm group flex flex-col items-center gap-0.5 px-3 py-3.5 transition hover:-translate-y-0.5 hover:bg-[#121212] hover:text-white cursor-pointer"
            >
              <span className="font-toem-display text-[19px] font-bold leading-tight">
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
