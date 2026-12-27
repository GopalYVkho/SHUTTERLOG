"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Camera, HelpCircle, Plus } from "lucide-react";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { triggerAppTour } from "./AppTour";

export function Navbar() {
  const pathname = usePathname();
  const isInsideNotebook = pathname.startsWith("/book/");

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
                SHUTTERLOG
              </span>
              <span className="font-toem-mono hidden text-[9px] font-bold uppercase tracking-widest text-[#6b6b66] sm:block">
                STORY CAMP
              </span>
            </span>
          </Link>

          {isInsideNotebook && (
            <Link
              href="/"
              className="toem-btn hidden items-center gap-1.5 px-3 py-1 text-[12px] font-bold sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Camp</span>
            </Link>
          )}
        </div>

        {/* Right: Tour + Optional Google Sign-In + Add a Book (mobile-tight!) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {pathname === "/" && (
            <button
              type="button"
              onClick={triggerAppTour}
              title="Take a quick tour"
              aria-label="Take a quick tour"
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
              aria-label="Add a Book"
              className="toem-btn-ink inline-flex h-8 items-center gap-1 px-2.5 text-[12px] font-bold sm:h-auto sm:px-3.5 sm:py-1.5 sm:text-[12.5px]"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add a Book</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
