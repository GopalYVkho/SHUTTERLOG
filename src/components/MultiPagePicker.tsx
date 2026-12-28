"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, FileText, Plus, X } from "lucide-react";
import { useToast } from "@/components/ToastContext";
import { useLanguage } from "@/components/LanguageContext";
import { fmt } from "@/lib/i18n";
import { DOC_ACCEPT_ATTR, MODEL_LIMITS, validateDocFile } from "@/lib/validation";

export interface QueuedFile {
  id: string;
  file: File;
  previewUrl: string | null;
}

export function createQueuedFiles(fileList: FileList | File[]): QueuedFile[] {
  return Array.from(fileList).map((file) => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    file,
    previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
  }));
}

export function MultiPagePicker({
  items,
  onChange,
  startPageNumber = 1,
  maxTotalPages = MODEL_LIMITS.docAi.maxPagesPerBatch,
  disabled = false,
  compact = false,
}: {
  items: QueuedFile[];
  onChange: (next: QueuedFile[]) => void;
  startPageNumber?: number;
  maxTotalPages?: number;
  disabled?: boolean;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const { ui } = useLanguage();
  const toast = useToast();

  const prevUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const current = new Set(items.map((i) => i.previewUrl).filter(Boolean) as string[]);
    for (const url of prevUrlsRef.current) {
      if (!current.has(url)) URL.revokeObjectURL(url);
    }
    prevUrlsRef.current = current;
  }, [items]);

  useEffect(() => {
    return () => {
      for (const url of prevUrlsRef.current) URL.revokeObjectURL(url);
    };
  }, []);

  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const existingKeys = new Set(
      items.map((i) => `${i.file.name}::${i.file.size}::${i.file.lastModified}`)
    );
    const remainingSlots = Math.max(0, maxTotalPages - items.length);
    const accepted: File[] = [];
    const warnings: string[] = [];

    for (const file of Array.from(files)) {
      if (accepted.length >= remainingSlots) {
        warnings.push(fmt(ui.upload.limitReached, { max: maxTotalPages }));
        break;
      }

      const key = `${file.name}::${file.size}::${file.lastModified}`;
      if (existingKeys.has(key)) {
        warnings.push(`${file.name}: ${ui.upload.alreadyAdded}`);
        continue;
      }

      const check = validateDocFile(file, {
        maxBytes: MODEL_LIMITS.docAi.appMaxFileBytes,
      });
      if (!check.ok) {
        warnings.push(check.error);
        continue;
      }

      existingKeys.add(key);
      accepted.push(file);
    }

    for (const w of warnings) {
      toast.error(w);
    }
    if (accepted.length > 0) {
      onChange([...items, ...createQueuedFiles(accepted)]);
    }
  };

  const removeItem = (id: string) => {
    onChange(items.filter((i) => i.id !== id));
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  const atMax = items.length >= maxTotalPages;

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        multiple
        disabled={disabled || atMax}
        accept={DOC_ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          if (inputRef.current) inputRef.current.value = "";
        }}
      />

      {items.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (!disabled) addFiles(e.dataTransfer.files);
          }}
          onClick={() => !disabled && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (!disabled && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-[2.5px] border-dashed px-3 py-7 text-center transition cursor-pointer sm:px-6 sm:py-10 ${
            dragActive
              ? "border-[#121212] bg-[#ecece4]"
              : "border-[#121212] toem-halftone hover:bg-[#ecece4]"
          }`}
        >
          <div className="rounded-2xl border-[2.5px] border-[#121212] bg-white px-4 py-4 shadow-[3px_3px_0_#121212] sm:px-6 sm:py-5">
            <Camera className="mx-auto h-9 w-9 text-[#121212]" />
            <p className="mt-2.5 text-[15px] font-bold text-[#121212]">
              {ui.upload.dropTitle}
            </p>
            <p className="mt-1 text-[12px] text-[#6b6b66]">
              {fmt(ui.upload.dropSub, { max: maxTotalPages })}
            </p>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled && !atMax) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (!disabled && !atMax) addFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border-[2.5px] border-dashed p-4 transition ${
            dragActive ? "border-[#121212] bg-[#ecece4]" : "border-[#121212] bg-[#fafaf7]"
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-toem-mono text-[11px] font-bold uppercase text-[#121212]">
              {items.length}/{maxTotalPages} {items.length === 1 ? ui.common.pageUpper : ui.common.pagesUpper} · {ui.upload.pagesReady}
            </span>
            <button
              type="button"
              disabled={disabled || atMax}
              onClick={() => inputRef.current?.click()}
              className="toem-btn inline-flex items-center gap-1 px-3 py-1 text-[11.5px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{atMax ? ui.common.maxReached : ui.upload.addMorePages}</span>
            </button>
          </div>

          <div
            className={
              compact
                ? "grid grid-cols-2 gap-2"
                : "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
            }
          >
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="relative flex flex-col justify-between rounded-lg border-2 border-[#121212] bg-white p-2 shadow-[2px_2px_0_#121212]"
              >
                <div className="relative flex h-24 items-center justify-center overflow-hidden rounded border border-[#121212] bg-[#f4f4ee]">
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FileText className="h-8 w-8 text-[#121212]" />
                  )}

                  <span className="font-toem-mono absolute left-1 top-1 rounded bg-[#121212] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                    #{String(startPageNumber + idx).padStart(2, "0")}
                  </span>

                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#121212] bg-white text-[#121212] hover:bg-[#dc2626] hover:border-[#dc2626] hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <p className="mt-1.5 truncate text-[11px] font-bold text-[#121212]">
                  {item.file.name}
                </p>
                <p className="font-toem-mono text-[9.5px] text-[#6b6b66]">
                  {(item.file.size / 1024 / 1024).toFixed(2)} MB
                </p>

                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    disabled={disabled || idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label="Move page earlier"
                    className="flex h-6 flex-1 items-center justify-center rounded border border-[#121212] bg-white text-[#121212] hover:bg-[#121212] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label="Move page later"
                    className="flex h-6 flex-1 items-center justify-center rounded border border-[#121212] bg-white text-[#121212] hover:bg-[#121212] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
