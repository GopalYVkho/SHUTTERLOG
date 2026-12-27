"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Camera, Globe, HelpCircle, Plus } from "lucide-react";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { triggerAppTour } from "./AppTour";
import { useLanguage } from "./LanguageContext";
import { SUPPORTED_LANGUAGES, type VoiceLangCode } from "@/lib/languages";

export function Navbar() {
  const pathname = usePathname();
  const isInsideNotebook = pathname.startsWith("/book/");
  const { ui, voiceLang, setVoiceLang } = useLanguage();

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-4 sm:pt-3">
      <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-2 rounded-2xl border-[2.5px] border-[#121212] bg-white px-3 py-2 shadow-[4px_4px_0_#121212] sm:gap-3 sm:px-4">
        {/* Left: Brand Badge */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 -rotate-1 hover:rotate-0 transition-transform"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#121212] bg-[#121212] text-white sm:h-9 sm:w-9">
              <Camera className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span className="leading-none">
              <span className="font-toem-display block text-[17px] font-bold tracking-tight text-[#121212] sm:text-[20px]">
                {ui.brand}
              </span>
              <span className="font-toem-mono hidden text-[9px] font-bold uppercase tracking-widest text-[#6b6b66] sm:block">
                {ui.nav.subtitle}
              </span>
            </span>
          </Link>

          {isInsideNotebook && (
            <Link
              href="/"
              className="toem-btn hidden items-center gap-1.5 px-3 py-1 text-[12px] font-bold sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{ui.nav.camp}</span>
            </Link>
          )}
        </div>

        {/* Right: Language + Tour + Optional Google Sign-In + Add a Book */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <label
            className="toem-btn inline-flex h-8 items-center gap-1 px-2 text-[11px] font-bold cursor-pointer"
            title={ui.voiceModal.title}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="sr-only">{ui.home.languageLabel}</span>
            <select
              aria-label={ui.home.languageLabel}
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as VoiceLangCode)}
              className="font-toem-mono bg-transparent text-[11px] font-bold text-[#121212] outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.short}
                </option>
              ))}
            </select>
          </label>

          {pathname === "/" && (
            <button
              type="button"
              onClick={triggerAppTour}
              title={ui.nav.tourTooltip}
              aria-label={ui.nav.tourTooltip}
              className="toem-btn inline-flex h-8 w-8 items-center justify-center p-0 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          )}
          <div data-tour="signin">
            <GoogleSignInButton compact />
          </div>
          {!pathname.startsWith("/upload") && (
            <Link
              href="/upload"
              data-tour="add-book"
              aria-label={ui.nav.addBook}
              className="toem-btn-ink inline-flex h-8 items-center gap-1 px-2.5 text-[12px] font-bold sm:h-auto sm:px-3.5 sm:py-1.5 sm:text-[12.5px]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{ui.nav.addBook}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
