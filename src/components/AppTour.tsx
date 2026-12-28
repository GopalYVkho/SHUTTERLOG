"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useLanguage } from "./LanguageContext";
import { BuddyMascot } from "./ToemArtwork";

const TOUR_STORAGE_KEY = "shutterlog-tour-done-v1";
const TOUR_EVENT = "shutterlog:start-tour";

export function triggerAppTour() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TOUR_EVENT));
  }
}

interface TourStepMeta {
  selector: string | null;
  pose: "wave" | "think" | "party";
}

const STEP_META: TourStepMeta[] = [
  { selector: null, pose: "wave" },
  { selector: '[data-tour="add-book"]', pose: "think" },
  { selector: '[data-tour="shelf"]', pose: "think" },
  { selector: '[data-tour="lang-switch"]', pose: "wave" },
  { selector: '[data-tour="signin"]', pose: "party" },
];

/**
 * First-time interactive guided tour in TOEM comic style.
 * Pure React + CSS (100% CSP-safe, zero external libraries).
 */
export function AppTour() {
  const pathname = usePathname();
  const { needsChoice, ui } = useLanguage();
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  const STEPS = STEP_META.map((m, idx) => ({
    ...m,
    badge: idx === 0 ? ui.tour.welcomeBadge : `${ui.tour.badge} 0${idx}`,
    title: ui.tour.steps[idx]?.title ?? "",
    body: ui.tour.steps[idx]?.body ?? "",
  }));

  const finish = useCallback(() => {
    setOpen(false);
    setStepIdx(0);
    if (typeof document !== "undefined") {
      document.querySelectorAll(".toem-tour-spotlight").forEach((el) => {
        el.classList.remove("toem-tour-spotlight");
      });
      document.querySelectorAll(".toem-tour-header-lift").forEach((el) => {
        el.classList.remove("toem-tour-header-lift");
      });
    }
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auto-start once for first-time visitors on Home, AFTER voice picker modal closes
  useEffect(() => {
    if (pathname !== "/" || needsChoice) return;
    try {
      if (window.localStorage.getItem(TOUR_STORAGE_KEY) === "1") return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx(0);
      setOpen(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [pathname, needsChoice]);

  // Allow manual replay anytime from the navbar Help/Tour button
  useEffect(() => {
    const onStart = () => {
      setStepIdx(0);
      setOpen(true);
    };
    window.addEventListener(TOUR_EVENT, onStart);
    return () => window.removeEventListener(TOUR_EVENT, onStart);
  }, []);

  // Spotlight & smoothly scroll to the active step's DOM target
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.querySelectorAll(".toem-tour-spotlight").forEach((el) => {
      el.classList.remove("toem-tour-spotlight");
    });
    document.querySelectorAll(".toem-tour-header-lift").forEach((el) => {
      el.classList.remove("toem-tour-header-lift");
    });
    if (!open) return;

    const current = STEP_META[stepIdx];
    if (!current?.selector) return;

    const target = document.querySelector(current.selector) as HTMLElement | null;
    if (target) {
      target.classList.add("toem-tour-spotlight");
      const parentHeader = target.closest("header");
      if (parentHeader) {
        parentHeader.classList.add("toem-tour-header-lift");
      }
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [open, stepIdx]);

  // Keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight") {
        if (stepIdx < STEPS.length - 1) setStepIdx((i) => i + 1);
        else finish();
      } else if (e.key === "ArrowLeft" && stepIdx > 0) {
        setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stepIdx, finish]);

  if (!open) return null;

  const step = STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <>
      {/* Darkened + blurred backdrop behind the active spotlight & tour card */}
      <div
        aria-hidden="true"
        onClick={finish}
        className="fixed inset-0 z-[45] bg-black/55 backdrop-blur-[3px] transition-opacity duration-200"
      />

      <div
        className="fixed inset-x-0 bottom-3 z-[70] flex justify-center px-3 pointer-events-none sm:bottom-5 sm:px-4"
        role="dialog"
        aria-modal="true"
        aria-label="App Tour"
      >
        <div className="anim-pop-in toem-card pointer-events-auto relative max-h-[82dvh] w-full max-w-md overflow-y-auto p-4 shadow-[5px_5px_0_#121212] sm:p-5 sm:shadow-[7px_7px_0_#121212]">
        <button
          type="button"
          onClick={finish}
          aria-label="Skip tour"
          className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#121212] bg-white text-[#121212] hover:bg-[#121212] hover:text-white transition cursor-pointer sm:right-3 sm:top-3 sm:h-8 sm:w-8"
        >
          <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </button>

        <div className="flex items-start gap-2.5 sm:gap-4">
          <BuddyMascot pose={step.pose} className="h-14 w-14 shrink-0 sm:h-20 sm:w-20" />
          <div className="min-w-0 flex-1 pr-7 space-y-1 sm:pr-6">
            <span className="font-toem-mono inline-block rounded bg-[#121212] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white sm:text-[9.5px]">
              {step.badge} · {stepIdx + 1}/{STEPS.length}
            </span>
            <h2 className="font-toem-display break-words text-[17px] font-bold leading-tight text-[#121212] sm:text-[20px]">
              {step.title}
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[#454540] sm:text-[13px]">{step.body}</p>
          </div>
        </div>

        {/* Step dots + Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-[#d4d4cc] pt-3">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => (
              <button
                key={s.badge}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
                onClick={() => setStepIdx(idx)}
                className={`h-2.5 rounded-full border border-[#121212] transition-all cursor-pointer ${
                  idx === stepIdx ? "w-6 bg-[#121212]" : "w-2.5 bg-[#f0f0ea]"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i - 1)}
                className="toem-btn inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-bold cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{ui.tour.back}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="px-2 py-1 text-[12px] font-bold text-[#6b6b66] underline hover:text-[#121212] cursor-pointer"
              >
                {ui.tour.skip}
              </button>
            )}

            <button
              type="button"
              onClick={() => (isLast ? finish() : setStepIdx((i) => i + 1))}
              className="toem-btn-ink inline-flex items-center gap-1 px-4 py-1.5 text-[12px] font-bold cursor-pointer"
            >
              <span>{isLast ? ui.tour.done : ui.tour.next}</span>
              {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}

