"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Camera, Plus } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const isInsideNotebook = pathname.startsWith("/book/");

  return (
    <header className="sticky top-0 z-40 px-4 pt-3">
      <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[#121212] bg-white px-4 py-2 shadow-[4px_4px_0_#121212]">
        {/* Left: Brand Badge */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 -rotate-1 hover:rotate-0 transition-transform"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#121212] bg-[#121212] text-white">
              <Camera className="h-5 w-5" />
            </span>
            <span className="leading-none">
              <span className="font-toem-display block text-[20px] font-bold tracking-tight text-[#121212]">
                SHUTTERLOG
              </span>
              <span className="font-toem-mono hidden text-[9px] font-bold uppercase tracking-widest text-[#6b6b66] sm:block">
                CAMP NOTEBOOK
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

        {/* Right: Single clean primary action */}
        <div className="flex items-center gap-2">
          {!pathname.startsWith("/upload") && (
            <Link
              href="/upload"
              className="toem-btn-ink inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-bold"
            >
              <Plus className="h-4 w-4" />
              <span>New Notebook</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
