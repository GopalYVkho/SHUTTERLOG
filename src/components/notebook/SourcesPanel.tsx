"use client";

import React, { useState } from "react";
import {
  CheckSquare,
  FileText,
  Loader2,
  Plus,
  Square,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { MultiPagePicker, type QueuedFile } from "@/components/MultiPagePicker";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { fmt } from "@/lib/i18n";
import { saveClientBook } from "@/lib/clientStore";
import type { Book, BookChunk } from "@/lib/types";

export function SourcesPanel({
  book,
  selectedPages,
  onTogglePage,
  onToggleAll,
  onOpenPage,
  onBookUpdate,
  onRequestDeleteBook,
}: {
  book: Book;
  selectedPages: number[];
  onTogglePage: (pageNum: number) => void;
  onToggleAll: () => void;
  onOpenPage: (pageNum: number) => void;
  onBookUpdate: (updated: Book) => void;
  onRequestDeleteBook: () => void;
}) {
  const { ui } = useLanguage();
  const toast = useToast();

  const [showAdder, setShowAdder] = useState(false);
  const [newItems, setNewItems] = useState<QueuedFile[]>([]);
  const [appending, setAppending] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [deletePageId, setDeletePageId] = useState<string | null>(null);

  const allSelected =
    book.chunks.length > 0 && selectedPages.length === book.chunks.length;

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
    onBookUpdate(updatedBook);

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
      onRequestDeleteBook();
      return;
    }
    await persistUpdatedChunks(remaining);
    toast.success(ui.album.pageRemoved);
  };

  const handleAppendPages = async () => {
    if (newItems.length === 0) return;
    setAppending(true);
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
        toast.error(`Added ${extracted.length}, skipped: ${failed.join("; ")}`);
      } else {
        toast.success(
          `Added ${extracted.length} new page${extracted.length === 1 ? "" : "s"}!`
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add pages");
    } finally {
      setAppending(false);
    }
  };

  const targetPageNum = deletePageId
    ? book.chunks.find((c) => c.id === deletePageId)?.pageNumber
    : null;

  return (
    <aside className="toem-card flex flex-col p-3.5 sm:p-4 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-104px)]">
      <ConfirmModal
        open={Boolean(deletePageId)}
        title={fmt(ui.album.removePageTitle, { page: targetPageNum ?? "" })}
        message={ui.album.removePageMsg}
        confirmLabel={ui.album.removeIt}
        cancelLabel={ui.common.keepIt}
        onConfirm={handleDeletePage}
        onCancel={() => setDeletePageId(null)}
      />

      {/* Panel header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-dashed border-[#d4d4cc]">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            {ui.book.sources}
          </p>
          <p className="font-toem-display text-[17px] font-bold text-[#121212] leading-tight">
            {book.pageCount} {book.pageCount === 1 ? ui.common.page : ui.common.pages}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdder((v) => !v)}
          className="toem-btn-ink inline-flex items-center gap-1 px-3 py-1.5 text-[11.5px] font-bold cursor-pointer"
        >
          {showAdder ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showAdder ? ui.album.close : ui.album.addPages}</span>
        </button>
      </div>

      {/* Inline Add Pages Drawer */}
      {showAdder && (
        <div className="mt-3 space-y-2.5 rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-2.5">
          <MultiPagePicker
            items={newItems}
            onChange={setNewItems}
            startPageNumber={book.chunks.length + 1}
            disabled={appending}
            compact
          />
          {appending && (
            <div className="space-y-1">
              <div className="font-toem-mono flex justify-between text-[10px] font-bold">
                <span className="truncate pr-1">{progressText}</span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full border border-[#121212] bg-white">
                <div
                  className="h-full bg-[#121212] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
          <button
            type="button"
            disabled={appending || newItems.length === 0}
            onClick={handleAppendPages}
            className="toem-btn-ink inline-flex w-full items-center justify-center gap-1.5 py-2 text-[12px] font-bold disabled:opacity-50 cursor-pointer"
          >
            {appending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{ui.album.extracting}</span>
              </>
            ) : (
              <>
                <UploadCloud className="h-3.5 w-3.5" />
                <span>
                  {newItems.length > 1
                    ? fmt(ui.album.extractAddMany, { count: newItems.length })
                    : ui.album.extractAddOne}
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Select all bar */}
      <div className="mt-3 flex items-center justify-between gap-2 px-1">
        <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66]">
          {fmt(ui.book.selectedCount, { count: selectedPages.length })}
        </span>
        <button
          type="button"
          onClick={onToggleAll}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#121212] hover:underline cursor-pointer"
        >
          <span>{ui.book.selectAll}</span>
          {allSelected ? (
            <CheckSquare className="h-3.5 w-3.5" />
          ) : (
            <Square className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Scrollable sources list */}
      <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {book.chunks.map((chunk) => {
          const checked = selectedPages.includes(chunk.pageNumber);
          const snippet = chunk.lines[0] || chunk.text.slice(0, 60);
          return (
            <div
              key={chunk.id}
              className={`group flex items-start gap-2 rounded-xl border-2 px-2.5 py-2 transition ${
                checked
                  ? "border-[#121212] bg-white shadow-[2px_2px_0_#121212]"
                  : "border-[#d4d4cc] bg-[#fafaf7] opacity-75"
              }`}
            >
              <button
                type="button"
                onClick={() => onOpenPage(chunk.pageNumber)}
                className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                title={ui.book.viewPage}
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#121212] bg-[#f4f4ee] text-[#121212]">
                  <FileText className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-toem-mono text-[10.5px] font-bold text-[#121212]">
                      {ui.common.pageUpper} {String(chunk.pageNumber).padStart(2, "0")}
                    </span>
                    <span className="font-toem-mono text-[9.5px] text-[#6b6b66]">
                      · {chunk.lines.length}L
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-[#454540]">{snippet}</p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1 pt-0.5">
                {book.chunks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDeletePageId(chunk.id)}
                    aria-label={`Remove page ${chunk.pageNumber}`}
                    className="rounded p-1 text-[#6b6b66] hover:bg-[#dc2626] hover:text-white transition cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTogglePage(chunk.pageNumber)}
                  aria-label={`Toggle page ${chunk.pageNumber}`}
                  className="text-[#121212] cursor-pointer"
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4" />
                  ) : (
                    <Square className="h-4 w-4 text-[#8a8a82]" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

