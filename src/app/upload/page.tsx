"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Camera, FileText, Loader2, UploadCloud } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { saveClientBook } from "@/lib/clientStore";
import { t } from "@/lib/i18n";
import type { Book } from "@/lib/types";

export default function UploadPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = t(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [title, setTitle] = useState("");
  const [docLang, setDocLang] = useState<"ta-IN" | "en-IN">("ta-IN");

  const [uploading, setUploading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleFilePick = (picked: File | null) => {
    if (!picked) return;
    setError(null);
    setFile(picked);
    if (!title.trim()) {
      setTitle(picked.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError(
        lang === "ta"
          ? "முதலில் PDF அல்லது பக்கப் புகைப்படத்தைத் தேர்ந்தெடுக்கவும்."
          : "Please select a PDF or page photo first."
      );
      return;
    }

    setUploading(true);
    setError(null);
    const interval = setInterval(() => {
      setStepIdx((prev) => (prev < 2 ? prev + 1 : prev));
    }, 2400);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", title.trim() || file.name.replace(/\.[^/.]+$/, ""));
      formData.append("language", docLang);

      const res = await fetch("/api/sarvam/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as { book?: Book; error?: string };
      if (!res.ok || !data.book) {
        throw new Error(data.error || "Upload failed");
      }

      // Persist in browser too so Vercel serverless cold starts / different instances never 404
      saveClientBook(data.book);

      // Open the newly created notebook directly (Album, Snap, Quests, Radio inside!)
      router.push(`/book/${data.book.id}?tab=album`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setUploading(false);
    } finally {
      clearInterval(interval);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="toem-btn inline-flex h-9 w-9 shrink-0 items-center justify-center"
          aria-label="Back to Camp"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            NEW NOTEBOOK · DOCUMENT AI
          </p>
          <h1 className="font-toem-display text-[28px] font-bold leading-tight text-[#121212]">
            {lang === "ta" ? "புதிய புத்தகத்தை உருவாக்கு" : "Create New Notebook"}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="toem-card toem-viewfinder p-6 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFilePick(e.dataTransfer.files?.[0] ?? null);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-[2.5px] border-dashed px-6 py-12 text-center transition cursor-pointer ${
            dragActive
              ? "border-[#121212] bg-[#ecece4]"
              : file
                ? "border-[#121212] bg-[#f4f4ee]"
                : "border-[#121212] toem-halftone hover:bg-[#ecece4]"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp,image/tiff"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
          />
          <div className="rounded-2xl border-[2.5px] border-[#121212] bg-white px-6 py-5 shadow-[3px_3px_0_#121212]">
            {file ? (
              <>
                <FileText className="mx-auto h-9 w-9 text-[#121212]" />
                <p className="mt-2.5 text-[15px] font-bold text-[#121212]">{file.name}</p>
                <p className="font-toem-mono mt-0.5 text-[11px] font-bold text-[#6b6b66]">
                  {(file.size / 1024 / 1024).toFixed(2)} MB · READY
                </p>
              </>
            ) : (
              <>
                <Camera className="mx-auto h-9 w-9 text-[#121212]" />
                <p className="mt-2.5 text-[15px] font-bold text-[#121212]">
                  {copy.upload.dropTitle}
                </p>
                <p className="mt-1 text-[12px] text-[#6b6b66]">{copy.upload.dropSub}</p>
              </>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="book-title"
              className="font-toem-mono mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#121212]"
            >
              {copy.upload.bookTitleLabel}
            </label>
            <input
              id="book-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={copy.upload.bookTitlePlaceholder}
              className="toem-input w-full px-3.5 py-2.5 text-[14px]"
            />
          </div>

          <div>
            <label
              htmlFor="doc-lang"
              className="font-toem-mono mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#121212]"
            >
              {copy.upload.docLangLabel}
            </label>
            <select
              id="doc-lang"
              value={docLang}
              onChange={(e) => setDocLang(e.target.value === "en-IN" ? "en-IN" : "ta-IN")}
              className="toem-input w-full px-3.5 py-2.5 text-[14px] font-bold"
            >
              <option value="ta-IN">தமிழ் (ta-IN)</option>
              <option value="en-IN">English (en-IN)</option>
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fff5f5] p-3.5 text-[13px] font-bold text-[#7f1d1d]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || !file}
          className="toem-btn-ink inline-flex w-full items-center justify-center gap-2 px-6 py-3 text-[14px] font-bold disabled:opacity-50 cursor-pointer"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{copy.upload.processingSteps[stepIdx]}</span>
            </>
          ) : (
            <>
              <UploadCloud className="h-4 w-4" />
              <span>{copy.upload.submitBtn}</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
