"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { MultiPagePicker, type QueuedFile } from "@/components/MultiPagePicker";
import { useToast } from "@/components/ToastContext";
import { useLanguage } from "@/components/LanguageContext";
import { fmt } from "@/lib/i18n";
import { deleteClientBook, saveClientBook } from "@/lib/clientStore";
import type { Book, BookChunk } from "@/lib/types";

const TILTS = ["-rotate-1", "rotate-1", "-rotate-1", "rotate-1"];

export function AlbumTab({
  book,
  onBookUpdate,
}: {
  book: Book;
  onBookUpdate?: (updated: Book) => void;
}) {
  const router = useRouter();
  const { ui } = useLanguage();
  const toast = useToast();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deletePageId, setDeletePageId] = useState<string | null>(null);

  // Append more screenshots panel
  const [showAdder, setShowAdder] = useState(false);
  const [newItems, setNewItems] = useState<QueuedFile[]>([]);
  const [appending, setAppending] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleDeleteNotebook = async () => {
    setConfirmOpen(false);
    deleteClientBook(book.id);
    await fetch(`/api/books/${book.id}`, { method: "DELETE" }).catch(() => {});
    toast.success(fmt(ui.home.removedBookToast, { title: book.title }));
    router.push("/");
  };

  const persistUpdatedChunks = async (nextChunks: BookChunk[]) => {
    const renumbered: BookChunk[] = nextChunks.map((c, idx) => ({
      ...c,
      pageNumber: idx + 1,
    }));
    const updatedBook: Book = {
      ...book,
      pageCount: renumbered.length,
      chunks: renumbered,
    };

    saveClientBook(updatedBook);
    onBookUpdate?.(updatedBook);

    await fetch(`/api/books/${book.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chunks: renumbered, bookSnapshot: updatedBook }),
    }).catch(() => {});
  };

  const handleDeletePage = async () => {
    if (!deletePageId) return;
    const targetId = deletePageId;
    setDeletePageId(null);
    const remaining = book.chunks.filter((c) => c.id !== targetId);
    if (remaining.length === 0) {
      setConfirmOpen(true);
      return;
    }
    await persistUpdatedChunks(remaining);
    toast.success(ui.album.pageRemoved);
  };

  const handleAppendPages = async () => {
    if (newItems.length === 0) return;
    setAppending(true);
    setError(null);
    setProgressPct(0);

    const extracted: BookChunk[] = [];
    const failed: string[] = [];

    try {
      for (let i = 0; i < newItems.length; i++) {
        const current = newItems[i];
        setProgressText(
          fmt(ui.upload.processing, {
            current: i + 1,
            total: newItems.length,
            name: current.file.name,
          })
        );
        setProgressPct(Math.round((i / newItems.length) * 100));

        const formData = new FormData();
        formData.append("file", current.file);
        formData.append("language", book.language);
        formData.append("extractOnly", "true");

        const res = await fetch("/api/sarvam/upload", {
          method: "POST",
          body: formData,
        });
        const data = (await res.json()) as { chunks?: BookChunk[]; error?: string };

        if (!res.ok || !Array.isArray(data.chunks) || data.chunks.length === 0) {
          failed.push(`${current.file.name} (${data.error || "failed"})`);
          continue;
        }
        extracted.push(...data.chunks);
      }

      if (extracted.length === 0) {
        throw new Error(
          failed.length > 0
            ? `Could not extract text: ${failed.join("; ")}`
            : "No text extracted from selected pages."
        );
      }

      setProgressPct(100);
      await persistUpdatedChunks([...book.chunks, ...extracted]);
      setNewItems([]);
      setShowAdder(false);

      if (failed.length > 0) {
        toast.error(`Added ${extracted.length} page(s), skipped: ${failed.join("; ")}`);
      } else {
        toast.success(`Added ${extracted.length} new page${extracted.length === 1 ? "" : "s"}!`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add pages";
      setError(msg);
      toast.error(msg);
    } finally {
      setAppending(false);
    }
  };

  const targetPageNum = deletePageId
    ? book.chunks.find((c) => c.id === deletePageId)?.pageNumber
    : null;

  return (
    <div className="space-y-6">
      <ConfirmModal
        open={confirmOpen}
        title={ui.home.removeBookTitle}
        message={fmt(ui.home.removeBookMsg, { title: book.title })}
        confirmLabel={ui.common.yesRemove}
        cancelLabel={ui.common.keepIt}
        onConfirm={handleDeleteNotebook}
        onCancel={() => setConfirmOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deletePageId)}
        title={fmt(ui.album.removePageTitle, { page: targetPageNum ?? "" })}
        message={ui.album.removePageMsg}
        confirmLabel={ui.album.removeIt}
        cancelLabel={ui.common.keepIt}
        onConfirm={handleDeletePage}
        onCancel={() => setDeletePageId(null)}
      />

      {/* Book header strip */}
      <div className="toem-card flex flex-wrap items-center justify-between gap-3 p-4 sm:gap-4 sm:p-5">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            {ui.album.eyebrow}
          </p>
          <h2 className="font-toem-display text-[22px] font-bold text-[#121212]">
            {book.title}
          </h2>
          <p className="font-toem-mono mt-0.5 text-[11px] font-bold text-[#6b6b66]">
            {book.pageCount} {book.pageCount === 1 ? ui.common.pageUpper : ui.common.pagesUpper}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAdder((prev) => !prev);
            }}
            className="toem-btn-ink inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-bold cursor-pointer"
          >
            {showAdder ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showAdder ? ui.album.close : ui.album.addPages}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-[#dc2626] bg-[#fff5f5] px-4 py-2 text-[12.5px] font-bold text-[#dc2626] hover:bg-[#dc2626] hover:text-white transition cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span>{ui.album.removeBook}</span>
          </button>
        </div>
      </div>

      {/* Inline Append Screenshots Darkroom Panel */}
      {showAdder && (
        <div className="toem-card p-4 space-y-4 sm:p-5">
          <div>
            <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
              {ui.album.addMoreEyebrow} &ldquo;{book.title.toUpperCase()}&rdquo;
            </p>
            <h3 className="font-toem-display text-[20px] font-bold text-[#121212]">
              {ui.album.addMoreTitle}
            </h3>
            <p className="text-[12.5px] text-[#555550]">
              {fmt(ui.album.addMoreSub, { page: String(book.chunks.length + 1).padStart(2, "0") })}
            </p>
          </div>

          <MultiPagePicker
            items={newItems}
            onChange={setNewItems}
            startPageNumber={book.chunks.length + 1}
            disabled={appending}
          />

          {appending && (
            <div className="space-y-2 rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-3">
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

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={appending}
              onClick={() => {
                setNewItems([]);
                setShowAdder(false);
              }}
              className="toem-btn px-4 py-2 text-[12.5px] font-bold cursor-pointer disabled:opacity-50"
            >
              {ui.common.cancel}
            </button>
            <button
              type="button"
              disabled={appending || newItems.length === 0}
              onClick={handleAppendPages}
              className="toem-btn-ink inline-flex items-center gap-1.5 px-5 py-2 text-[12.5px] font-bold disabled:opacity-50 cursor-pointer"
            >
              {appending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{ui.album.extracting}</span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" />
                  <span>
                    {newItems.length > 1
                      ? fmt(ui.album.extractAddMany, { count: newItems.length })
                      : ui.album.extractAddOne}
                  </span>
                </>
              )}
            </button>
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

      {/* Polaroid Pages Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {book.chunks.map((chunk, idx) => (
          <div
            key={chunk.id}
            className={`toem-polaroid ${TILTS[idx % TILTS.length]}`}
          >
            <div className="rounded-[3px] border-2 border-[#121212] bg-[#fafaf7] p-4">
              <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#d4d4cc] pb-2">
                <span className="font-toem-mono rounded bg-[#121212] px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {ui.common.pageUpper} {String(chunk.pageNumber).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-toem-mono text-[10px] font-bold text-[#6b6b66]">
                    {chunk.lines.length} {ui.common.linesUpper}
                  </span>
                  {book.chunks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDeletePageId(chunk.id)}
                      aria-label={`Remove page ${chunk.pageNumber}`}
                      title={`Remove page ${chunk.pageNumber}`}
                      className="rounded border border-[#121212] bg-white p-1 text-[#121212] hover:border-[#dc2626] hover:bg-[#dc2626] hover:text-white transition cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1 text-[13.5px] leading-relaxed text-[#121212]">
                {chunk.lines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
