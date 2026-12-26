"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Flame,
  Headphones,
  Loader2,
  Plus,
  Sparkles,
  Stamp,
  Trash2,
  Volume2,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { t } from "@/lib/i18n";
import { ToemCampScene } from "@/components/ToemArtwork";
import { ConfirmModal } from "@/components/ConfirmModal";
import { deleteClientBook, getClientBooks, getClientProgress } from "@/lib/clientStore";
import type { ProgressState } from "@/lib/types";

interface DashboardData {
  progress: ProgressState;
  books: { id: string; title: string; pageCount: number; language: string }[];
  todayLessons: { id: string; completed: boolean }[];
  reminder: { messageTa: string; messageEn: string } | null;
}

const POLAROID_TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];

export default function HomePage() {
  const { lang, aiLang, setAiLang } = useLanguage();
  const copy = t(lang);

  const [data, setData] = useState<DashboardData | null>(null);
  const [reminder, setReminder] = useState<{ messageTa: string; messageEn: string } | null>(null);
  const [loadingReminder, setLoadingReminder] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const loadDashboard = () => {
    const localBooks = getClientBooks().map((b) => ({
      id: b.id,
      title: b.title,
      pageCount: b.pageCount,
      language: b.language,
    }));
    const localProgress = getClientProgress();

    fetch("/api/dashboard")
      .then((res) => res.json())
      .then((d: DashboardData) => {
        // Merge server books with browser-cached books so Vercel serverless /tmp never loses books
        const seen = new Set<string>();
        const mergedBooks: DashboardData["books"] = [];
        for (const b of [...(d.books ?? []), ...localBooks]) {
          if (!seen.has(b.id)) {
            seen.add(b.id);
            mergedBooks.push(b);
          }
        }
        const bestProgress =
          localProgress && localProgress.xp > (d.progress?.xp ?? 0)
            ? localProgress
            : d.progress;
        setData({ ...d, books: mergedBooks, progress: bestProgress });
        if (d.reminder) setReminder(d.reminder);
      })
      .catch(() => {
        if (localBooks.length > 0) {
          setData({
            progress: localProgress ?? {
              xp: 0,
              streak: 0,
              pagesReadToday: 0,
              dailyGoalPages: 5,
              completedLessonsTotal: 0,
              audioPlayedCount: 0,
              lastActiveDate: null,
            },
            books: localBooks,
            todayLessons: [],
            reminder: null,
          });
        }
      });
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleDeleteBook = (e: React.MouseEvent, id: string, title: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteTarget({ id, title });
  };

  const confirmDeleteBook = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    deleteClientBook(id);
    await fetch(`/api/books/${id}`, { method: "DELETE" }).catch(() => {});
    loadDashboard();
  };

  const handleReminder = async (withVoice: boolean) => {
    setLoadingReminder(true);
    setReminderError(null);
    try {
      const res = await fetch("/api/sarvam/reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          withVoice,
          force: false,
          voiceLang: aiLang === "ta" ? "ta-IN" : "en-IN",
        }),
      });
      const json = (await res.json()) as {
        messageTa?: string;
        messageEn?: string;
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Reminder failed");
      if (json.messageTa) {
        setReminder({ messageTa: json.messageTa, messageEn: json.messageEn || json.messageTa });
      }
      if (json.audioBase64 && json.mimeType) {
        const audio = new Audio(`data:${json.mimeType};base64,${json.audioBase64}`);
        setPlayingVoice(true);
        audio.onended = () => setPlayingVoice(false);
        audio.onerror = () => setPlayingVoice(false);
        await audio.play();
      }
    } catch (err) {
      setReminderError(err instanceof Error ? err.message : "Could not load reminder");
    } finally {
      setLoadingReminder(false);
    }
  };

  const progress = data?.progress ?? {
    xp: 0,
    streak: 0,
    pagesReadToday: 0,
    dailyGoalPages: 5,
    completedLessonsTotal: 0,
    audioPlayedCount: 0,
    lastActiveDate: null,
  };
  const books = data?.books ?? [];
  const lessonsDone = (data?.todayLessons ?? []).filter((l) => l.completed).length;

  return (
    <div className="space-y-8">
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Notebook?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.title}" along with its pages, Q&A, chat, and lessons?`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDeleteBook}
        onCancel={() => setDeleteTarget(null)}
      />
      {/* CAMP HERO: Crisp TOEM Viewfinder */}
      <section className="toem-card toem-viewfinder overflow-hidden p-6 sm:p-8">
        <div className="font-toem-mono flex flex-wrap items-center justify-between gap-2 pb-4 text-[11px] font-bold uppercase tracking-wider text-[#6b6b66]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626] animate-pulse" />
            REC · READING CAMP
          </span>
          <span>
            STREAK {String(progress.streak).padStart(2, "0")} · XP {String(progress.xp).padStart(3, "0")} · QUESTS {lessonsDone}/3
          </span>
        </div>

        <div className="grid items-center gap-6 md:grid-cols-12">
          <div className="space-y-4 md:col-span-6">
            <span className="toem-stamp">
              <Stamp className="h-3.5 w-3.5" />
              {lang === "ta" ? "தமிழ் புத்தக முகாம்" : "Reading Camp"}
            </span>

            <h1 className="font-toem-display text-[36px] font-bold leading-[1.08] tracking-tight text-[#121212] sm:text-[44px]">
              {lang === "ta" ? (
                <>
                  உங்கள் புத்தக
                  <br />
                  குறிப்பேடுகள்
                </>
              ) : (
                <>
                  Your Reading
                  <br />
                  Notebooks
                </>
              )}
            </h1>

            <p className="max-w-md text-[15px] leading-relaxed text-[#3a3a36]">
              {lang === "ta"
                ? "கீழே உள்ள ஒரு புத்தகத்தைத் திறக்கவும் — Album, Snap Q&A, Quests, Radio அனைத்தும் உள்ளே இருக்கும்."
                : "Open any book notebook below to access its Album, Snap Q&A, daily Quests, and Tamil Radio."}
            </p>

            {/* Compact stats */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="toem-card-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold">
                <Flame className="h-4 w-4" />
                <span>{progress.streak}</span>
                <span className="text-[11px] font-normal text-[#6b6b66]">{copy.home.streakLabel}</span>
              </div>
              <div className="toem-card-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold">
                <Zap className="h-4 w-4" />
                <span className="font-toem-mono">{progress.xp} XP</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-6">
            <div className="rounded-2xl border-[2.5px] border-[#121212] bg-[#f8f8f5] p-3">
              <ToemCampScene className="h-auto w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* NOTEBOOKLM-STYLE: Your Book Snapshots Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
              NOTEBOOKS · {books.length}
            </p>
            <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
              {lang === "ta" ? "Your Book Snapshots" : "Your Book Snapshots"}
            </h2>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {/* Create New Notebook Card (always first, just like NotebookLM!) */}
          <Link
            href="/upload"
            className="toem-polaroid toem-halftone flex min-h-[210px] flex-col items-center justify-center text-center"
          >
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-[#121212] bg-white px-5 py-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#121212] bg-[#121212] text-white">
                <Plus className="h-6 w-6" />
              </span>
              <p className="mt-3 text-[15px] font-bold text-[#121212]">
                {lang === "ta" ? "புதிய புத்தகம் சேர்" : "New Notebook"}
              </p>
              <p className="font-toem-mono mt-0.5 text-[10px] font-bold text-[#6b6b66]">
                PDF / PHOTO
              </p>
            </div>
          </Link>

          {/* Existing Book Notebooks */}
          {books.map((b, idx) => (
            <Link
              key={b.id}
              href={`/book/${b.id}`}
              className={`toem-polaroid group relative flex min-h-[210px] flex-col justify-between ${
                POLAROID_TILTS[idx % POLAROID_TILTS.length]
              }`}
            >
              <div className="toem-halftone relative flex h-28 items-center justify-center rounded-[3px] border-2 border-[#121212]">
                <span className="font-toem-display flex h-14 w-14 items-center justify-center rounded-xl border-2 border-[#121212] bg-white text-[26px] font-bold text-[#121212]">
                  {b.title.slice(0, 1).toUpperCase()}
                </span>

                {/* Trash delete button right on the card! */}
                <button
                  type="button"
                  onClick={(e) => handleDeleteBook(e, b.id, b.title)}
                  aria-label={`Delete ${b.title}`}
                  title={copy.common.delete}
                  className="absolute right-2 top-2 rounded-md border-2 border-[#121212] bg-white p-1.5 text-[#121212] opacity-85 transition hover:bg-[#dc2626] hover:border-[#dc2626] hover:text-white hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 text-center">
                <p className="truncate text-[15px] font-bold text-[#121212]">{b.title}</p>
                <p className="font-toem-mono mt-0.5 text-[10px] font-bold text-[#6b6b66]">
                  {b.pageCount} {copy.common.pages.toUpperCase()} · {b.language}
                </p>
                <p className="font-toem-mono mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#121212] px-2.5 py-0.5 text-[9.5px] font-bold uppercase text-[#121212] group-hover:bg-[#121212] group-hover:text-white transition">
                  <Camera className="h-3 w-3" />
                  {lang === "ta" ? "திற" : "Open"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Compact Camp Radio Reminder Strip */}
      <section className="toem-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            <Headphones className="h-3.5 w-3.5 text-[#121212]" />
            <span>CAMP RADIO · 105B + BULBUL</span>
          </div>
          <p className="text-[14.5px] font-medium text-[#121212]">
            “{reminder
              ? aiLang === "ta"
                ? reminder.messageTa
                : reminder.messageEn
              : "Let's read for 5 cozy minutes today. Open a notebook and start your quests!"}”
          </p>
          {reminderError && <p className="text-[12px] text-[#dc2626]">{reminderError}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Voice language picker right inside Camp Radio */}
          <div
            className="inline-flex overflow-hidden rounded-full border-[2.5px] border-[#121212] bg-white"
            role="group"
            aria-label="Voice language"
          >
            <button
              type="button"
              onClick={() => setAiLang("en")}
              className={`px-3 py-1.5 text-[11.5px] font-bold transition cursor-pointer ${
                aiLang === "en" ? "bg-[#121212] text-white" : "text-[#121212] hover:bg-[#f2f2ec]"
              }`}
            >
              EN Voice
            </button>
            <button
              type="button"
              onClick={() => setAiLang("ta")}
              className={`px-3 py-1.5 text-[11.5px] font-bold transition cursor-pointer ${
                aiLang === "ta" ? "bg-[#121212] text-white" : "text-[#121212] hover:bg-[#f2f2ec]"
              }`}
            >
              தமிழ் Voice
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleReminder(false)}
            disabled={loadingReminder}
            className="toem-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-bold cursor-pointer disabled:opacity-50"
          >
            {loadingReminder ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{copy.home.reminderBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => handleReminder(true)}
            disabled={loadingReminder}
            className="toem-btn-ink inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-bold cursor-pointer disabled:opacity-50"
          >
            <Volume2 className={`h-3.5 w-3.5 ${playingVoice ? "animate-pulse" : ""}`} />
            <span>{copy.home.listenBtn}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
