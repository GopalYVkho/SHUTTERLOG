"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Loader2,
  MessageCircle,
  Sparkles,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { SourcesPanel } from "@/components/notebook/SourcesPanel";
import { CenterWorkspace } from "@/components/notebook/CenterWorkspace";
import { StudioPanel, type StudioView } from "@/components/notebook/StudioPanel";
import { NewBookWorkspace } from "@/components/notebook/NewBookWorkspace";
import { AlbumTab } from "@/components/notebook/AlbumTab";
import { QuestsTab } from "@/components/notebook/QuestsTab";
import { RadioTab } from "@/components/notebook/RadioTab";
import { normalizeForMatch } from "@/lib/chunker";
import { fmt } from "@/lib/i18n";
import {
  deleteClientBook,
  getClientBook,
  getClientQA,
  saveClientBook,
  setClientScope,
} from "@/lib/clientStore";
import type { Book, Citation, QAEntry } from "@/lib/types";

type MobilePane = "sources" | "chat" | "studio";

function lineMatchesSnippet(line: string, snippet: string): boolean {
  if (!snippet.trim()) return false;
  const nl = normalizeForMatch(line);
  const ns = normalizeForMatch(snippet);
  if (!nl || !ns) return false;
  if (nl.includes(ns) || ns.includes(nl)) return true;

  const sTokens = ns.split(" ").filter((w) => w.length >= 3);
  if (sTokens.length === 0) return false;
  let hits = 0;
  for (const tok of sTokens) {
    if (nl.includes(tok)) hits++;
  }
  return hits / sTokens.length >= 0.55;
}

function NotebookContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, status: sessionStatus } = useSession();
  const { ui } = useLanguage();
  const toast = useToast();

  const initialTab = searchParams.get("tab");
  const initialStudioView: StudioView =
    initialTab === "quests" || initialTab === "radio" || initialTab === "album"
      ? initialTab
      : "chat";

  const [book, setBook] = useState<Book | null>(null);
  const [qaHistory, setQaHistory] = useState<QAEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // 3-panel NotebookLM-style state
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [studioView, setStudioView] = useState<StudioView>(initialStudioView);
  const [mobilePane, setMobilePane] = useState<MobilePane>("chat");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Inline Source Page Reader modal (with exact citation highlight)
  const [viewerPage, setViewerPage] = useState<number | null>(null);
  const [viewerSnippet, setViewerSnippet] = useState<string>("");
  const highlightRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (!params?.id || params.id === "new" || sessionStatus === "loading") return;
    setClientScope(session?.user?.id || "guest");
    const bookId = params.id;
    setLoading(true);
    setNotFound(false);

    // Anonymous guests load strictly from this tab's sessionStorage
    if (!session?.user?.id) {
      const cached = getClientBook(bookId);
      if (cached) {
        setBook(cached);
        setSelectedPages(cached.chunks.map((c) => c.pageNumber));
        setQaHistory(getClientQA(bookId));
      } else {
        setNotFound(true);
      }
      setLoading(false);
      return;
    }

    fetch(`/api/books/${bookId}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const cached = getClientBook(bookId);
          if (cached) {
            setBook(cached);
            setSelectedPages(cached.chunks.map((c) => c.pageNumber));
            setQaHistory(getClientQA(bookId));
          } else {
            setNotFound(true);
          }
          return;
        }
        const data = (await res.json()) as { book?: Book; qaHistory?: QAEntry[] };
        if (data?.book) {
          setBook(data.book);
          setSelectedPages(data.book.chunks.map((c) => c.pageNumber));
          saveClientBook(data.book);
          const serverQA = data.qaHistory ?? [];
          setQaHistory(serverQA.length > 0 ? serverQA : getClientQA(bookId));
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        const cached = getClientBook(bookId);
        if (cached) {
          setBook(cached);
          setSelectedPages(cached.chunks.map((c) => c.pageNumber));
          setQaHistory(getClientQA(bookId));
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setLoading(false));
  }, [params?.id, session?.user?.id, sessionStatus]);

  useEffect(() => {
    if (viewerPage !== null && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [viewerPage, viewerSnippet]);

  const filteredBook = useMemo<Book | null>(() => {
    if (!book) return null;
    if (selectedPages.length === 0) return { ...book, chunks: [], pageCount: 0 };
    const set = new Set(selectedPages);
    const subset = book.chunks.filter((c) => set.has(c.pageNumber));
    return { ...book, chunks: subset, pageCount: subset.length };
  }, [book, selectedPages]);

  const handleBookUpdate = (updated: Book) => {
    setBook(updated);
    setSelectedPages(updated.chunks.map((c) => c.pageNumber));
  };

  const handleTogglePage = (pageNum: number) => {
    setSelectedPages((prev) =>
      prev.includes(pageNum) ? prev.filter((p) => p !== pageNum) : [...prev, pageNum].sort((a, b) => a - b)
    );
  };

  const handleToggleAll = () => {
    if (!book) return;
    if (selectedPages.length === book.chunks.length) setSelectedPages([]);
    else setSelectedPages(book.chunks.map((c) => c.pageNumber));
  };

  const handleOpenPage = (pageNum: number) => {
    setViewerSnippet("");
    setViewerPage(pageNum);
  };

  const handleCitationClick = (c: Citation) => {
    setViewerSnippet(c.snippet);
    setViewerPage(c.pageNumber);
  };

  const handleSelectStudioView = (view: StudioView) => {
    setStudioView(view);
    setMobilePane("chat"); // bring the created item / view front and center on mobile
  };

  const handleDeleteBook = async () => {
    if (!book) return;
    setConfirmDeleteOpen(false);
    deleteClientBook(book.id);
    await fetch(`/api/books/${book.id}`, { method: "DELETE" }).catch(() => {});
    toast.success(fmt(ui.home.removedBookToast, { title: book.title }));
    router.push("/");
  };

  if (params?.id === "new") {
    return <NewBookWorkspace />;
  }

  if (loading) {
    return (
      <div className="toem-card flex items-center justify-center gap-2 p-12 font-toem-mono text-[13px] font-bold">
        <Loader2 className="h-4 w-4 animate-spin" />
        {ui.book.opening}
      </div>
    );
  }

  if (notFound || !book || !filteredBook) {
    return (
      <div className="toem-card p-10 text-center space-y-4">
        <p className="font-toem-display text-[22px] font-bold">{ui.book.notFound}</p>
        <Link
          href="/"
          className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-bold"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{ui.common.backToCamp}</span>
        </Link>
      </div>
    );
  }

  const viewerChunk =
    viewerPage !== null ? book.chunks.find((c) => c.pageNumber === viewerPage) : null;
  const viewerIdx = viewerChunk
    ? book.chunks.findIndex((c) => c.pageNumber === viewerChunk.pageNumber)
    : -1;

  return (
    <div className="space-y-3 sm:space-y-4">
      <ConfirmModal
        open={confirmDeleteOpen}
        title={ui.home.removeBookTitle}
        message={fmt(ui.home.removeBookMsg, { title: book.title })}
        confirmLabel={ui.common.yesRemove}
        cancelLabel={ui.common.keepIt}
        onConfirm={handleDeleteBook}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      {/* Mobile 3-pane switcher (Sources | Ask & Chat | Studio) */}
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

      {/* NotebookLM-inspired 3-Panel Grid (TOEM ink-on-paper style!) */}
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_270px] lg:items-start">
        {/* LEFT PANEL: Sources / Pages */}
        <div className={mobilePane === "sources" ? "block" : "hidden lg:block"}>
          <SourcesPanel
            book={book}
            selectedPages={selectedPages}
            onTogglePage={handleTogglePage}
            onToggleAll={handleToggleAll}
            onOpenPage={handleOpenPage}
            onBookUpdate={handleBookUpdate}
            onRequestDeleteBook={() => setConfirmDeleteOpen(true)}
          />
        </div>

        {/* CENTER PANEL: Ask & Chat (or expanded Studio tool view) */}
        <div className={`min-w-0 ${mobilePane === "chat" ? "block" : "hidden lg:block"}`}>
          {studioView === "chat" ? (
            <CenterWorkspace
              book={book}
              filteredBook={filteredBook}
              selectedCount={selectedPages.length}
              initialHistory={qaHistory}
              onHistoryChange={setQaHistory}
              onCitationClick={handleCitationClick}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStudioView("chat")}
                  className="toem-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-bold cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{ui.book.backToChat}</span>
                </button>
                <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66]">
                  {studioView === "quests"
                    ? ui.book.tabs.quests
                    : studioView === "radio"
                      ? ui.book.tabs.radio
                      : ui.book.tabs.album}
                </span>
              </div>

              {studioView === "quests" && (
                <QuestsTab book={filteredBook.chunks.length > 0 ? filteredBook : book} />
              )}
              {studioView === "radio" && (
                <RadioTab book={filteredBook.chunks.length > 0 ? filteredBook : book} />
              )}
              {studioView === "album" && (
                <AlbumTab book={book} onBookUpdate={handleBookUpdate} />
              )}
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Studio Tools */}
        <div className={mobilePane === "studio" ? "block" : "hidden lg:block"}>
          <StudioPanel
            activeView={studioView}
            onSelectView={handleSelectStudioView}
          />
        </div>
      </div>

      {/* Inline Source Page Reader Modal (spiral field-notebook style!) */}
      {viewerChunk && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={ui.book.sourceViewerTitle}
          onClick={() => setViewerPage(null)}
        >
          <div
            className="anim-pop-in toem-card toem-notebook-dots relative flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden py-4 pl-8 pr-4 shadow-[7px_7px_0_#121212] sm:py-5 sm:pl-10 sm:pr-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-3">
              <div>
                <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                  {ui.book.sourceViewerTitle}
                </p>
                <h2 className="font-toem-display text-[20px] font-bold text-[#121212]">
                  {ui.common.page} {String(viewerChunk.pageNumber).padStart(2, "0")} /{" "}
                  {String(book.chunks.length).padStart(2, "0")}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setViewerPage(null)}
                aria-label={ui.common.close}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121212] bg-white hover:bg-[#121212] hover:text-white transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1 text-[14.5px] leading-[1.75] text-[#121212]">
              {viewerChunk.lines.map((line, idx) => {
                const isMatch = lineMatchesSnippet(line, viewerSnippet);
                const isFirstMatch =
                  isMatch &&
                  !viewerChunk.lines
                    .slice(0, idx)
                    .some((prev) => lineMatchesSnippet(prev, viewerSnippet));
                return (
                  <p
                    key={idx}
                    ref={isFirstMatch ? highlightRef : null}
                    className={isMatch ? "citation-highlight font-bold" : "px-1"}
                  >
                    {line}
                  </p>
                );
              })}
            </div>

            {book.chunks.length > 1 && (
              <div className="mt-3 flex items-center justify-between border-t-2 border-dashed border-[#d4d4cc] pt-3">
                <button
                  type="button"
                  disabled={viewerIdx <= 0}
                  onClick={() => {
                    setViewerSnippet("");
                    setViewerPage(book.chunks[viewerIdx - 1].pageNumber);
                  }}
                  className="toem-btn inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{ui.quests.prev}</span>
                </button>
                <button
                  type="button"
                  disabled={viewerIdx < 0 || viewerIdx >= book.chunks.length - 1}
                  onClick={() => {
                    setViewerSnippet("");
                    setViewerPage(book.chunks[viewerIdx + 1].pageNumber);
                  }}
                  className="toem-btn inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  <span>{ui.quests.next}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BookWorkspacePage() {
  return (
    <Suspense fallback={<div className="p-8 font-toem-mono text-[13px]">LOADING...</div>}>
      <NotebookContent />
    </Suspense>
  );
}
