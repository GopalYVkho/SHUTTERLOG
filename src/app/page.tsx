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
import { fmt } from "@/lib/i18n";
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
import { getLanguageMeta, SUPPORTED_LANGUAGES, type VoiceLangCode } from "@/lib/languages";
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
  isGuest?: boolean;
  progress: ProgressState;
  books: { id: string; title: string; pageCount: number; language: string }[];
  todayLessons: { id: string; completed: boolean }[];
  reminder: { messageTa: string; messageEn: string } | null;
}

const POLAROID_TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];

export default function HomePage() {
  const { data: session, status: sessionStatus } = useSession();
  const { voiceLang, setVoiceLang, ui } = useLanguage();
  const toast = useToast();

  const [data, setData] = useState<DashboardData | null>(null);
  const [reminder, setReminder] = useState<string | null>(null);
  const [reminderLang, setReminderLang] = useState<VoiceLangCode>(voiceLang);
  const [loadingReminder, setLoadingReminder] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const loadDashboard = () => {
    purgeLegacyUnscopedKeys();
    const isSignedIn = Boolean(session?.user?.id);
    setClientScope(session?.user?.id || "guest");

    const localBooks = getClientBooks().map((b) => ({
      id: b.id,
      title: b.title,
      pageCount: b.pageCount,
      language: b.language,
    }));
    const localProgress = getClientProgress();

    // Anonymous guests keep everything strictly in this tab's sessionStorage
    if (!isSignedIn) {
      setData({
        isGuest: true,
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
      return;
    }

    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((d: DashboardData) => {
        // When MySQL is active for signed-in users, DB is the single source of truth!
        if (d.storageMode === "mysql") {
          setData(d);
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
      })
      .catch(() => {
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
    toast.success(fmt(ui.home.removedBookToast, { title }));
    loadDashboard();
  };

  const handleReminder = async (withVoice: boolean, langOverride?: VoiceLangCode) => {
    const activeLang = langOverride ?? voiceLang;
    setLoadingReminder(true);
    setReminderError(null);
    try {
      const res = await fetch("/api/sarvam/reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          withVoice,
          force: false,
          voiceLang: activeLang,
        }),
      });
      const json = (await res.json()) as {
        message?: string;
        messageEn?: string;
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Reminder failed");
      const text = json.message || json.messageEn;
      if (text) {
        setReminder(text);
        setReminderLang(activeLang);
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

  const handleLanguageSelect = (next: VoiceLangCode) => {
    setVoiceLang(next);
    // Clear old-language message and fetch fresh note in the selected language
    setReminder(null);
    setReminderLang(next);
    handleReminder(false, next);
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
    { ...ui.home.steps[0], Art: StepSnapArt },
    { ...ui.home.steps[1], Art: StepChatArt },
    { ...ui.home.steps[2], Art: StepStarArt },
  ];

  const featureIcons = [ImageIcon, Camera, MessageCircle, CheckSquare, Headphones, ShieldCheck];
  const features = ui.home.features.map((f, idx) => ({
    icon: featureIcons[idx] ?? ShieldCheck,
    title: f.title,
    desc: f.desc,
  }));

  return (
    <div className="space-y-8">
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={ui.home.removeBookTitle}
        message={
          deleteTarget
            ? fmt(ui.home.removeBookMsg, { title: deleteTarget.title })
            : ""
        }
        confirmLabel={ui.common.yesRemove}
        cancelLabel={ui.common.keepIt}
        onConfirm={confirmDeleteBook}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* HERO VIEWFINDER */}
      <section className="toem-card toem-viewfinder overflow-hidden p-4 sm:p-8">
        <div className="font-toem-mono flex flex-wrap items-center justify-between gap-2 pb-3 text-[10px] font-bold uppercase tracking-wider text-[#6b6b66] sm:pb-4 sm:text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626] animate-pulse" />
            {ui.home.hiExplorer}
          </span>
          <span className="break-words">
            {ui.home.daysShort} {String(progress.streak).padStart(2, "0")} · {ui.home.starsShort} {String(progress.xp).padStart(3, "0")} · {ui.home.quizShort} {lessonsDone}/3
          </span>
        </div>

        <div className="grid items-center gap-5 md:grid-cols-12 md:gap-6">
          <div className="min-w-0 space-y-3.5 md:col-span-6 md:space-y-4">
            <span className="toem-stamp">
              <Stamp className="h-3.5 w-3.5" />
              {ui.home.storyCamp}
            </span>

            <h1 className="font-toem-display break-words text-[27px] font-bold leading-[1.15] tracking-tight text-[#121212] sm:text-[44px] sm:leading-[1.12]">
              {ui.home.heroLine1}
              <br />
              {ui.home.heroLine2}
            </h1>

            <p className="max-w-md text-[14px] leading-relaxed text-[#3a3a36] sm:text-[15px]">
              {ui.home.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:gap-3">
              <Link
                href="/upload"
                className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-bold sm:px-6 sm:py-3 sm:text-[14px]"
              >
                <Plus className="h-4 w-4" />
                <span>{ui.home.addBookBtn}</span>
              </Link>
              <a
                href="#my-books"
                className="toem-btn inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-bold sm:px-5 sm:py-3 sm:text-[14px]"
              >
                <span>{ui.home.myBooksBtn} ({books.length})</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="toem-card-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-bold">
                <Flame className="h-4 w-4" />
                <span>{progress.streak}</span>
                <span className="text-[11px] font-normal text-[#6b6b66]">{ui.home.daysLabel}</span>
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
              {ui.home.myShelfEyebrow} · {books.length}
            </p>
            <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
              {ui.home.myShelfTitle}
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
                {ui.home.addBookBtn}
              </span>
              <p className="font-toem-mono mt-1.5 text-[9.5px] font-bold text-[#6b6b66]">
                {ui.home.snapOrUpload}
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
                  aria-label={`${ui.common.delete} ${b.title}`}
                  title={ui.common.delete}
                  className="absolute right-2 top-2 rounded-md border-2 border-[#121212] bg-white p-1.5 text-[#121212] opacity-85 transition hover:bg-[#dc2626] hover:border-[#dc2626] hover:text-white hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 text-center">
                <p className="truncate text-[15px] font-bold text-[#121212]">{b.title}</p>
                <p className="font-toem-mono mt-0.5 text-[10px] font-bold text-[#6b6b66]">
                  {b.pageCount} {b.pageCount === 1 ? ui.common.pageUpper : ui.common.pagesUpper} · {b.language}
                </p>
                <p className="font-toem-mono mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#121212] px-2.5 py-0.5 text-[9.5px] font-bold uppercase text-[#121212] group-hover:bg-[#121212] group-hover:text-white transition">
                  <Camera className="h-3 w-3" />
                  {ui.common.open}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* HAPPY NOTE + 5-LANGUAGE PICKER */}
      <section data-tour="happy-note" className="toem-card p-4 space-y-3.5 sm:p-5 sm:space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
              <Headphones className="h-3.5 w-3.5 text-[#121212]" />
              <span>{ui.home.happyNoteEyebrow} · {getLanguageMeta(voiceLang).nativeLabel}</span>
            </div>
            <p className="text-[15px] font-medium leading-relaxed text-[#121212]">
              “{reminder && reminderLang === voiceLang
                ? reminder
                : getLanguageMeta(voiceLang).fallbackReminder}”
            </p>
            {reminderError && <p className="text-[12px] text-[#dc2626]">{reminderError}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              <span>{ui.home.newNote}</span>
            </button>
            <button
              type="button"
              onClick={() => handleReminder(true)}
              disabled={loadingReminder}
              className="toem-btn-ink inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Volume2 className={`h-3.5 w-3.5 ${playingVoice ? "animate-pulse" : ""}`} />
              <span>{ui.home.readToMe}</span>
            </button>
          </div>
        </div>

        {/* 5-Language selector strip */}
        <div
          className="flex flex-wrap items-center gap-1.5 border-t-2 border-dashed border-[#e2e2da] pt-3 sm:gap-2"
          role="group"
          aria-label={ui.voiceModal.title}
        >
          <span className="font-toem-mono mr-0.5 text-[10px] font-bold uppercase text-[#6b6b66] sm:mr-1">
            {ui.home.languageLabel}
          </span>
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              disabled={loadingReminder}
              onClick={() => handleLanguageSelect(l.code)}
              className={`rounded-full border-2 border-[#121212] px-2.5 py-1 text-[11.5px] font-bold transition cursor-pointer disabled:opacity-50 sm:px-3 sm:text-[12px] ${
                voiceLang === l.code
                  ? "bg-[#121212] text-white"
                  : "bg-white text-[#121212] hover:bg-[#f2f2ec]"
              }`}
            >
              {l.nativeLabel}
            </button>
          ))}
        </div>
      </section>

      {/* HOW TO USE (3 PLAYFUL COMIC STEPS) */}
      <section className="space-y-4">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            {ui.home.howItWorksEyebrow}
          </p>
          <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
            {ui.home.howItWorksTitle}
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
                      {ui.home.stepPrefix} {s.num}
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
            {ui.home.insideBookEyebrow}
          </p>
          <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
            {ui.home.insideBookTitle}
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, idx) => {
            const Icon = f.icon;
            const delays = ["", "delay-1", "delay-2", "delay-3", "delay-4", "delay-5"];
            return (
              <RevealCard key={`${idx}-${f.title}`} delayClass={delays[idx] ?? ""}>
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
              <span className="toem-stamp">{ui.home.signInEyebrow}</span>
              <h2 className="font-toem-display text-[21px] font-bold text-[#121212]">
                {session?.user
                  ? ui.home.signInTitleSignedIn
                  : ui.home.signInTitleGuest}
              </h2>
              <p className="max-w-lg text-[13.5px] leading-relaxed text-[#555550]">
                {session?.user
                  ? ui.home.signInDescSignedIn
                  : ui.home.signInDescGuest}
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
