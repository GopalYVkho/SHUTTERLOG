"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2, X } from "lucide-react";
import { useLanguage } from "./LanguageContext";

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { ui } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const okText = confirmLabel ?? ui.common.delete;
  const cancelText = cancelLabel ?? ui.common.cancel;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open || !mounted) return null;

  // Render via portal on document.body so sticky parents (Sources/Studio/Navbar)
  // never trap the modal or its blurred backdrop in a lower stacking context.
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="anim-pop-in toem-card relative w-full max-w-sm p-6 text-center shadow-[7px_7px_0_#121212] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label={ui.common.close}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121212] bg-white text-[#121212] hover:bg-[#121212] hover:text-white transition cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-[#dc2626] bg-[#fff5f5] text-[#dc2626]">
          <Trash2 className="h-7 w-7" />
        </div>

        <div className="space-y-1">
          <h2
            id="confirm-modal-title"
            className="font-toem-display text-[22px] font-bold leading-tight text-[#121212]"
          >
            {title}
          </h2>
          <p className="text-[13.5px] leading-relaxed text-[#555550]">{message}</p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="toem-btn flex-1 py-2.5 text-[13px] font-bold cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-full border-[2.5px] border-[#dc2626] bg-[#dc2626] py-2.5 text-[13px] font-bold text-white shadow-[3px_3px_0_#121212] transition hover:bg-[#b91c1c] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
          >
            {okText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
