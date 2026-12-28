"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Check,
  Flame,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
  UploadCloud,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import type { DailyLesson, ProgressState } from "@/lib/types";

interface BookSummary {
  id: string;
  title: string;
  pageCount: number;
}

function LearnContent() {
  const { voiceLang, ui: copy } = useLanguage();
  const isEnglish = voiceLang === "en-IN";
  const searchParams = useSearchParams();
  const initialBookId = searchParams.get("bookId") || "";

  const [books, setBooks] = useState<BookSummary[]>([]);
  const [selectedBookId, setSelectedBookId] = useState(initialBookId);
  const [lessons, setLessons] = useState<DailyLesson[]>([]);
  const [progress, setProgress] = useState<ProgressState | null>(null);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [lastAward, setLastAward] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/books")
      .then((res) => res.json())
      .then((data: { books?: BookSummary[]; progress?: ProgressState }) => {
        const list = data.books ?? [];
        setBooks(list);
        if (data.progress) setProgress(data.progress);
        if (!selectedBookId && list.length > 0) {
          setSelectedBookId(list[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedBookId]);

  useEffect(() => {
    if (!selectedBookId) return;
    fetch(`/api/sarvam/lessons?bookId=${selectedBookId}`)
      .then((res) => res.json())
      .then((data: { lessons?: DailyLesson[] }) => {
        setLessons(data.lessons ?? []);
      })
      .catch(() => {});
  }, [selectedBookId]);

  const handleGenerate = async (force = false) => {
    if (!selectedBookId) return;
    setGenerating(true);
    setError(null);
    setLastAward(null);
    try {
      const res = await fetch("/api/sarvam/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId: selectedBookId, force, voiceLang }),
      });
      const data = (await res.json()) as { lessons?: DailyLesson[]; error?: string };
      if (!res.ok || !data.lessons) {
        throw new Error(data.error || "Failed to generate lessons");
      }
      setLessons(data.lessons);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate lessons");
    } finally {
      setGenerating(false);
    }
  };

  const handleGrade = async (lesson: DailyLesson) => {
    const userAnswer = (answers[lesson.id] || "").trim();
    if (!userAnswer) return;

    setGradingId(lesson.id);
    setError(null);
    setLastAward(null);
    try {
      const res = await fetch("/api/sarvam/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: lesson.id, userAnswer }),
      });
      const data = (await res.json()) as {
        lesson?: DailyLesson;
        xpAwarded?: number;
        progress?: ProgressState;
        error?: string;
      };
      if (!res.ok || !data.lesson) {
        throw new Error(data.error || "Grading failed");
      }

      setLessons((prev) => prev.map((l) => (l.id === lesson.id ? data.lesson! : l)));
      if (data.progress) setProgress(data.progress);
      if (data.xpAwarded && data.xpAwarded > 0) {
        setLastAward(`+${data.xpAwarded} XP`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grading failed");
    } finally {
      setGradingId(null);
    }
  };

  const completedCount = lessons.filter((l) => l.completed).length;

  if (loading) {
    return <p className="p-8 font-toem-mono text-[13px]">{copy.common.loading}</p>;
  }

  if (books.length === 0) {
    return (
      <div className="toem-card p-10 text-center">
        <BookOpen className="mx-auto h-10 w-10 text-[#121212]" />
        <h1 className="font-toem-display mt-3 text-[22px] font-bold">{copy.common.noBooksYet}</h1>
        <p className="mt-1 text-[13px] text-[#6b6b66]">{copy.common.uploadFirst}</p>
        <Link
          href="/book/new"
          className="toem-btn-ink mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-bold"
        >
          <UploadCloud className="h-4 w-4" />
          {copy.nav.upload}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            QUEST BOARD · 105B + PRISM
          </p>
          <h1 className="font-toem-display text-[32px] font-bold leading-tight text-[#121212]">
            {copy.learn.title}
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#454540]">{copy.learn.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="toem-card-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold">
            <Flame className="h-4 w-4" />
            <span>{progress?.streak ?? 0}</span>
          </div>
          <div className="toem-card-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-bold">
            <Zap className="h-4 w-4" />
            <span className="font-toem-mono">{progress?.xp ?? 0} XP</span>
          </div>
        </div>
      </div>

      <div className="toem-card flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="w-full sm:w-72">
          <label
            htmlFor="learn-book-select"
            className="font-toem-mono mb-1 block text-[11px] font-bold uppercase text-[#121212]"
          >
            {copy.common.selectBook}
          </label>
          <select
            id="learn-book-select"
            value={selectedBookId}
            onChange={(e) => setSelectedBookId(e.target.value)}
            className="toem-input w-full px-3.5 py-2 text-[13px] font-bold"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title} ({b.pageCount} {copy.common.pages})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => handleGenerate(lessons.length > 0)}
          disabled={generating}
          className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-bold disabled:opacity-50 cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{copy.learn.generating}</span>
            </>
          ) : lessons.length > 0 ? (
            <>
              <RefreshCw className="h-4 w-4" />
              <span>{copy.learn.regenerateBtn}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>{copy.learn.generateBtn}</span>
            </>
          )}
        </button>
      </div>

      {/* Mechanical Stamp Progress Meter */}
      {lessons.length > 0 && (
        <div className="toem-card-sm p-4">
          <div className="font-toem-mono flex items-center justify-between text-[11px] font-bold uppercase">
            <span>
              STAMPS: {completedCount} / {lessons.length}
            </span>
            {lastAward && (
              <span className="toem-stamp bg-[#121212] text-white">{lastAward}</span>
            )}
          </div>
          <div className="mt-2.5 h-3.5 w-full overflow-hidden rounded-full border-2 border-[#121212] bg-[#f0f0ea]">
            <div
              className="h-full bg-[#121212] transition-all duration-500"
              style={{ width: `${(completedCount / lessons.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      {completedCount === 3 && lessons.length === 3 && (
        <div className="toem-card toem-halftone p-5">
          <div className="flex items-center gap-3 rounded-xl border-2 border-[#121212] bg-white p-4">
            <Trophy className="h-8 w-8 shrink-0 text-[#121212]" />
            <div>
              <h2 className="font-toem-display text-[20px] font-bold">{copy.learn.allDoneTitle}</h2>
              <p className="text-[13px] text-[#555550]">{copy.learn.allDoneSub}</p>
            </div>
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

      <div className="space-y-5">
        {lessons.map((lesson) => {
          const isGrading = gradingId === lesson.id;
          const pct = Math.round((lesson.prismYesProb ?? 0) * 100);
          return (
            <article key={lesson.id} className="toem-card relative p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`font-toem-mono flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#121212] text-[13px] font-bold ${
                      lesson.completed ? "bg-[#121212] text-white" : "bg-white text-[#121212]"
                    }`}
                  >
                    {lesson.completed ? <Check className="h-5 w-5 stroke-[3]" /> : `0${lesson.index}`}
                  </span>
                  <h2 className="font-toem-display text-[20px] font-bold text-[#121212]">
                    {isEnglish ? lesson.titleEn : lesson.titleTa}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {lesson.completed && (
                    <span className="toem-stamp">CLEARED ★</span>
                  )}
                  <span className="font-toem-mono rounded-full border-2 border-[#121212] bg-[#f4f4ee] px-2.5 py-0.5 text-[10px] font-bold">
                    {copy.common.pageUpper} {String(lesson.pageNumber).padStart(2, "0")}
                  </span>
                </div>
              </div>

              <p className="rounded-xl border-2 border-[#121212] bg-[#fafaf7] p-4 text-[15px] leading-relaxed text-[#121212]">
                {isEnglish ? lesson.summaryEn : lesson.summaryTa}
              </p>

              <div className="space-y-3">
                <p className="text-[14.5px] font-bold text-[#121212]">
                  Q: {isEnglish ? lesson.quizQuestionEn : lesson.quizQuestionTa}
                </p>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={answers[lesson.id] ?? lesson.userAnswer ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [lesson.id]: e.target.value }))
                    }
                    placeholder={copy.learn.answerPlaceholder}
                    className="toem-input flex-1 px-4 py-2.5 text-[14px]"
                  />
                  <button
                    type="button"
                    onClick={() => handleGrade(lesson)}
                    disabled={isGrading || !(answers[lesson.id] ?? lesson.userAnswer ?? "").trim()}
                    className="toem-btn-ink inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-[13px] font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {isGrading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{copy.learn.checking}</span>
                      </>
                    ) : (
                      <span>{copy.learn.checkBtn}</span>
                    )}
                  </button>
                </div>

                {lesson.hintTa && !lesson.completed && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setShowHint((prev) => ({ ...prev, [lesson.id]: !prev[lesson.id] }))
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-bold text-[#555550] underline cursor-pointer"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>{copy.learn.hintLabel}</span>
                    </button>
                    {showHint[lesson.id] && (
                      <p className="mt-1 text-[12.5px] text-[#3a3a36]">{lesson.hintTa}</p>
                    )}
                  </div>
                )}

                {/* Prism exposure meter result */}
                {lesson.gradedAt && (
                  <div
                    className={`rounded-xl border-2 p-3.5 text-[13px] ${
                      lesson.isCorrect
                        ? "border-[#121212] bg-[#f4f4ee] text-[#121212]"
                        : "border-[#dc2626] bg-[#fff5f5] text-[#7f1d1d]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span>
                        {lesson.isCorrect ? copy.learn.correctTitle : copy.learn.tryAgainTitle}
                      </span>
                      <span className="font-toem-mono text-[11px]">
                        METER: {(lesson.prismScore ?? 0).toFixed(1)}/4.0 · {pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border-2 border-current bg-white">
                      <div
                        className="h-full bg-current transition-all"
                        style={{ width: `${Math.min(100, ((lesson.prismScore ?? 0) / 4) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default function LearnPage() {
  return (
    <Suspense fallback={<div className="p-8 font-toem-mono text-[13px]">LOADING...</div>}>
      <LearnContent />
    </Suspense>
  );
}
