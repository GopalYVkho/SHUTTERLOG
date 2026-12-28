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
  const { lang, voiceLang, ui } = useLanguage();
  const isEnglish = voiceLang === "en-IN";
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
        body: JSON.stringify({ bookId, force, voiceLang, bookSnapshot: book }),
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
      let nextProgress: ProgressState | undefined = data.progress;
      if (!nextProgress && data.xpAwarded && data.xpAwarded > 0) {
        const base = progress ?? {
          xp: 0,
          streak: 0,
          pagesReadToday: 0,
          dailyGoalPages: 5,
          completedLessonsTotal: 0,
          audioPlayedCount: 0,
          lastActiveDate: null,
        };
        const today = new Date().toISOString().slice(0, 10);
        nextProgress = {
          ...base,
          xp: base.xp + data.xpAwarded,
          streak: base.lastActiveDate === today ? base.streak : Math.max(1, base.streak + 1),
          pagesReadToday: base.pagesReadToday + 1,
          completedLessonsTotal: base.completedLessonsTotal + 1,
          lastActiveDate: today,
        };
      }
      if (nextProgress) {
        setProgress(nextProgress);
        saveClientProgress(nextProgress);
      }

      if (data.xpAwarded && data.xpAwarded > 0) {
        const newStreak = nextProgress?.streak ?? prevStreak;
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
    return <p className="font-toem-mono p-6 text-[13px]">{ui.common.loading}</p>;
  }

  return (
    <div className="space-y-6">
      <CelebrationBurst payload={celebration} onDone={clearCelebration} />

      {/* Top HUD Bar */}
      <div className="toem-card flex flex-wrap items-center justify-between gap-3 p-4 sm:gap-4 sm:p-5">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            {ui.quests.eyebrow}
          </p>
          <h2 className="font-toem-display text-[22px] font-bold text-[#121212]">
            {ui.quests.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors ${
              streakBounce
                ? "anim-counter-bounce bg-[#121212] text-white"
                : "bg-[#f3f3ec] text-[#121212]"
            }`}
          >
            <Flame className={`h-4 w-4 ${streakBounce ? "anim-flame fill-white" : "text-[#dc2626]"}`} />
            <span className="font-toem-mono">{progress?.streak ?? 0}</span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors ${
              xpBounce
                ? "anim-counter-bounce bg-[#121212] text-white"
                : "bg-[#f3f3ec] text-[#121212]"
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
                <span>{ui.quests.generating}</span>
              </>
            ) : lessons.length > 0 ? (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>{ui.quests.newQuiz}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{ui.quests.makeCards}</span>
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
              {ui.quests.emptyHint}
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
              {ui.quests.stampsLabel} {completedCount}/{lessons.length}
            </span>
          </div>

          {/* 3D Flip Flashcard with stacked paper depth behind it */}
          {currentLesson && (
            <div className="relative pb-2 pr-1.5 sm:pb-3 sm:pr-3">
              {/* Background stacked deck layers */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2.5 bottom-0 top-2.5 rounded-2xl border-[2.5px] border-[#121212] bg-[#e9e9e2] sm:inset-x-3 sm:top-3"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1 bottom-1 top-1 rounded-2xl border-[2.5px] border-[#121212] bg-[#f4f4ee] sm:inset-x-1.5 sm:bottom-1.5 sm:top-1.5"
              />

              <div className="fc-scene relative">
                <div className={`fc-card ${flipped ? "is-flipped" : ""}`}>
                  {/* FRONT: Micro-Lesson Note */}
                  <div className="fc-face toem-card flex min-h-[410px] flex-col justify-between p-4 sm:min-h-[360px] sm:p-8">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-3">
                        <span className="font-toem-mono rounded bg-[#121212] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {ui.quests.cardLabel} 0{currentLesson.index} / 0{lessons.length}
                        </span>
                        <div className="flex items-center gap-2">
                          {currentLesson.completed && (
                            <span className="toem-stamp">{ui.quests.yayStar}</span>
                          )}
                          <span className="font-toem-mono rounded-full border-2 border-[#121212] bg-[#f4f4ee] px-2.5 py-0.5 text-[10px] font-bold">
                            {ui.common.pageUpper} {String(currentLesson.pageNumber).padStart(2, "0")}
                          </span>
                        </div>
                      </div>

                      <h3 className="font-toem-display break-words text-[21px] font-bold leading-snug text-[#121212] sm:text-[26px]">
                        {isEnglish ? currentLesson.titleEn : currentLesson.titleTa}
                      </h3>

                      <p className="rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-3.5 text-[14.5px] leading-[1.65] text-[#121212] sm:p-4 sm:text-[16px] sm:leading-[1.75]">
                        {isEnglish ? currentLesson.summaryEn : currentLesson.summaryTa}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3">
                      <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66]">
                        {ui.quests.frontLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFlipped(true)}
                        className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-bold cursor-pointer"
                      >
                        <RotateCw className="h-4 w-4" />
                        <span>{ui.quests.tryQuizBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* BACK: Interactive Quiz Card */}
                  <div className="fc-face fc-back toem-card toem-halftone flex flex-col justify-between p-3.5 sm:p-8">
                    <div className="rounded-xl border-2 border-[#121212] bg-white p-3.5 space-y-3 sm:p-5 sm:space-y-3.5">
                      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-2.5">
                        <span className="font-toem-mono text-[10px] font-bold uppercase text-[#6b6b66]">
                          {ui.quests.quizTimeLabel}
                        </span>
                        {currentLesson.completed && (
                          <span className="toem-stamp">{ui.quests.yayStar}</span>
                        )}
                      </div>

                      <p className="break-words text-[14.5px] font-bold leading-snug text-[#121212] sm:text-[16px]">
                        {isEnglish ? currentLesson.quizQuestionEn : currentLesson.quizQuestionTa}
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
                          placeholder={ui.quests.answerPlaceholder}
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
                              <span>{ui.quests.checking}</span>
                            </>
                          ) : (
                            <span>{ui.quests.checkBtn}</span>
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
                            <span>{ui.quests.hintLabel}</span>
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
                                ? ui.quests.correctTitle
                                : ui.quests.tryAgainTitle}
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
                        <span>{ui.quests.seeLesson}</span>
                      </button>

                      {cardIdx + 1 < lessons.length && currentLesson.completed && (
                        <button
                          type="button"
                          onClick={() => goCard(cardIdx + 1)}
                          className="toem-btn-ink inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-bold cursor-pointer"
                        >
                          <span>{ui.quests.nextCard}</span>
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
              <span>{ui.quests.prev}</span>
            </button>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="font-toem-mono text-[11px] font-bold uppercase underline text-[#6b6b66] hover:text-[#121212] cursor-pointer"
            >
              {flipped ? ui.quests.flipToFront : ui.quests.flipToBack}
            </button>

            <button
              type="button"
              onClick={() => goCard(cardIdx + 1)}
              disabled={cardIdx === lessons.length - 1}
              className="toem-btn inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
            >
              <span>{ui.quests.next}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {completedCount === 3 && lessons.length === 3 && (
            <div className="toem-card toem-halftone p-5">
              <div className="flex items-center gap-3 rounded-xl border-2 border-[#121212] bg-white p-4">
                <Trophy className="h-8 w-8 shrink-0 text-[#121212]" />
                <div>
                  <h3 className="font-toem-display text-[20px] font-bold">
                    {ui.quests.allDoneTitle}
                  </h3>
                  <p className="text-[13px] text-[#555550]">{ui.quests.allDoneSub}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
