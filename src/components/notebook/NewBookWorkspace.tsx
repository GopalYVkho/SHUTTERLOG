"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  CheckSquare,
  FileText,
  Headphones,
  Loader2,
  MessageCircle,
  Mic,
  Send,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { MultiPagePicker, type QueuedFile } from "@/components/MultiPagePicker";
import { BuddyMascot } from "@/components/ToemArtwork";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { fmt } from "@/lib/i18n";
import { saveClientBook, setClientScope } from "@/lib/clientStore";
import { MODEL_LIMITS } from "@/lib/validation";
import type { Book, BookChunk } from "@/lib/types";

type MobilePane = "sources" | "chat" | "studio";

/**
 * NotebookLM-style "Untitled Notebook" 3-panel workspace for creating a new book directly
 * without a separate /upload page. Matches the exact TOEM ink-on-paper theme.
 */
export function NewBookWorkspace() {
  const router = useRouter();
  const { data: session } = useSession();
  const { ui, voiceLang } = useLanguage();
  const toast = useToast();

  // On mobile (< lg), start on Sources so the user sees the dropzone right away
  const [mobilePane, setMobilePane] = useState<MobilePane>("sources");
  const [items, setItems] = useState<QueuedFile[]>([]);
  const [title, setTitle] = useState("");
  const [docLang, setDocLang] = useState<"ta-IN" | "en-IN">(
    voiceLang === "en-IN" ? "en-IN" : "ta-IN"
  );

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

  const handleCreate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (items.length === 0) {
      setError(ui.upload.selectFileError);
      setMobilePane("sources");
      return;
    }

    setUploading(true);
    setError(null);
    setProgressPct(0);

    const collectedChunks: BookChunk[] = [];
    const failedFiles: string[] = [];
    let lastJobId: string | undefined;

    try {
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

      router.replace(`/book/${savedBook.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      toast.error(msg);
      setUploading(false);
    }
  };

  const previewTools = [
    { label: ui.book.tabs.radio, sub: "Bulbul v3", icon: Headphones },
    { label: ui.book.tabs.quests, sub: "Prism · XP", icon: CheckSquare },
  ];

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Mobile 3-pane switcher */}
      <div
        role="tablist"
        aria-label="Workspace panels"
        className="toem-card-sm flex items-center gap-1 p-1 lg:hidden"
      >
        {(
          [
            { id: "sources", label: ui.book.sources, icon: FileText },
            { id: "chat", label: ui.book.chatPanel, icon: MessageCircle },
            { id: "studio", label: ui.book.studio, icon: Sparkles },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = mobilePane === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobilePane(item.id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-[12px] font-bold transition cursor-pointer ${
                active
                  ? "bg-[#121212] text-white"
                  : "text-[#121212] hover:bg-[#f2f2ec]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3-Panel Untitled Notebook Grid (matches reference screenshot!) */}
      <div className="grid gap-4 lg:grid-cols-[310px_minmax(0,1fr)_270px] lg:items-start">
        {/* LEFT PANEL: Sources Dropzone + Title + Extract */}
        <aside
          className={`toem-card flex flex-col p-3.5 space-y-3 sm:p-4 ${
            mobilePane === "sources" ? "block" : "hidden lg:flex"
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-dashed border-[#d4d4cc]">
            <div>
              <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                {ui.book.sources}
              </p>
              <p className="font-toem-display text-[17px] font-bold leading-tight text-[#121212]">
                {ui.upload.title}
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-3">
            <MultiPagePicker
              items={items}
              onChange={handleItemsChange}
              startPageNumber={1}
              disabled={uploading}
              compact
            />

            <div className="space-y-2">
              <div>
                <label
                  htmlFor="new-book-title"
                  className="font-toem-mono mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#121212]"
                >
                  {ui.upload.bookTitleLabel}
                </label>
                <input
                  id="new-book-title"
                  type="text"
                  maxLength={MODEL_LIMITS.docAi.maxTitleChars}
                  value={title}
                  disabled={uploading}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={ui.upload.bookTitlePlaceholder}
                  className="toem-input w-full px-3 py-2 text-[13px]"
                />
              </div>

              <div>
                <label
                  htmlFor="new-doc-lang"
                  className="font-toem-mono mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#121212]"
                >
                  {ui.upload.docLangLabel}
                </label>
                <select
                  id="new-doc-lang"
                  value={docLang}
                  disabled={uploading}
                  onChange={(e) => setDocLang(e.target.value === "en-IN" ? "en-IN" : "ta-IN")}
                  className="toem-input w-full px-3 py-2 text-[13px] font-bold"
                >
                  <option value="ta-IN">Tamil (ta-IN)</option>
                  <option value="en-IN">English (en-IN)</option>
                </select>
              </div>
            </div>

            {uploading && (
              <div className="space-y-1.5 rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-2.5">
                <div className="font-toem-mono flex items-center justify-between text-[10px] font-bold">
                  <span className="truncate pr-2">{progressText}</span>
                  <span>{progressPct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full border border-[#121212] bg-white">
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
                className="flex items-start gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fff5f5] p-2.5 text-[12px] font-bold text-[#7f1d1d]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading || items.length === 0}
              className="toem-btn-ink inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-bold disabled:opacity-50 cursor-pointer"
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
        </aside>

        {/* CENTER PANEL: Welcome! (exact NotebookLM empty canvas vibe in TOEM style!) */}
        <section
          className={`toem-card flex min-h-[460px] flex-col justify-between overflow-hidden lg:min-h-[calc(100vh-104px)] ${
            mobilePane === "chat" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center space-y-3">
            <BuddyMascot pose="wave" className="h-24 w-24" />
            <h1 className="font-toem-display text-[32px] font-bold leading-tight text-[#121212] sm:text-[38px]">
              Welcome!
            </h1>
            <p className="max-w-md text-[14px] leading-relaxed text-[#454540] sm:text-[15px]">
              {ui.upload.subtitle}
            </p>
            <button
              type="button"
              onClick={() => setMobilePane("sources")}
              className="toem-btn mt-2 inline-flex items-center gap-2 px-4 py-2 text-[12.5px] font-bold lg:hidden cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              <span>{ui.album.addPages}</span>
            </button>
          </div>

          {/* Bottom hint chips + composer bar */}
          <div className="space-y-2.5 border-t-2 border-dashed border-[#e5e5de] bg-[#fafaf7] p-3 sm:p-4">
            <div className="flex items-center gap-1.5 rounded-2xl border-[2.5px] border-[#d4d4cc] bg-white p-1.5 opacity-80 sm:gap-2 sm:p-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#c9c9c0] bg-[#fafaf7] text-[#8a8a82]">
                <Mic className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate px-1.5 text-left text-[13px] text-[#8a8a82] sm:text-[14px]">
                {ui.upload.dropTitle}
              </span>
              <span className="font-toem-mono hidden shrink-0 rounded-full border border-[#d4d4cc] bg-[#fafaf7] px-2 py-0.5 text-[10px] font-bold text-[#8a8a82] sm:inline-block">
                {fmt(ui.book.activeSources, { count: items.length })}
              </span>
              <button
                type="button"
                onClick={() => setMobilePane("sources")}
                aria-label={ui.album.addPages}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#c9c9c0] bg-[#ecece6] text-[#8a8a82] cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL: Studio (ready preview until first book photo is added) */}
        <aside
          className={`toem-card flex flex-col p-3.5 space-y-3.5 sm:p-4 ${
            mobilePane === "studio" ? "block" : "hidden lg:flex"
          }`}
        >
          <div className="pb-2 border-b-2 border-dashed border-[#d4d4cc]">
            <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
              {ui.book.studio}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 opacity-60">
            {previewTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <div
                  key={tool.label}
                  className="flex flex-col items-start gap-2 rounded-xl border-2 border-[#c9c9c0] bg-[#fafaf7] p-3"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#c9c9c0] bg-white text-[#6b6b66]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold leading-tight text-[#454540]">
                      {tool.label}
                    </p>
                    <p className="font-toem-mono mt-0.5 text-[9.5px] text-[#8a8a82]">
                      {tool.sub}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="toem-halftone rounded-xl border-2 border-dashed border-[#c9c9c0] p-4 text-center">
            <div className="inline-flex flex-col items-center gap-1.5 rounded-xl border-2 border-[#121212] bg-white px-3.5 py-3">
              <Sparkles className="h-5 w-5 text-[#121212]" />
              <p className="text-[12px] font-bold text-[#121212]">{ui.book.studioReady}</p>
              <p className="text-[11px] leading-snug text-[#6b6b66]">{ui.book.studioHint}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
