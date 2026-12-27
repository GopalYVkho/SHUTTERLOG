"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Languages,
  Loader2,
  Mic,
  Send,
  Square,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { BuddyMascot } from "@/components/ToemArtwork";
import { t } from "@/lib/i18n";
import { normalizeForMatch } from "@/lib/chunker";
import { saveClientQA } from "@/lib/clientStore";
import { MODEL_LIMITS, validateAudioFile } from "@/lib/validation";
import type { Book, Citation, QAEntry } from "@/lib/types";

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

export function SnapTab({
  book,
  initialHistory,
  onHistoryChange,
}: {
  book: Book;
  initialHistory: QAEntry[];
  onHistoryChange?: (entries: QAEntry[]) => void;
}) {
  const { lang, aiLang } = useLanguage();
  const copy = t(lang);
  const toast = useToast();

  const [history, setHistory] = useState<QAEntry[]>(initialHistory);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<number>(book.chunks[0]?.pageNumber ?? 1);
  const [activeSnippet, setActiveSnippet] = useState<string>("");
  const highlightRef = useRef<HTMLParagraphElement | null>(null);

  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);

  useEffect(() => {
    setHistory(initialHistory);
  }, [initialHistory]);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activePage, activeSnippet]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
    };
  }, []);

  const handleCitationClick = (c: Citation) => {
    setActivePage(c.pageNumber);
    setActiveSnippet(c.snippet);
  };

  const handleAsk = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = question.trim();
    if (!q) return;

    setAsking(true);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: book.id,
          question: q,
          responseLang: aiLang,
          bookSnapshot: book,
        }),
      });
      const data = (await res.json()) as { entry?: QAEntry; error?: string };
      if (!res.ok || !data.entry) {
        throw new Error(data.error || "Failed to get answer");
      }

      const next = [data.entry, ...history];
      setHistory(next);
      saveClientQA(book.id, next);
      onHistoryChange?.(next);
      setQuestion("");
      if (data.entry.foundInSource && data.entry.citations[0]) {
        setActivePage(data.entry.citations[0].pageNumber);
        setActiveSnippet(data.entry.citations[0].snippet);
      } else {
        setActiveSnippet("");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to ask question";
      setError(msg);
      toast.error(msg);
    } finally {
      setAsking(false);
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      if (recTimerRef.current) {
        clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      mediaRecorderRef.current?.stop();
      setRecording(false);
      setRecSeconds(0);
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
        if (recTimerRef.current) {
          clearInterval(recTimerRef.current);
          recTimerRef.current = null;
        }
        setRecSeconds(0);
        stream.getTracks().forEach((track) => track.stop());
        const cleanMime = (recorder.mimeType || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: cleanMime });
        const check = validateAudioFile({
          name: "question.webm",
          size: blob.size,
          type: blob.type || "audio/webm",
        });
        if (!check.ok) {
          setError(check.error);
          toast.error(check.error);
          return;
        }

        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("file", blob, "question.webm");
          form.append("languageCode", aiLang === "ta" ? "ta-IN" : "en-IN");

          const res = await fetch("/api/sarvam/stt", {
            method: "POST",
            body: form,
          });
          const data = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || "Voice transcription failed");
          }
          setQuestion(data.transcript.slice(0, MODEL_LIMITS.chat.maxQuestionChars));
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Voice transcription failed";
          setError(msg);
          toast.error(msg);
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => {
        setRecSeconds((prev) => {
          if (prev + 1 >= MODEL_LIMITS.saaras.maxDurationSeconds) {
            recorder.stop();
            setRecording(false);
            if (recTimerRef.current) clearInterval(recTimerRef.current);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      const msg = "Microphone permission denied. Please allow mic access in your browser.";
      setError(msg);
      toast.error(msg);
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

  const currentChunk = book.chunks.find((c) => c.pageNumber === activePage) ?? book.chunks[0];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Ask & Speech Bubbles */}
      <div className="space-y-5 lg:col-span-6">
        <form onSubmit={handleAsk} className="toem-card p-4 space-y-3">
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            ASK ME ABOUT THIS BOOK!
          </p>
          <textarea
            rows={3}
            maxLength={MODEL_LIMITS.chat.maxQuestionChars}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask me anything from your book..."
            className="toem-input w-full resize-none p-3.5 text-[14.5px]"
          />
          <p className="font-toem-mono text-right text-[10px] text-[#6b6b66]">
            {question.length}/{MODEL_LIMITS.chat.maxQuestionChars}
          </p>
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
                  <span>
                    REC {recSeconds}/{MODEL_LIMITS.saaras.maxDurationSeconds}s
                  </span>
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
              disabled={asking || !question.trim()}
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
              <div className="mx-auto inline-flex flex-col items-center rounded-2xl border-2 border-[#121212] bg-white px-6 py-4 shadow-[3px_3px_0_#121212]">
                <BuddyMascot pose="think" className="h-24 w-24" />
                <p className="mt-1 text-[13.5px] font-bold text-[#121212]">
                  Ask me a question or tap the mic to talk!
                </p>
              </div>
            </div>
          ) : (
            history.map((entry) => (
              <article key={entry.id} className="toem-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-toem-mono text-[11px] font-bold text-[#6b6b66]">
                    Q: {entry.question}
                  </p>
                  {entry.foundInSource ? (
                    <span className="toem-stamp shrink-0">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                      FOUND IT!
                    </span>
                  ) : (
                    <span className="toem-stamp toem-stamp-red shrink-0">
                      NOT IN BOOK!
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

      {/* Right: Spiral Field Notebook Source Viewer */}
      <aside className="lg:col-span-6">
        <div className="toem-card toem-notebook-dots sticky top-[88px] overflow-hidden pl-9 pr-5 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-[#121212] pb-3">
            <div>
              <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                BOOK PAGE
              </p>
              <h2 className="font-toem-display text-[20px] font-bold text-[#121212]">
                {copy.ask.sourcePanelTitle}
                {currentChunk ? ` ${String(currentChunk.pageNumber).padStart(2, "0")}` : ""}
              </h2>
            </div>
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
          </div>

          {currentChunk && (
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
          )}
        </div>
      </aside>
    </div>
  );
}

