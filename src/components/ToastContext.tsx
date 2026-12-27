"use client";

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Info, X } from "lucide-react";
import { useLanguage } from "./LanguageContext";

type ToastKind = "error" | "success" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  show: (message: string, kind?: ToastKind) => void;
  error: (message: string) => void;
  success: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  show: () => {},
  error: () => {},
  success: () => {},
  info: () => {},
});

const AUTO_DISMISS_MS = 4500;
const MAX_TOASTS = 4;

function splitToastMessage(raw: string): { subject: string | null; body: string } {
  // Split nicely on "<filename>: <reason>" when present so filenames pop clearly
  const colonIdx = raw.indexOf(": ");
  if (colonIdx > 0 && colonIdx <= 42) {
    return {
      subject: raw.slice(0, colonIdx).trim(),
      body: raw.slice(colonIdx + 2).trim(),
    };
  }
  return { subject: null, body: raw };
}

/**
 * Pure React + CSS toast system.
 * 100% CSP-safe: zero external libs, zero runtime <style> tags, zero inline style attributes.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { ui } = useLanguage();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message: string, kind: ToastKind = "info") => {
      const clean = message.trim();
      if (!clean) return;
      const id = nextIdRef.current++;

      setToasts((prev) => {
        if (prev.some((t) => t.message === clean && t.kind === kind)) {
          return prev;
        }
        return [...prev.slice(-(MAX_TOASTS - 1)), { id, kind, message: clean }];
      });

      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      error: (msg) => show(msg, "error"),
      success: (msg) => show(msg, "success"),
      info: (msg) => show(msg, "info"),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Top-right CSP-safe TOEM notification stack */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-2.5 top-[72px] z-50 flex w-[calc(100vw-1.25rem)] max-w-[390px] flex-col gap-2.5 sm:right-4 sm:top-[82px] sm:w-[calc(100vw-2rem)] sm:gap-3"
      >
        {toasts.map((t) => {
          const isError = t.kind === "error";
          const isSuccess = t.kind === "success";
          const { subject, body } = splitToastMessage(t.message);

          return (
            <div
              key={t.id}
              role={isError ? "alert" : "status"}
              className={`anim-toast-in pointer-events-auto relative overflow-hidden rounded-2xl border-[2.5px] shadow-[5px_5px_0_#121212] transition-transform hover:-translate-y-0.5 ${
                isError
                  ? "border-[#121212] bg-[#fff5f5] text-[#121212]"
                  : isSuccess
                    ? "border-[#121212] bg-[#121212] text-white"
                    : "border-[#121212] bg-white text-[#121212]"
              }`}
            >
              <div className="flex items-start gap-3 px-4 pb-3.5 pt-3">
                {/* Round icon stamp */}
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 ${
                    isError
                      ? "border-[#121212] bg-[#dc2626] text-white -rotate-3"
                      : isSuccess
                        ? "border-white bg-white text-[#121212] rotate-3"
                        : "border-[#121212] bg-[#f4f4ee] text-[#121212]"
                  }`}
                >
                  {isError ? (
                    <AlertTriangle className="h-4.5 w-4.5 stroke-[2.5]" />
                  ) : isSuccess ? (
                    <Check className="h-5 w-5 stroke-[3]" />
                  ) : (
                    <Info className="h-4.5 w-4.5 stroke-[2.5]" />
                  )}
                </span>

                {/* Message content */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-toem-mono inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${
                        isError
                          ? "bg-[#dc2626] text-white"
                          : isSuccess
                            ? "bg-white text-[#121212]"
                            : "bg-[#121212] text-white"
                      }`}
                    >
                      {isError ? ui.toast.oops : isSuccess ? ui.toast.yay : ui.toast.hey}
                    </span>
                    {subject && (
                      <span
                        className={`font-toem-mono truncate text-[11px] font-bold ${
                          isError
                            ? "text-[#991b1b]"
                            : isSuccess
                              ? "text-neutral-200"
                              : "text-[#555550]"
                        }`}
                      >
                        {subject}
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-[13px] font-semibold leading-snug break-words ${
                      isError
                        ? "text-[#7f1d1d]"
                        : isSuccess
                          ? "text-white"
                          : "text-[#121212]"
                    }`}
                  >
                    {body}
                  </p>
                </div>

                {/* Tactile close button */}
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label={ui.toast.close}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition cursor-pointer ${
                    isSuccess
                      ? "border-white/40 text-white hover:bg-white hover:text-[#121212]"
                      : "border-[#121212] bg-white text-[#121212] hover:bg-[#121212] hover:text-white"
                  }`}
                >
                  <X className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>
              </div>

              {/* Pure CSS shrinking countdown progress bar (zero inline styles!) */}
              <div
                className={`h-1.5 w-full ${
                  isError
                    ? "bg-[#fecaca]"
                    : isSuccess
                      ? "bg-white/20"
                      : "bg-[#e5e5de]"
                }`}
              >
                <div
                  className={`anim-toast-bar h-full w-full ${
                    isError
                      ? "bg-[#dc2626]"
                      : isSuccess
                        ? "bg-white"
                        : "bg-[#121212]"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
