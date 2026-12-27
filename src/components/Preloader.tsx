"use client";

import React, { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { useLanguage } from "./LanguageContext";
import { BuddyMascot } from "./ToemArtwork";

const PRELOADER_KEY = "shutterlog-preloader-seen";

/**
 * Crisp TOEM-inspired camera-shutter preloader.
 * Plays once per browser session (~1s) with pure CSS animations (100% CSP-safe).
 */
export function Preloader() {
  const { ui } = useLanguage();
  const [phase, setPhase] = useState<"hidden" | "show" | "fade">("hidden");

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(PRELOADER_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(PRELOADER_KEY, "1");
    } catch {
      // ignore storage errors
    }

    setPhase("show");
    const fadeTimer = window.setTimeout(() => setPhase("fade"), 950);
    const hideTimer = window.setTimeout(() => setPhase("hidden"), 1350);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#fafaf7] transition-all duration-300 ${
        phase === "fade" ? "pointer-events-none scale-105 opacity-0" : "opacity-100"
      }`}
    >
      <div className="toem-card toem-viewfinder flex w-[calc(100vw-2rem)] max-w-[290px] flex-col items-center p-6 text-center shadow-[5px_5px_0_#121212] sm:p-7 sm:shadow-[7px_7px_0_#121212]">
        <BuddyMascot pose="wave" className="anim-loader-bob h-24 w-24" />

        <div className="mt-2 inline-flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#121212] bg-[#121212] text-white">
            <Camera className="h-4 w-4" />
          </span>
          <span className="font-toem-display text-[26px] font-bold tracking-tight text-[#121212]">
            SHUTTERLOG
          </span>
        </div>

        <p className="font-toem-mono mt-1 text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
          {ui.preloader.caption}
        </p>

        {/* Pure CSS halftone loading bar */}
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full border-2 border-[#121212] bg-[#f0f0ea]">
          <div className="anim-loader-fill h-full w-full bg-[#121212]" />
        </div>
      </div>
    </div>
  );
}

