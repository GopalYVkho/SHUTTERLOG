"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Camera,
  Check,
  Languages,
  Loader2,
  MessageCircle,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { BuddyMascot } from "@/components/ToemArtwork";
import { fmt } from "@/lib/i18n";
import { getClientChat, saveClientChat, saveClientQA } from "@/lib/clientStore";
import { MODEL_LIMITS, validateAudioFile } from "@/lib/validation";
import type { Book, ChatTurnEntry, Citation, QAEntry } from "@/lib/types";

type ComposerMode = "ask" | "chat";

export function CenterWorkspace({
  book,
  filteredBook,
  selectedCount,
  initialHistory,
  onHistoryChange,
  onCitationClick,
}: {
  book: Book;
  filteredBook: Book;
  selectedCount: number;
  initialHistory: QAEntry[];
  onHistoryChange: (entries: QAEntry[]) => void;
  onCitationClick: (c: Citation) => void;
}) {
  const { lang, voiceLang, ui } = useLanguage();
  const toast = useToast();

  const [mode, setMode] = useState<ComposerMode>("ask");
  const [qaHistory, setQaHistory] = useState<QAEntry[]>(initialHistory);
  const [chatMessages, setChatMessages] = useState<ChatTurnEntry[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Saaras mic
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Bulbul voice reply
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Mayura translate
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setQaHistory(initialHistory);
  }, [initialHistory]);

  useEffect(() => {
    fetch(`/api/sarvam/chat?bookId=${book.id}`)
      .then((res) => res.json())
      .then((data: { messages?: ChatTurnEntry[] }) => {
        const serverMsgs = data.messages ?? [];
        setChatMessages(serverMsgs.length > 0 ? serverMsgs : getClientChat(book.id));
      })
      .catch(() => setChatMessages(getClientChat(book.id)));

    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [book.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [qaHistory.length, chatMessages.length, busy]);

  const submitPrompt = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || busy) return;

    if (selectedCount === 0) {
      toast.error("Please select at least 1 page on the left first!");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      if (mode === "ask") {
        const res = await fetch("/api/sarvam/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookId: book.id,
            question: text,
            responseLang: voiceLang,
            bookSnapshot: filteredBook,
          }),
        });
        const data = (await res.json()) as { entry?: QAEntry; error?: string };
        if (!res.ok || !data.entry) {
          throw new Error(data.error || "Failed to get answer");
        }
        const next = [data.entry, ...qaHistory];
        setQaHistory(next);
        saveClientQA(book.id, next);
        onHistoryChange(next);
        if (!promptOverride) setInput("");
        if (data.entry.foundInSource && data.entry.citations[0]) {
          onCitationClick(data.entry.citations[0]);
        }
      } else {
        const res = await fetch("/api/sarvam/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookId: book.id,
            message: text,
            responseLang: voiceLang,
            bookSnapshot: filteredBook,
            historySnapshot: chatMessages,
          }),
        });
        const data = (await res.json()) as { messages?: ChatTurnEntry[]; error?: string };
        if (!res.ok || !data.messages) {
          throw new Error(data.error || "Chat failed");
        }
        setChatMessages(data.messages);
        saveClientChat(book.id, data.messages);
        if (!promptOverride) setInput("");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleResetChat = async () => {
    setConfirmResetOpen(false);
    saveClientChat(book.id, []);
    await fetch(`/api/sarvam/chat?bookId=${book.id}`, { method: "DELETE" }).catch(() => {});
    setChatMessages([]);
  };

  const toggleRecording = async () => {
    if (recording) {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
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
        if (recTimerRef.current) clearInterval(recTimerRef.current);
        setRecSeconds(0);
        stream.getTracks().forEach((t) => t.stop());
        const cleanMime =
          (recorder.mimeType || "audio/webm").split(";")[0].trim().toLowerCase() ||
          "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: cleanMime });
        const check = validateAudioFile({
          name: "voice.webm",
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
          form.append("file", blob, "voice.webm");
          form.append("languageCode", voiceLang);
          const res = await fetch("/api/sarvam/stt", { method: "POST", body: form });
          const data = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || "Voice transcription failed");
          }
          setInput(data.transcript.slice(0, MODEL_LIMITS.chat.maxMessageChars));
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
      const msg = ui.snap.micDenied;
      setError(msg);
      toast.error(msg);
    }
  };

  const handleSpeak = async (id: string, text: string) => {
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) audioRef.current.pause();
    setLoadingTtsId(id);
    try {
      const res = await fetch("/api/sarvam/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode: voiceLang, speaker: "ritu" }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64 || !data.mimeType) {
        throw new Error(data.error || "Voice playback failed");
      }
      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audioRef.current = audio;
      setPlayingId(id);
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      await audio.play();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Voice playback failed");
    } finally {
      setLoadingTtsId(null);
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
      toast.error(err instanceof Error ? err.message : "Translate failed");
    } finally {
      setTranslatingId(null);
    }
  };

  const previewText = book.chunks[0]?.text.slice(0, 260) ?? "";

  return (
    <section className="toem-card flex min-h-[540px] flex-col overflow-hidden lg:min-h-[calc(100vh-104px)]">
      <ConfirmModal
        open={confirmResetOpen}
        title={ui.chat.resetTitle}
        message={ui.chat.resetMsg}
        confirmLabel={ui.chat.resetConfirm}
        cancelLabel={ui.chat.resetKeep}
        onConfirm={handleResetChat}
        onCancel={() => setConfirmResetOpen(false)}
      />

      {/* Mode Switch Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-[#d4d4cc] bg-[#fafaf7] px-3.5 py-2.5 sm:px-5">
        <div className="inline-flex rounded-full border-2 border-[#121212] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setMode("ask")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold transition cursor-pointer ${
              mode === "ask"
                ? "bg-[#121212] text-white"
                : "text-[#121212] hover:bg-[#f2f2ec]"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>{ui.book.modeAsk}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("chat")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold transition cursor-pointer ${
              mode === "chat"
                ? "bg-[#121212] text-white"
                : "text-[#121212] hover:bg-[#f2f2ec]"
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{ui.book.modeChat}</span>
          </button>
        </div>

        {mode === "chat" && chatMessages.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="toem-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{ui.chat.reset}</span>
          </button>
        )}
      </div>

      {/* Main Scrollable Stream */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
        {/* Book Summary Overview Block (NotebookLM-inspired!) */}
        <div className="space-y-2 border-b-2 border-dashed border-[#e5e5de] pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#121212] bg-[#f4f4ee] shadow-[2px_2px_0_#121212]">
            <BookOpen className="h-5 w-5 text-[#121212]" />
          </div>
          <h2 className="font-toem-display break-words text-[24px] font-bold leading-tight text-[#121212] sm:text-[28px]">
            {book.title}
          </h2>
          <p className="font-toem-mono text-[10.5px] font-bold uppercase text-[#6b6b66]">
            {book.pageCount} {book.pageCount === 1 ? ui.common.pageUpper : ui.common.pagesUpper} · {book.language}
          </p>
          {previewText && (
            <p className="text-[13.5px] leading-relaxed text-[#3a3a36]">
              {previewText}
              {book.chunks[0] && book.chunks[0].text.length > 260 ? "…" : ""}
            </p>
          )}
        </div>

        {/* Starter chips when empty */}
        {mode === "ask" && qaHistory.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-[#d4d4cc] bg-[#fafaf7] p-5 text-center space-y-3">
            <BuddyMascot pose="think" className="mx-auto h-20 w-20" />
            <p className="text-[13px] font-bold text-[#121212]">{ui.snap.emptyHint}</p>
          </div>
        )}

        {mode === "chat" && chatMessages.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-[#d4d4cc] bg-[#fafaf7] p-5 text-center space-y-3">
            <BuddyMascot pose="wave" className="mx-auto h-20 w-20" />
            <p className="text-[13px] font-bold text-[#121212]">{ui.chat.emptyTitle}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {ui.chat.starters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => submitPrompt(s)}
                  className="toem-btn px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ASK STREAM */}
        {mode === "ask" &&
          qaHistory.map((entry) => (
            <article key={entry.id} className="space-y-2.5">
              {/* User Question bubble (right) */}
              <div className="flex justify-end">
                <div className="max-w-[88%] rounded-2xl border-2 border-[#121212] bg-[#121212] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-[2px_2px_0_rgba(18,18,18,0.2)]">
                  {entry.question}
                </div>
              </div>

              {/* Grounded Answer card (left) */}
              <div className="toem-card-sm space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {entry.foundInSource ? (
                    <span className="toem-stamp">
                      <Check className="h-3 w-3 stroke-[3]" />
                      {ui.snap.foundStamp}
                    </span>
                  ) : (
                    <span className="toem-stamp toem-stamp-red">
                      {ui.snap.notInBookStamp}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSpeak(entry.id, entry.answer)}
                    disabled={loadingTtsId === entry.id}
                    className="inline-flex items-center gap-1 rounded-full border border-[#121212] px-2.5 py-0.5 text-[10.5px] font-bold hover:bg-[#121212] hover:text-white transition cursor-pointer"
                  >
                    {loadingTtsId === entry.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Volume2
                        className={`h-3 w-3 ${playingId === entry.id ? "animate-pulse" : ""}`}
                      />
                    )}
                    <span>{playingId === entry.id ? ui.chat.stop : ui.chat.listen}</span>
                  </button>
                </div>

                <p className="text-[14.5px] leading-relaxed text-[#121212]">{entry.answer}</p>

                {translations[entry.id] && (
                  <p className="rounded-lg border-2 border-dashed border-[#121212] bg-[#f4f4ee] px-3 py-2 text-[13px] text-[#121212]">
                    {translations[entry.id]}
                  </p>
                )}

                {!entry.foundInSource && (
                  <p className="text-[12px] font-bold text-[#6b6b66]">{ui.snap.notFoundHint}</p>
                )}

                {entry.foundInSource && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[#e5e5de] pt-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {entry.citations.map((c, idx) => (
                        <button
                          key={`${entry.id}-${idx}`}
                          type="button"
                          onClick={() => onCitationClick(c)}
                          className="toem-btn font-toem-mono px-2.5 py-1 text-[10.5px] font-bold cursor-pointer"
                        >
                          {ui.common.pageUpper} {String(c.pageNumber).padStart(2, "0")}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTranslate(entry)}
                      disabled={translatingId === entry.id}
                      className="inline-flex items-center gap-1 rounded-full border border-[#121212] px-2.5 py-0.5 text-[10.5px] font-bold hover:bg-[#121212] hover:text-white transition cursor-pointer"
                    >
                      <Languages className="h-3 w-3" />
                      <span>
                        {translatingId === entry.id
                          ? ui.common.translating
                          : translations[entry.id]
                            ? ui.common.hide
                            : lang === "ta"
                              ? ui.common.translateToEn
                              : ui.common.translateToTa}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}

        {/* CHAT STREAM */}
        {mode === "chat" &&
          chatMessages.map((m) => {
            const isUser = m.role === "user";
            return (
              <div
                key={m.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[90%] break-words rounded-2xl border-2 border-[#121212] px-3.5 py-2.5 sm:max-w-[82%] ${
                    isUser
                      ? "bg-[#121212] text-white shadow-[2px_2px_0_rgba(18,18,18,0.2)]"
                      : "bg-white text-[#121212] shadow-[2px_2px_0_#121212]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-toem-mono text-[9.5px] font-bold uppercase ${
                        isUser ? "text-neutral-300" : "text-[#6b6b66]"
                      }`}
                    >
                      {isUser ? ui.chat.youLabel : ui.chat.buddyLabel}
                    </span>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleSpeak(m.id, m.content)}
                        disabled={loadingTtsId === m.id}
                        className="inline-flex items-center gap-1 rounded-full border border-[#121212] px-2 py-0.5 text-[10px] font-bold hover:bg-[#121212] hover:text-white transition cursor-pointer"
                      >
                        {loadingTtsId === m.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Volume2
                            className={`h-3 w-3 ${playingId === m.id ? "animate-pulse" : ""}`}
                          />
                        )}
                        <span>{playingId === m.id ? ui.chat.stop : ui.chat.listen}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed">
                    {m.content}
                  </p>
                </div>
              </div>
            );
          })}

        {busy && (
          <div className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#121212] bg-[#fafaf7] px-3.5 py-2 text-[12.5px] font-bold">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{mode === "ask" ? ui.snap.thinking : ui.chat.thinking}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fff5f5] p-3 text-[12.5px] font-bold text-[#7f1d1d]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Sticky Composer (NotebookLM-style pill!) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPrompt();
        }}
        className="border-t-2 border-[#121212] bg-[#fafaf7] p-3 sm:p-3.5"
      >
        <div className="flex items-center gap-1.5 rounded-2xl border-[2.5px] border-[#121212] bg-white p-1.5 shadow-[3px_3px_0_#121212] sm:gap-2 sm:p-2">
          <button
            type="button"
            onClick={toggleRecording}
            disabled={transcribing || busy}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition cursor-pointer ${
              recording
                ? "border-[#dc2626] bg-[#dc2626] text-white animate-pulse"
                : "border-[#121212] bg-white text-[#121212] hover:bg-[#f2f2ec]"
            }`}
            aria-label={ui.snap.micStart}
            title={ui.snap.micStart}
          >
            {transcribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : recording ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <input
            type="text"
            maxLength={MODEL_LIMITS.chat.maxMessageChars}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              recording
                ? `${ui.chat.listening} ${recSeconds}/${MODEL_LIMITS.saaras.maxDurationSeconds}s`
                : mode === "ask"
                  ? ui.snap.placeholder
                  : ui.chat.inputPlaceholder
            }
            className="min-w-0 flex-1 bg-transparent px-1.5 text-[13.5px] text-[#121212] outline-none sm:text-[14px]"
          />

          <span className="font-toem-mono hidden shrink-0 rounded-full border border-[#d4d4cc] bg-[#fafaf7] px-2 py-0.5 text-[10px] font-bold text-[#6b6b66] sm:inline-block">
            {fmt(ui.book.activeSources, { count: selectedCount })}
          </span>

          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={ui.snap.sendBtn}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#121212] bg-[#121212] text-white transition hover:bg-[#262626] disabled:opacity-40 cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
}

