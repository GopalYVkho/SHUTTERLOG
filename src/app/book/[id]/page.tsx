"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  Camera,
  CheckSquare,
  Headphones,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { AlbumTab } from "@/components/notebook/AlbumTab";
import { SnapTab } from "@/components/notebook/SnapTab";
import { ChatTab } from "@/components/notebook/ChatTab";
import { QuestsTab } from "@/components/notebook/QuestsTab";
import { RadioTab } from "@/components/notebook/RadioTab";
import { getClientBook, getClientQA, saveClientBook, setClientScope } from "@/lib/clientStore";
import type { Book, QAEntry } from "@/lib/types";

type TabId = "album" | "snap" | "chat" | "quests" | "radio";

function NotebookContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();
  const { ui } = useLanguage();

  const initialTabParam = searchParams.get("tab");
  const initialTab: TabId =
    initialTabParam === "album" ||
    initialTabParam === "snap" ||
    initialTabParam === "chat" ||
    initialTabParam === "quests" ||
    initialTabParam === "radio"
      ? initialTabParam
      : "snap";

  const [tab, setTab] = useState<TabId>(initialTab);
  const [book, setBook] = useState<Book | null>(null);
  const [qaHistory, setQaHistory] = useState<QAEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!params?.id || sessionStatus === "loading") return;
    setClientScope(session?.user?.id || "guest");
    const bookId = params.id;
    setLoading(true);
    setNotFound(false);

    // Anonymous guests load strictly from this tab's sessionStorage
    if (!session?.user?.id) {
      const cached = getClientBook(bookId);
      if (cached) {
        setBook(cached);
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
          // Fallback to browser cache on Vercel when serverless containers don't share /tmp
          const cached = getClientBook(bookId);
          if (cached) {
            setBook(cached);
            setQaHistory(getClientQA(bookId));
          } else {
            setNotFound(true);
          }
          return;
        }
        const data = (await res.json()) as { book?: Book; qaHistory?: QAEntry[] };
        if (data?.book) {
          setBook(data.book);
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
          setQaHistory(getClientQA(bookId));
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setLoading(false));
  }, [params?.id, session?.user?.id, sessionStatus]);

  if (loading) {
    return (
      <div className="toem-card flex items-center justify-center gap-2 p-12 font-toem-mono text-[13px] font-bold">
        <Loader2 className="h-4 w-4 animate-spin" />
        {ui.book.opening}
      </div>
    );
  }

  if (notFound || !book) {
    return (
      <div className="toem-card p-10 text-center space-y-4">
        <p className="font-toem-display text-[22px] font-bold">
          {ui.book.notFound}
        </p>
        <Link href="/" className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-bold">
          <ArrowLeft className="h-4 w-4" />
          <span>{ui.common.backToCamp}</span>
        </Link>
      </div>
    );
  }

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "album", label: ui.book.tabs.album, icon: ImageIcon },
    { id: "snap", label: ui.book.tabs.snap, icon: Camera },
    { id: "chat", label: ui.book.tabs.chat, icon: MessageCircle },
    { id: "quests", label: ui.book.tabs.quests, icon: CheckSquare },
    { id: "radio", label: ui.book.tabs.radio, icon: Headphones },
  ];

  return (
    <div className="space-y-6">
      {/* Notebook Header + 4 Focused Tabs */}
      <div className="toem-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="toem-btn inline-flex h-9 w-9 shrink-0 items-center justify-center p-0"
              aria-label={ui.common.backToCamp}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                {ui.book.myBookLabel} · {book.pageCount} {book.pageCount === 1 ? ui.common.pageUpper : ui.common.pagesUpper}
              </p>
              <h1 className="font-toem-display truncate text-[19px] font-bold leading-tight text-[#121212] sm:text-[26px]">
                {book.title}
              </h1>
            </div>
          </div>
        </div>

        {/* NotebookLM-style TOEM 4-Tab Bar */}
        <div
          role="tablist"
          aria-label="Book activities"
          className="flex items-center gap-1.5 overflow-x-auto border-t-2 border-dashed border-[#d4d4cc] pb-1 pt-3 sm:gap-2"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[12.5px] font-bold transition cursor-pointer sm:gap-2 sm:border-[2.5px] sm:px-4 sm:py-2 sm:text-[13.5px] ${
                  active
                    ? "border-[#121212] bg-[#121212] text-white shadow-[2px_2px_0_rgba(18,18,18,0.2)] sm:shadow-[3px_3px_0_rgba(18,18,18,0.2)]"
                    : "border-[#121212] bg-white text-[#121212] hover:bg-[#f2f2ec]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {tab === "album" && <AlbumTab book={book} onBookUpdate={setBook} />}
      {tab === "snap" && (
        <SnapTab book={book} initialHistory={qaHistory} onHistoryChange={setQaHistory} />
      )}
      {tab === "chat" && <ChatTab book={book} />}
      {tab === "quests" && <QuestsTab book={book} />}
      {tab === "radio" && <RadioTab book={book} />}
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

