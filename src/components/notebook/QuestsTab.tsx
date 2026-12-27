"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  HelpCircle,
  Loader2,
  RefreshCw,
  RotateCw,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { t } from "@/lib/i18n";
import {
  CelebrationBurst,
  type CelebrationPayload,
} from "@/components/notebook/CelebrationBurst";
import { BuddyMascot } from "@/components/ToemArtwork";
import {
  getClientLessons,
  getClientProgress,
  saveClientLessons,
  saveClientProgress,
} from "@/lib/clientStore";
import { MODEL_LIMITS } from "@/lib/validation";
import type { Book, DailyLesson, ProgressState } from "@/lib/types";

export function QuestsTab({ book }: { book: Book }) {
  const bookId = book.id;
  const { lang } = useLanguage();
  const copy = t(lang);
  const toast = useToast();

  const [lessons, setLessons] = useState<DailyLesson[]>([]);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  // Flashcard deck state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Crispy XP & Streak celebration state
  const [xpBounce, setXpBounce] = useState(false);
  const [streakBounce, setStreakBounce] = useState(false);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);

  const clearCelebration = useCallback(() => setCelebration(null), []);

  useEffect(() => {
    Promise.all([
      fetch(`/api/sarvam/lessons?bookId=${bookId}`).then((r) => r.json()),
      fetch("/api/books").then((r) => r.json()),
    ])
      .then(([lData, bData]: [{ lessons?: DailyLesson[] }, { progress?: ProgressState }]) => {
        const serverList = lData.lessons ?? [];
        const localList = getClientLessons(bookId);
        const list = serverList.length > 0 ? serverList : localList;
        setLessons(list);
        const firstPending = list.findIndex((l) => !l.completed);
        setCardIdx(firstPending >= 0 ? firstPending : 0);
        const localProgress = getClientProgress();
        const serverProgress = bData.progress;
        if (localProgress && (!serverProgress || localProgress.xp > serverProgress.xp)) {
          setProgress(localProgress);
        } else if (serverProgress) {
          setProgress(serverProgress);
        }
      })
      .catch(() => {
        const localList = getClientLessons(bookId);
        setLessons(localList);
        const lp = getClientProgress();
        if (lp) setProgress(lp);
      })
      .finally(() => setLoading(false));
  }, [bookId]);

  const handleGenerate = async (force = false) => {
    setGenerating(true);
    setError(null);
    setFlipped(false);
    try {
      const res = await fetch("/api/sarvam/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, force, bookSnapshot: book }),
      });
      const data = (await res.json()) as { lessons?: DailyLesson[]; error?: string };
      if (!res.ok || !data.lessons) throw new Error(data.error || "Failed to generate lessons");
      setLessons(data.lessons);
      saveClientLessons(bookId, data.lessons);
      setCardIdx(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate lessons";
      setError(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleGrade = async (lesson: DailyLesson) => {
    const userAnswer = (answers[lesson.id] || "").trim();
    if (!userAnswer) return;

    const prevStreak = progress?.streak ?? 0;
    const prevCompletedCount = lessons.filter((l) => l.completed).length;

    setGradingId(lesson.id);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: lesson.id, userAnswer, lessonSnapshot: lesson }),
      });
      const data = (await res.json()) as {
        lesson?: DailyLesson;
        xpAwarded?: number;
        progress?: ProgressState;
        error?: string;
      };
      if (!res.ok || !data.lesson) throw new Error(data.error || "Grading failed");

      const updatedLessons = lessons.map((l) => (l.id === lesson.id ? data.lesson! : l));
      setLessons(updatedLessons);
      saveClientLessons(bookId, updatedLessons);
      if (data.progress) {
        setProgress(data.progress);
        saveClientProgress(data.progress);
      }

      if (data.xpAwarded && data.xpAwarded > 0) {
        const newStreak = data.progress?.streak ?? prevStreak;
        const streakExtended = newStreak > prevStreak;
        const newCompletedCount = updatedLessons.filter((l) => l.completed).length;
        const allDone = newCompletedCount === updatedLessons.length && prevCompletedCount < updatedLessons.length;

        // Trigger crisp badge bounce
        setXpBounce(false);
        setTimeout(() => setXpBounce(true), 10);
        if (streakExtended) {
          setStreakBounce(false);
          setTimeout(() => setStreakBounce(true), 10);
        }

        // Fire crispy Duolingo-meets-TOEM celebration overlay!
        setCelebration({
          id: Date.now(),
          xpAdded: data.xpAwarded,
          streakExtended,
          newStreak,
          allDone,
          lang,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Grading failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setGradingId(null);
    }
  };

  const goCard = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= lessons.length) return;
    setFlipped(false);
    setCardIdx(nextIdx);
  };

  const completedCount = lessons.filter((l) => l.completed).length;
  const currentLesson = lessons[cardIdx];

  if (loading) {
    return <p className="font-toem-mono p-6 text-[13px]">{copy.common.loading}</p>;
  }

  return (
    <div className="space-y-6">
      <CelebrationBurst payload={celebration} onDone={clearCelebration} />

      {/* Top HUD Bar */}
      <div className="toem-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            3 FUN CARDS!
          </p>
          <h2 className="font-toem-display text-[22px] font-bold text-[#121212]">
            Today&apos;s Fun Quiz
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`toem-card-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold ${
              streakBounce ? "anim-counter-bounce bg-[#121212] text-white" : ""
            }`}
          >
            <Flame className={`h-4 w-4 ${streakBounce ? "anim-flame fill-white" : ""}`} />
            <span className="font-toem-mono">{progress?.streak ?? 0}</span>
          </div>

          <div
            className={`toem-card-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold ${
              xpBounce ? "anim-counter-bounce bg-[#121212] text-white" : ""
            }`}
          >
            <Zap className={`h-4 w-4 ${xpBounce ? "fill-white" : ""}`} />
            <span className="font-toem-mono">{progress?.xp ?? 0} XP</span>
          </div>

          <button
            type="button"
            onClick={() => handleGenerate(lessons.length > 0)}
            disabled={generating}
            className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2 text-[13px] font-bold disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{copy.learn.generating}</span>
              </>
            ) : lessons.length > 0 ? (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>New Quiz!</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Make 3 Fun Cards!</span>
              </>
            )}
          </button>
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

      {lessons.length === 0 ? (
        <div className="toem-card toem-halftone p-8 text-center">
          <div className="mx-auto inline-flex flex-col items-center rounded-2xl border-2 border-[#121212] bg-white px-6 py-5 shadow-[3px_3px_0_#121212]">
            <BuddyMascot pose="party" className="h-24 w-24" />
            <p className="mt-1 text-[13.5px] font-bold text-[#121212]">
              Tap &ldquo;Make 3 Fun Cards!&rdquo; to play a quiz from your book!
            </p>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl space-y-5">
          {/* Deck Step Indicators */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {lessons.map((l, idx) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => goCard(idx)}
                  className={`font-toem-mono flex h-9 items-center gap-1 rounded-full border-2 border-[#121212] px-3 text-[12px] font-bold transition cursor-pointer ${
                    idx === cardIdx
                      ? "bg-[#121212] text-white shadow-[2px_2px_0_rgba(18,18,18,0.2)]"
                      : l.completed
                        ? "bg-[#e8e8e0] text-[#121212]"
                        : "bg-white text-[#121212] hover:bg-[#f2f2ec]"
                  }`}
                >
                  {l.completed ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : `0${l.index}`}
                </button>
              ))}
            </div>
            <span className="font-toem-mono text-[11px] font-bold uppercase text-[#6b6b66]">
              STAMPS {completedCount}/{lessons.length}
            </span>
          </div>

          {/* 3D Flip Flashcard with stacked paper depth behind it */}
          {currentLesson && (
            <div className="relative pb-3 pr-3">
              {/* Background stacked deck layers */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 bottom-0 top-3 rounded-2xl border-[2.5px] border-[#121212] bg-[#e9e9e2]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1.5 bottom-1.5 top-1.5 rounded-2xl border-[2.5px] border-[#121212] bg-[#f4f4ee]"
              />

              <div className="fc-scene relative">
                <div className={`fc-card ${flipped ? "is-flipped" : ""}`}>
                  {/* FRONT: Micro-Lesson Note */}
                  <div className="fc-face toem-card min-h-[340px] flex flex-col justify-between p-6 sm:p-8">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-3">
                        <span className="font-toem-mono rounded bg-[#121212] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          CARD 0{currentLesson.index} / 0{lessons.length}
                        </span>
                        <div className="flex items-center gap-2">
                          {currentLesson.completed && (
                            <span className="toem-stamp">YAY! ★</span>
                          )}
                          <span className="font-toem-mono rounded-full border-2 border-[#121212] bg-[#f4f4ee] px-2.5 py-0.5 text-[10px] font-bold">
                            PAGE {String(currentLesson.pageNumber).padStart(2, "0")}
                          </span>
                        </div>
                      </div>

                      <h3 className="font-toem-display text-[26px] font-bold leading-snug text-[#121212]">
                        {lang === "ta" ? currentLesson.titleTa : currentLesson.titleEn}
                      </h3>

                      <p className="rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-4 text-[16px] leading-[1.75] text-[#121212]">
                        {lang === "ta" ? currentLesson.summaryTa : currentLesson.summaryEn}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3">
                      <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66]">
                        FRONT · LESSON
                      </span>
                      <button
                        type="button"
                        onClick={() => setFlipped(true)}
                        className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-bold cursor-pointer"
                      >
                        <RotateCw className="h-4 w-4" />
                        <span>Try the Quiz!</span>
                      </button>
                    </div>
                  </div>

                  {/* BACK: Interactive Quiz Card */}
                  <div className="fc-face fc-back toem-card toem-halftone flex flex-col justify-between p-6 sm:p-8">
                    <div className="rounded-xl border-2 border-[#121212] bg-white p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-2.5">
                        <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66]">
                          QUIZ TIME!
                        </span>
                        {currentLesson.completed && (
                          <span className="toem-stamp">YAY! ★</span>
                        )}
                      </div>

                      <p className="text-[16px] font-bold leading-snug text-[#121212]">
                        {lang === "ta" ? currentLesson.quizQuestionTa : currentLesson.quizQuestionEn}
                      </p>

                      <div className="flex flex-col gap-2.5 sm:flex-row">
                        <input
                          type="text"
                          maxLength={MODEL_LIMITS.prism.maxAnswerChars}
                          value={answers[currentLesson.id] ?? currentLesson.userAnswer ?? ""}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [currentLesson.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleGrade(currentLesson);
                            }
                          }}
                          placeholder="Type your answer here..."
                          className="toem-input flex-1 px-4 py-2.5 text-[14px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleGrade(currentLesson)}
                          disabled={
                            gradingId === currentLesson.id ||
                            !(answers[currentLesson.id] ?? currentLesson.userAnswer ?? "").trim()
                          }
                          className="toem-btn-ink inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-[13px] font-bold disabled:opacity-50 cursor-pointer"
                        >
                          {gradingId === currentLesson.id ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>{copy.learn.checking}</span>
                            </>
                          ) : (
                            <span>Check It!</span>
                          )}
                        </button>
                      </div>

                      {currentLesson.hintTa && !currentLesson.completed && (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setShowHint((prev) => ({
                                ...prev,
                                [currentLesson.id]: !prev[currentLesson.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-[12px] font-bold text-[#555550] underline cursor-pointer"
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                            <span>{copy.learn.hintLabel}</span>
                          </button>
                          {showHint[currentLesson.id] && (
                            <p className="mt-1 text-[12.5px] text-[#3a3a36]">
                              {currentLesson.hintTa}
                            </p>
                          )}
                        </div>
                      )}

                      {currentLesson.gradedAt && (
                        <div
                          className={`rounded-xl border-2 p-3 text-[12.5px] ${
                            currentLesson.isCorrect
                              ? "border-[#121212] bg-[#f4f4ee] text-[#121212]"
                              : "border-[#dc2626] bg-[#fff5f5] text-[#7f1d1d]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                            <span>
                              {currentLesson.isCorrect
                                ? copy.learn.correctTitle
                                : copy.learn.tryAgainTitle}
                            </span>
                            <span className="font-toem-mono text-[11px]">
                              {(currentLesson.prismScore ?? 0).toFixed(1)}/4.0 ·{" "}
                              {Math.round((currentLesson.prismYesProb ?? 0) * 100)}%
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full border-2 border-current bg-white">
                            <div
                              className="h-full bg-current transition-all duration-500"
                              style={{
                                width: `${Math.min(100, ((currentLesson.prismScore ?? 0) / 4) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setFlipped(false)}
                        className="toem-btn inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-bold cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{lang === "ta" ? "குறிப்பு பார்" : "See Lesson"}</span>
                      </button>

                      {cardIdx + 1 < lessons.length && currentLesson.completed && (
                        <button
                          type="button"
                          onClick={() => goCard(cardIdx + 1)}
                          className="toem-btn-ink inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-bold cursor-pointer"
                        >
                          <span>{lang === "ta" ? "அடுத்த Card" : "Next Card"}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Prev / Next deck controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => goCard(cardIdx - 1)}
              disabled={cardIdx === 0}
              className="toem-btn inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{lang === "ta" ? "முந்தையது" : "Prev"}</span>
            </button>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="font-toem-mono text-[11px] font-bold uppercase underline text-[#6b6b66] hover:text-[#121212] cursor-pointer"
            >
              {flipped
                ? lang === "ta"
                  ? "முன்பக்கம் திருப்பு"
                  : "FLIP TO FRONT"
                : lang === "ta"
                  ? "பின்பக்கம் திருப்பு"
                  : "FLIP TO BACK"}
            </button>

            <button
              type="button"
              onClick={() => goCard(cardIdx + 1)}
              disabled={cardIdx === lessons.length - 1}
              className="toem-btn inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
            >
              <span>{lang === "ta" ? "அடுத்தது" : "Next"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {completedCount === 3 && lessons.length === 3 && (
            <div className="toem-card toem-halftone p-5">
              <div className="flex items-center gap-3 rounded-xl border-2 border-[#121212] bg-white p-4">
                <Trophy className="h-8 w-8 shrink-0 text-[#121212]" />
                <div>
                  <h3 className="font-toem-display text-[20px] font-bold">
                    {copy.learn.allDoneTitle}
                  </h3>
                  <p className="text-[13px] text-[#555550]">{copy.learn.allDoneSub}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
