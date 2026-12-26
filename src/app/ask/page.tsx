"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Check,
  Languages,
  Loader2,
  Mic,
  Send,
  Square,
  UploadCloud,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { t } from "@/lib/i18n";
import { normalizeForMatch } from "@/lib/chunker";
import type { Book, Citation, QAEntry } from "@/lib/types";

interface BookSummary {
  id: string;
  title: string;
  pageCount: number;
  language: "ta-IN" | "en-IN";
}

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

function AskContent() {
  const { lang } = useLanguage();
  const copy = t(lang);
  const searchParams = useSearchParams();
  const initialBookId = searchParams.get("bookId") || "";
  const initialQuery = searchParams.get("q") || "";

  const [books, setBooks] = useState<BookSummary[]>([]);
  const [selectedBookId, setSelectedBookId] = useState(initialBookId);
  const [book, setBook] = useState<Book | null>(null);
  const [history, setHistory] = useState<QAEntry[]>([]);
  const [loadingBook, setLoadingBook] = useState(false);

  const [question, setQuestion] = useState(initialQuery);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<number>(1);
  const [activeSnippet, setActiveSnippet] = useState<string>("");
  const highlightRef = useRef<HTMLParagraphElement | null>(null);

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery) setQuestion(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    fetch("/api/books")
      .then((res) => res.json())
      .then((data: { books?: BookSummary[] }) => {
        const list = data.books ?? [];
        setBooks(list);
        if (!selectedBookId && list.length > 0) {
          setSelectedBookId(list[0].id);
        }
      })
      .catch(() => {});
  }, [selectedBookId]);

  useEffect(() => {
    if (!selectedBookId) {
      setBook(null);
      setHistory([]);
      return;
    }
    setLoadingBook(true);
    setActiveSnippet("");
    fetch(`/api/books/${selectedBookId}`)
      .then((res) => res.json())
      .then((data: { book?: Book; qaHistory?: QAEntry[] }) => {
        if (data.book) {
          setBook(data.book);
          setActivePage(data.book.chunks[0]?.pageNumber ?? 1);
        }
        setHistory(data.qaHistory ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingBook(false));
  }, [selectedBookId]);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activePage, activeSnippet]);

  const handleCitationClick = (c: Citation) => {
    setActivePage(c.pageNumber);
    setActiveSnippet(c.snippet);
  };

  const handleAsk = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = question.trim();
    if (!q || !selectedBookId) return;

    setAsking(true);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: selectedBookId,
          question: q,
          responseLang: lang,
        }),
      });
      const data = (await res.json()) as { entry?: QAEntry; error?: string };
      if (!res.ok || !data.entry) {
        throw new Error(data.error || "Failed to get answer");
      }

      setHistory((prev) => [data.entry!, ...prev]);
      setQuestion("");
      if (data.entry.foundInSource && data.entry.citations[0]) {
        setActivePage(data.entry.citations[0].pageNumber);
        setActiveSnippet(data.entry.citations[0].snippet);
      } else {
        setActiveSnippet("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ask question");
    } finally {
      setAsking(false);
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size === 0) return;

        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("file", blob, "question.webm");
          form.append("languageCode", lang === "ta" ? "ta-IN" : "en-IN");

          const res = await fetch("/api/sarvam/stt", {
            method: "POST",
            body: form,
          });
          const data = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || "Voice transcription failed");
          }
          setQuestion(data.transcript);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Voice transcription failed");
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError(
        lang === "ta"
          ? "மைக்ரோஃபோன் அனுமதி கிடைக்கவில்லை. Browser settings-இல் mic அனுமதி கொடுங்கள்."
          : "Microphone permission denied. Please allow mic access in your browser."
      );
    }
  };

  const handleTranslate = async (entry: QAEntry) => {
    if (translations[entry.id]) {
      const next = { ...translations };
      delete next[entry.id];
      setTranslations(next);
      return;
    }

    setTranslatingId(entry.id);
    try {
      const target = lang === "ta" ? "en-IN" : "ta-IN";
      const res = await fetch("/api/sarvam/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: entry.answer,
          targetLanguageCode: target,
          sourceLanguageCode: "auto",
        }),
      });
      const data = (await res.json()) as { translatedText?: string; error?: string };
      if (!res.ok || !data.translatedText) {
        throw new Error(data.error || "Translate failed");
      }
      setTranslations((prev) => ({ ...prev, [entry.id]: data.translatedText! }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Translate failed");
    } finally {
      setTranslatingId(null);
    }
  };

  const currentChunk = book?.chunks.find((c) => c.pageNumber === activePage) ?? book?.chunks[0];

  if (books.length === 0) {
    return (
      <div className="toem-card p-10 text-center">
        <BookOpen className="mx-auto h-10 w-10 text-[#121212]" />
        <h1 className="font-toem-display mt-3 text-[22px] font-bold">{copy.common.noBooksYet}</h1>
        <p className="mt-1 text-[13px] text-[#6b6b66]">{copy.common.uploadFirst}</p>
        <Link
          href="/upload"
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
            SNAP Q&amp;A · 105B + SAARAS V4
          </p>
          <h1 className="font-toem-display text-[32px] font-bold leading-tight text-[#121212]">
            {copy.ask.title}
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#454540]">{copy.ask.subtitle}</p>
        </div>

        <div className="w-full sm:w-72">
          <label
            htmlFor="book-select"
            className="font-toem-mono mb-1 block text-[11px] font-bold uppercase text-[#121212]"
          >
            {copy.common.selectBook}
          </label>
          <select
            id="book-select"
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
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Q&A speech-bubble stream */}
        <div className="space-y-5 lg:col-span-6">
          <form onSubmit={handleAsk} className="toem-card p-4 space-y-3">
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={copy.ask.placeholder}
              className="toem-input w-full resize-none p-3.5 text-[14.5px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleRecording}
                disabled={transcribing || asking}
                className={`inline-flex items-center gap-2 rounded-full border-[2.5px] px-4 py-2 text-[12.5px] font-bold transition cursor-pointer ${
                  recording
                    ? "border-[#dc2626] bg-[#dc2626] text-white shadow-[3px_3px_0_#121212] animate-pulse"
                    : "toem-btn"
                }`}
              >
                {transcribing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{copy.ask.micProcessing}</span>
                  </>
                ) : recording ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>REC · {copy.ask.micStop}</span>
                  </>
                ) : (
                  <>
                    <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
                    <Mic className="h-3.5 w-3.5" />
                    <span>{copy.ask.micStart}</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                disabled={asking || !question.trim() || !selectedBookId}
                className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2 text-[13.5px] font-bold disabled:opacity-50 cursor-pointer"
              >
                {asking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{copy.ask.thinking}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>{copy.ask.sendBtn}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fff5f5] p-3.5 text-[13px] font-bold text-[#7f1d1d]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            {history.length === 0 ? (
              <div className="toem-card toem-halftone p-8 text-center">
                <p className="inline-block rounded-lg border-2 border-[#121212] bg-white px-4 py-2 text-[13px] font-bold">
                  {copy.ask.emptyHint}
                </p>
              </div>
            ) : (
              history.map((entry) => (
                <article
                  key={entry.id}
                  className="toem-card p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-toem-mono text-[11px] font-bold text-[#6b6b66]">
                      Q: {entry.question}
                    </p>
                    {entry.foundInSource ? (
                      <span className="toem-stamp shrink-0">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        SOURCE OK
                      </span>
                    ) : (
                      <span className="toem-stamp toem-stamp-red shrink-0">
                        NOT FOUND ?
                      </span>
                    )}
                  </div>

                  <p className="text-[15.5px] font-medium leading-relaxed text-[#121212]">
                    {entry.answer}
                  </p>

                  {translations[entry.id] && (
                    <p className="rounded-lg border-2 border-dashed border-[#121212] bg-[#f4f4ee] px-3.5 py-2.5 text-[13.5px] text-[#121212]">
                      {translations[entry.id]}
                    </p>
                  )}

                  {!entry.foundInSource && (
                    <p className="text-[12px] font-bold text-[#6b6b66]">{copy.ask.notFoundHint}</p>
                  )}

                  {entry.foundInSource && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[#e5e5de] pt-3">
                      <div className="flex flex-wrap gap-2">
                        {entry.citations.map((c, idx) => (
                          <button
                            key={`${entry.id}-${idx}`}
                            type="button"
                            onClick={() => handleCitationClick(c)}
                            className="toem-btn font-toem-mono px-3 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            PAGE {String(c.pageNumber).padStart(2, "0")}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTranslate(entry)}
                        disabled={translatingId === entry.id}
                        className="inline-flex items-center gap-1 rounded-full border-2 border-[#121212] bg-white px-3 py-1 text-[11px] font-bold hover:bg-[#121212] hover:text-white transition cursor-pointer"
                      >
                        <Languages className="h-3.5 w-3.5" />
                        <span>
                          {translatingId === entry.id
                            ? copy.common.translating
                            : translations[entry.id]
                              ? "Hide"
                              : lang === "ta"
                                ? copy.common.translateToEn
                                : copy.common.translateToTa}
                        </span>
                      </button>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </div>

        {/* Right: Spiral-dotted Field Notebook Source Page Viewer */}
        <aside className="lg:col-span-6">
          <div className="toem-card toem-notebook-dots sticky top-[88px] overflow-hidden pl-9 pr-5 py-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-3">
              <div>
                <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                  FIELD NOTEBOOK
                </p>
                <h2 className="font-toem-display text-[20px] font-bold text-[#121212]">
                  {copy.ask.sourcePanelTitle}
                  {currentChunk ? ` ${String(currentChunk.pageNumber).padStart(2, "0")}` : ""}
                </h2>
              </div>
              {book && (
                <div className="flex flex-wrap gap-1.5">
                  {book.chunks.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActivePage(c.pageNumber);
                        setActiveSnippet("");
                      }}
                      className={`font-toem-mono h-8 min-w-8 rounded-lg border-2 border-[#121212] px-2 text-[12px] font-bold transition cursor-pointer ${
                        c.pageNumber === activePage
                          ? "bg-[#121212] text-white"
                          : "bg-white text-[#121212] hover:bg-[#f0f0ea]"
                      }`}
                    >
                      {c.pageNumber}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loadingBook ? (
              <div className="flex items-center justify-center py-16 text-[13px] font-bold text-[#6b6b66]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {copy.common.loading}
              </div>
            ) : currentChunk ? (
              <div className="mt-4 max-h-[60vh] space-y-2.5 overflow-y-auto pr-1 text-[15px] leading-[1.75] text-[#121212]">
                {currentChunk.lines.map((line, idx) => {
                  const isMatch = lineMatchesSnippet(line, activeSnippet);
                  return (
                    <p
                      key={idx}
                      ref={
                        isMatch &&
                        !currentChunk.lines
                          .slice(0, idx)
                          .some((prev) => lineMatchesSnippet(prev, activeSnippet))
                          ? highlightRef
                          : null
                      }
                      className={isMatch ? "citation-highlight font-bold" : "px-1"}
                    >
                      {line}
                    </p>
                  );
                })}
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function AskPage() {
  return (
    <Suspense fallback={<div className="p-8 font-toem-mono text-[13px]">LOADING...</div>}>
      <AskContent />
    </Suspense>
  );
}
