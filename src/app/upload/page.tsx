"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AlertCircle, ArrowLeft, Loader2, UploadCloud } from "lucide-react";
import { MultiPagePicker, type QueuedFile } from "@/components/MultiPagePicker";
import { useToast } from "@/components/ToastContext";
import { useLanguage } from "@/components/LanguageContext";
import { fmt } from "@/lib/i18n";
import { saveClientBook, setClientScope } from "@/lib/clientStore";
import { MODEL_LIMITS } from "@/lib/validation";
import type { Book, BookChunk } from "@/lib/types";

export default function UploadPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { ui } = useLanguage();
  const toast = useToast();

  const [items, setItems] = useState<QueuedFile[]>([]);
  const [title, setTitle] = useState("");
  const [docLang, setDocLang] = useState<"ta-IN" | "en-IN">("ta-IN");

  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleItemsChange = (next: QueuedFile[]) => {
    setError(null);
    setItems(next);
    if (!title.trim() && next.length > 0) {
      setTitle(next[0].file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setError(ui.upload.selectFileError);
      return;
    }

    setUploading(true);
    setError(null);
    setProgressPct(0);

    const collectedChunks: BookChunk[] = [];
    const failedFiles: string[] = [];
    let lastJobId: string | undefined;

    try {
      // Extract one file per request to avoid Vercel's 4.5 MB body limit & timeouts
      for (let i = 0; i < items.length; i++) {
        const current = items[i];
        setProgressText(
          fmt(ui.upload.processing, {
            current: i + 1,
            total: items.length,
            name: current.file.name,
          })
        );
        setProgressPct(Math.round((i / items.length) * 100));

        const formData = new FormData();
        formData.append("file", current.file);
        formData.append("language", docLang);
        formData.append("extractOnly", "true");

        const res = await fetch("/api/sarvam/upload", {
          method: "POST",
          body: formData,
        });
        const data = (await res.json()) as {
          jobId?: string;
          chunks?: BookChunk[];
          error?: string;
        };

        if (!res.ok || !Array.isArray(data.chunks) || data.chunks.length === 0) {
          failedFiles.push(`${current.file.name} (${data.error || "failed"})`);
          continue;
        }

        lastJobId = data.jobId;
        collectedChunks.push(...data.chunks);
      }

      if (collectedChunks.length === 0) {
        throw new Error(
          failedFiles.length > 0
            ? `Could not extract text: ${failedFiles.join("; ")}`
            : "Could not extract text from the uploaded files."
        );
      }

      setProgressText(ui.upload.savingBook);
      setProgressPct(100);

      const finalTitle =
        title.trim() || items[0].file.name.replace(/\.[^/.]+$/, "") || "My Book";

      const renumbered: BookChunk[] = collectedChunks.map((c, idx) => ({
        ...c,
        pageNumber: idx + 1,
      }));

      // Save to local server DB when available, and always cache in browser for Vercel
      const saveRes = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: finalTitle,
          filename:
            items.length === 1 ? items[0].file.name : `${items.length} uploaded pages`,
          mimeType: items[0].file.type || "image/png",
          language: docLang,
          chunks: renumbered,
          jobId: lastJobId,
        }),
      });

      let savedBook: Book;
      if (saveRes.ok) {
        const savedJson = (await saveRes.json()) as { book: Book };
        savedBook = savedJson.book;
      } else {
        savedBook = {
          id: crypto.randomUUID(),
          title: finalTitle,
          filename:
            items.length === 1 ? items[0].file.name : `${items.length} uploaded pages`,
          mimeType: items[0].file.type || "image/png",
          language: docLang,
          pageCount: renumbered.length,
          chunks: renumbered,
          createdAt: new Date().toISOString(),
          jobId: lastJobId,
        };
      }

      setClientScope(session?.user?.id || "guest");
      saveClientBook(savedBook);

      if (failedFiles.length > 0) {
        toast.error(`${ui.upload.skippedPrefix}: ${failedFiles.join("; ")}`);
      } else {
        toast.success(
          fmt(ui.upload.savedBookToast, {
            title: savedBook.title,
            count: savedBook.pageCount,
          })
        );
      }

      router.push(`/book/${savedBook.id}?tab=album`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      toast.error(msg);
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="toem-btn inline-flex h-9 w-9 shrink-0 items-center justify-center"
          aria-label={ui.common.backToCamp}
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            {ui.upload.eyebrow}
          </p>
          <h1 className="font-toem-display text-[23px] font-bold leading-tight text-[#121212] sm:text-[28px]">
            {ui.upload.title}
          </h1>
          <p className="text-[13px] text-[#555550]">
            {ui.upload.subtitle}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="toem-card toem-viewfinder p-4 space-y-4 sm:p-6 sm:space-y-5">
        <MultiPagePicker
          items={items}
          onChange={handleItemsChange}
          startPageNumber={1}
          disabled={uploading}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="book-title"
              className="font-toem-mono mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#121212]"
            >
              {ui.upload.bookTitleLabel}
            </label>
            <input
              id="book-title"
              type="text"
              maxLength={MODEL_LIMITS.docAi.maxTitleChars}
              value={title}
              disabled={uploading}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={ui.upload.bookTitlePlaceholder}
              className="toem-input w-full px-3.5 py-2.5 text-[14px]"
            />
          </div>

          <div>
            <label
              htmlFor="doc-lang"
              className="font-toem-mono mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#121212]"
            >
              {ui.upload.docLangLabel}
            </label>
            <select
              id="doc-lang"
              value={docLang}
              disabled={uploading}
              onChange={(e) => setDocLang(e.target.value === "en-IN" ? "en-IN" : "ta-IN")}
              className="toem-input w-full px-3.5 py-2.5 text-[14px] font-bold"
            >
              <option value="ta-IN">Tamil (ta-IN)</option>
              <option value="en-IN">English (en-IN)</option>
            </select>
          </div>
        </div>

        {uploading && (
          <div className="space-y-2 rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-3.5">
            <div className="font-toem-mono flex items-center justify-between text-[11px] font-bold">
              <span className="truncate pr-2">{progressText}</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#121212] bg-white">
              <div
                className="h-full bg-[#121212] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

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
          disabled={uploading || items.length === 0}
          className="toem-btn-ink inline-flex w-full items-center justify-center gap-2 px-6 py-3 text-[14px] font-bold disabled:opacity-50 cursor-pointer"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{ui.upload.readingPages}</span>
            </>
          ) : (
            <>
              <UploadCloud className="h-4 w-4" />
              <span>
                {items.length > 1
                  ? fmt(ui.upload.readNPagesBtn, { count: items.length })
                  : ui.upload.readPagesBtn}
              </span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
