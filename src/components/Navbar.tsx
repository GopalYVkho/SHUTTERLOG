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
    <header className="sticky top-0 z-40 px-2.5 pt-2 sm:px-4 sm:pt-3">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-1.5 rounded-2xl border-[2.5px] border-[#121212] bg-white px-2.5 py-2 shadow-[3px_3px_0_#121212] sm:gap-3 sm:px-4 sm:shadow-[4px_4px_0_#121212]">
        {/* Left: Brand Badge */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <Link
            href="/"
            className="flex min-w-0 shrink items-center gap-1.5 -rotate-1 hover:rotate-0 transition-transform sm:gap-2"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#121212] bg-[#121212] text-white sm:h-9 sm:w-9 sm:rounded-xl">
              <Camera className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
            </span>
            <span className="min-w-0 leading-none">
              <span className="font-toem-display block truncate text-[14.5px] font-bold tracking-tight text-[#121212] sm:text-[20px]">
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
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <label
            data-tour="lang-switch"
            className="toem-btn inline-flex h-8 items-center gap-0.5 px-1.5 text-[10.5px] font-bold cursor-pointer sm:gap-1 sm:px-2 sm:text-[11px]"
            title={ui.voiceModal.title}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="sr-only">{ui.home.languageLabel}</span>
            <select
              aria-label={ui.home.languageLabel}
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value as VoiceLangCode)}
              className="font-toem-mono bg-transparent text-[10.5px] font-bold text-[#121212] outline-none cursor-pointer sm:text-[11px]"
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
              className="toem-btn inline-flex h-8 w-8 shrink-0 items-center justify-center p-0 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          )}
          <div data-tour="signin" className="shrink-0">
            <GoogleSignInButton compact />
          </div>
          {pathname !== "/book/new" && !pathname.startsWith("/upload") && (
            <Link
              href="/book/new"
              data-tour="add-book"
              aria-label={ui.nav.addBook}
              className="toem-btn-ink toem-glitter-btn inline-flex h-8 w-8 shrink-0 items-center justify-center p-0 text-[12px] font-bold sm:h-auto sm:w-auto sm:gap-1 sm:px-3.5 sm:py-1.5 sm:text-[12.5px]"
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
