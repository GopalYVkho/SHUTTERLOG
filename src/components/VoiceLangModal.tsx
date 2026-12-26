"use client";

import React from "react";
import { Headphones } from "lucide-react";
import { useLanguage } from "./LanguageContext";

/**
 * Shown once on first visit so the user selects their preferred AI & Voice language.
 * UI text stays English always; only spoken voice & AI replies follow this choice.
 */
export function VoiceLangModal() {
  const { needsChoice, setAiLang } = useLanguage();

  if (!needsChoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-lang-title"
    >
      <div className="anim-pop-in toem-card w-full max-w-md p-6 text-center shadow-[7px_7px_0_#121212] space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-[#121212] bg-[#121212] text-white">
          <Headphones className="h-7 w-7" />
        </div>

        <div className="space-y-1.5">
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            WELCOME TO SHUTTERLOG
          </p>
          <h2
            id="voice-lang-title"
            className="font-toem-display text-[26px] font-bold leading-tight text-[#121212]"
          >
            Choose Voice Language
          </h2>
          <p className="text-[13.5px] text-[#555550]">
            The app stays in English. Pick the language you want for{" "}
            <span className="font-bold text-[#121212]">Play Voice</span>,{" "}
            <span className="font-bold text-[#121212]">Buddy Chat</span>, and{" "}
            <span className="font-bold text-[#121212]">Radio</span>.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setAiLang("en")}
            className="toem-card-sm group flex flex-col items-center gap-1 p-4 transition hover:-translate-y-0.5 hover:bg-[#121212] hover:text-white cursor-pointer"
          >
            <span className="font-toem-display text-[22px] font-bold">English</span>
            <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66] group-hover:text-neutral-300">
              en-IN Voice
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAiLang("ta")}
            className="toem-card-sm group flex flex-col items-center gap-1 p-4 transition hover:-translate-y-0.5 hover:bg-[#121212] hover:text-white cursor-pointer"
          >
            <span className="font-toem-display text-[22px] font-bold">தமிழ்</span>
            <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66] group-hover:text-neutral-300">
              ta-IN Voice
            </span>
          </button>
        </div>

        <p className="font-toem-mono text-[10px] text-[#6b6b66]">
          You can change this anytime in Camp Radio.
        </p>
      </div>
    </div>
  );
}

