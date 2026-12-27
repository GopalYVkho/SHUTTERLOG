"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Camera,
  CheckSquare,
  Flame,
  Headphones,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Volume2,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { t } from "@/lib/i18n";
import {
  BuddyMascot,
  SleepyBookCat,
  StepChatArt,
  StepSnapArt,
  StepStarArt,
  ToemCampScene,
} from "@/components/ToemArtwork";
import { ConfirmModal } from "@/components/ConfirmModal";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { RevealCard } from "@/components/RevealSection";
import {
  deleteClientBook,
  getClientBooks,
  getClientProgress,
  purgeLegacyUnscopedKeys,
  setClientScope,
} from "@/lib/clientStore";
import type { ProgressState } from "@/lib/types";

interface DashboardData {
  storageMode?: "mysql" | "vercel-tmp" | "local-json";
  progress: ProgressState;
  books: { id: string; title: string; pageCount: number; language: string }[];
  todayLessons: { id: string; completed: boolean }[];
  reminder: { messageTa: string; messageEn: string } | null;
}

const POLAROID_TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];

export default function HomePage() {
  const { data: session, status: sessionStatus } = useSession();
  const { lang, aiLang, setAiLang } = useLanguage();
  const copy = t(lang);
  const toast = useToast();

  const [data, setData] = useState<DashboardData | null>(null);
  const [reminder, setReminder] = useState<{ messageTa: string; messageEn: string } | null>(null);
  const [loadingReminder, setLoadingReminder] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const loadDashboard = () => {
    purgeLegacyUnscopedKeys();
    setClientScope(session?.user?.id || "guest");

    const localBooks = getClientBooks().map((b) => ({
      id: b.id,
      title: b.title,
      pageCount: b.pageCount,
      language: b.language,
    }));
    const localProgress = getClientProgress();

    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((d: DashboardData) => {
        // When MySQL is active, the server DB is the single source of truth per user!
        if (d.storageMode === "mysql") {
          setData(d);
          if (d.reminder) setReminder(d.reminder);
          return;
        }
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
    if (sessionStatus === "loading") return;
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, sessionStatus]);

  const handleDeleteBook = (e: React.MouseEvent, id: string, title: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteTarget({ id, title });
  };

  const confirmDeleteBook = async () => {
    if (!deleteTarget) return;
    const { id, title } = deleteTarget;
    setDeleteTarget(null);
    deleteClientBook(id);
    await fetch(`/api/books/${id}`, { method: "DELETE" }).catch(() => {});
    toast.success(`Removed "${title}"!`);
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
      const msg = err instanceof Error ? err.message : "Could not load reminder";
      setReminderError(msg);
      toast.error(msg);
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

  const steps = [
    {
      num: "01",
      title: "Snap Your Book",
      desc: "Take 1 or more photos of any page (PDF, JPG, PNG, TIFF). SHUTTERLOG reads every line in order!",
      Art: StepSnapArt,
    },
    {
      num: "02",
      title: "Ask, Chat & Listen",
      desc: "Ask questions by text or voice, chat with your reading friend, or listen to a 2-voice Story Show.",
      Art: StepChatArt,
    },
    {
      num: "03",
      title: "Win Stars & Streaks",
      desc: "Flip 3 fun quiz cards each day, earn shiny XP stars, and keep your reading streak glowing!",
      Art: StepStarArt,
    },
  ];

  const features = [
    {
      icon: ImageIcon,
      title: "Pages",
      desc: "Add more photos anytime, sort page order, or remove blurry shots.",
    },
    {
      icon: Camera,
      title: "Ask Me!",
      desc: "Answers ONLY from your book — highlights the exact proof line!",
    },
    {
      icon: MessageCircle,
      title: "Chat Friend",
      desc: "A friendly buddy who talks about your book and remembers the chat.",
    },
    {
      icon: CheckSquare,
      title: "Fun Quiz",
      desc: "3D flip flashcards with confetti bursts when you nail the answer!",
    },
    {
      icon: Headphones,
      title: "Story Radio",
      desc: "Spinning cassette show where two hosts chat about your story.",
    },
    {
      icon: ShieldCheck,
      title: "No Guessing",
      desc: "If it's not on your page, SHUTTERLOG tells you honestly.",
    },
  ];

  return (
    <div className="space-y-8">
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove This Book?"
        message={
          deleteTarget
            ? `Bye-bye "${deleteTarget.title}"? All its pages, chats, and quiz stars will go away.`
            : ""
        }
        confirmLabel="Yes, Remove"
        cancelLabel="Keep It"
        onConfirm={confirmDeleteBook}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* HERO VIEWFINDER */}
      <section className="toem-card toem-viewfinder overflow-hidden p-6 sm:p-8">
        <div className="font-toem-mono flex flex-wrap items-center justify-between gap-2 pb-4 text-[11px] font-bold uppercase tracking-wider text-[#6b6b66]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626] animate-pulse" />
            HI EXPLORER!
          </span>
          <span>
            DAYS {String(progress.streak).padStart(2, "0")} · STARS {String(progress.xp).padStart(3, "0")} · QUIZ {lessonsDone}/3
          </span>
        </div>

        <div className="grid items-center gap-6 md:grid-cols-12">
          <div className="space-y-4 md:col-span-6">
            <span className="toem-stamp">
              <Stamp className="h-3.5 w-3.5" />
              Story Camp
            </span>

            <h1 className="font-toem-display text-[36px] font-bold leading-[1.06] tracking-tight text-[#121212] sm:text-[46px]">
              Snap a Page.
              <br />
              Make Reading Fun!
            </h1>

            <p className="max-w-md text-[15px] leading-relaxed text-[#3a3a36]">
              SHUTTERLOG turns photos of your books into a playful story world — ask questions,
              chat with a friend, flip quiz cards, and listen to your own mini radio show!
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/upload"
                className="toem-btn-ink inline-flex items-center gap-2 px-6 py-3 text-[14px] font-bold"
              >
                <Plus className="h-4 w-4" />
                <span>Add a Book!</span>
              </Link>
              <a
                href="#my-books"
                className="toem-btn inline-flex items-center gap-2 px-5 py-3 text-[14px] font-bold"
              >
                <span>My Books ({books.length})</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="toem-card-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-bold">
                <Flame className="h-4 w-4" />
                <span>{progress.streak}</span>
                <span className="text-[11px] font-normal text-[#6b6b66]">Days</span>
              </div>
              <div className="toem-card-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-bold">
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

      {/* MY STORY BOOKS SHELF */}
      <section id="my-books" data-tour="shelf" className="space-y-4 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
              MY SHELF · {books.length}
            </p>
            <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
              My Story Books
            </h2>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          <Link
            href="/upload"
            className="toem-polaroid toem-halftone flex min-h-[210px] flex-col items-center justify-center text-center"
          >
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-[#121212] bg-white px-5 py-4">
              <SleepyBookCat className="h-20 w-28" />
              <span className="mt-1 inline-flex items-center gap-1 rounded-full border-2 border-[#121212] bg-[#121212] px-3 py-1 text-[12px] font-bold text-white">
                <Plus className="h-3.5 w-3.5" />
                Add a Book!
              </span>
              <p className="font-toem-mono mt-1.5 text-[9.5px] font-bold text-[#6b6b66]">
                SNAP OR UPLOAD
              </p>
            </div>
          </Link>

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
                  {b.pageCount} {b.pageCount === 1 ? "PAGE" : "PAGES"} · {b.language}
                </p>
                <p className="font-toem-mono mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#121212] px-2.5 py-0.5 text-[9.5px] font-bold uppercase text-[#121212] group-hover:bg-[#121212] group-hover:text-white transition">
                  <Camera className="h-3 w-3" />
                  Open
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* HAPPY NOTE + VOICE PICKER */}
      <section data-tour="happy-note" className="toem-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            <Headphones className="h-3.5 w-3.5 text-[#121212]" />
            <span>HAPPY NOTE</span>
          </div>
          <p className="text-[14.5px] font-medium text-[#121212]">
            “{reminder
              ? aiLang === "ta"
                ? reminder.messageTa
                : reminder.messageEn
              : "Yay! Let's read a fun page today and win a shiny star!"}”
          </p>
          {reminderError && <p className="text-[12px] text-[#dc2626]">{reminderError}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            <span>New Note</span>
          </button>
          <button
            type="button"
            onClick={() => handleReminder(true)}
            disabled={loadingReminder}
            className="toem-btn-ink inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-bold cursor-pointer disabled:opacity-50"
          >
            <Volume2 className={`h-3.5 w-3.5 ${playingVoice ? "animate-pulse" : ""}`} />
            <span>Read to Me!</span>
          </button>
        </div>
      </section>

      {/* HOW TO USE (3 PLAYFUL COMIC STEPS) */}
      <section className="space-y-4">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            HOW IT WORKS
          </p>
          <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
            Start in 3 Easy Steps!
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((s, idx) => {
            const Art = s.Art;
            return (
              <RevealCard
                key={s.num}
                delayClass={idx === 1 ? "delay-1" : idx === 2 ? "delay-2" : ""}
              >
                <div className="toem-card toem-fun-card flex h-full flex-col p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-toem-mono inline-block rounded-lg border-2 border-[#121212] bg-[#121212] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      STEP {s.num}
                    </span>
                  </div>
                  <div className="toem-halftone flex items-center justify-center rounded-xl border-2 border-[#121212] py-3">
                    <Art className="toem-fun-icon h-20 w-28" />
                  </div>
                  <h3 className="font-toem-display text-[20px] font-bold text-[#121212]">
                    {s.title}
                  </h3>
                  <p className="text-[13.5px] leading-relaxed text-[#454540]">{s.desc}</p>
                </div>
              </RevealCard>
            );
          })}
        </div>
      </section>

      {/* WHAT'S INSIDE EVERY BOOK */}
      <section className="space-y-4">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            INSIDE EVERY BOOK
          </p>
          <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
            Cool Stuff You Can Do
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, idx) => {
            const Icon = f.icon;
            const delays = ["", "delay-1", "delay-2", "delay-3", "delay-4", "delay-5"];
            return (
              <RevealCard key={f.title} delayClass={delays[idx] ?? ""}>
                <div className="toem-card-sm toem-fun-card flex h-full items-start gap-3.5 p-4">
                  <span className="toem-fun-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#121212] bg-[#f4f4ee] text-[#121212]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-toem-display text-[17px] font-bold text-[#121212]">
                      {f.title}
                    </h3>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[#555550]">{f.desc}</p>
                  </div>
                </div>
              </RevealCard>
            );
          })}
        </div>
      </section>

      {/* OPTIONAL GOOGLE SIGN-IN CALLOUT */}
      <section className="toem-card toem-halftone p-5 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl border-2 border-[#121212] bg-white p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <BuddyMascot pose="party" className="hidden h-20 w-20 shrink-0 sm:block" />
            <div className="space-y-1">
              <span className="toem-stamp">OPTIONAL · NO WALL</span>
              <h2 className="font-toem-display text-[21px] font-bold text-[#121212]">
                {session?.user
                  ? "Your Books Are Saved!"
                  : "Want to Save Your Books Everywhere?"}
              </h2>
              <p className="max-w-lg text-[13.5px] leading-relaxed text-[#555550]">
                {session?.user
                  ? "Everything you upload, chat, and earn is tied to your Google account."
                  : "Guests can try every feature right now with zero login. Sign in with Google anytime to save your own private books, chats, XP, and daily streaks!"}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <GoogleSignInButton />
          </div>
        </div>
      </section>
    </div>
  );
}
