"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MessageCircle,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { getClientChat, saveClientChat } from "@/lib/clientStore";
import type { Book, ChatTurnEntry } from "@/lib/types";

export function ChatTab({ book }: { book: Book }) {
  const { lang, aiLang } = useLanguage();
  const [messages, setMessages] = useState<ChatTurnEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Saaras voice input
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Bulbul voice reply
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/sarvam/chat?bookId=${book.id}`)
      .then((res) => res.json())
      .then((data: { messages?: ChatTurnEntry[] }) => {
        const serverMsgs = data.messages ?? [];
        setMessages(serverMsgs.length > 0 ? serverMsgs : getClientChat(book.id));
      })
      .catch(() => {
        setMessages(getClientChat(book.id));
      })
      .finally(() => setLoading(false));

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [book.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const sendMessage = async (textOverride?: string) => {
    const msg = (textOverride ?? input).trim();
    if (!msg || sending) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: book.id,
          message: msg,
          responseLang: aiLang,
          bookSnapshot: book,
          historySnapshot: messages,
        }),
      });
      const data = (await res.json()) as { messages?: ChatTurnEntry[]; error?: string };
      if (!res.ok || !data.messages) {
        throw new Error(data.error || "Chat failed");
      }
      setMessages(data.messages);
      saveClientChat(book.id, data.messages);
      if (!textOverride) setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed");
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    setConfirmResetOpen(false);
    saveClientChat(book.id, []);
    await fetch(`/api/sarvam/chat?bookId=${book.id}`, { method: "DELETE" }).catch(() => {});
    setMessages([]);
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
          form.append("file", blob, "chat.webm");
          form.append("languageCode", aiLang === "ta" ? "ta-IN" : "en-IN");
          const res = await fetch("/api/sarvam/stt", { method: "POST", body: form });
          const data = (await res.json()) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || "Voice transcription failed");
          }
          setInput(data.transcript);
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
          ? "மைக்ரோஃபோன் அனுமதி கிடைக்கவில்லை."
          : "Microphone permission denied."
      );
    }
  };

  const handleSpeak = async (entry: ChatTurnEntry) => {
    if (playingId === entry.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }

    if (audioRef.current) audioRef.current.pause();
    setLoadingTtsId(entry.id);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: entry.content,
          languageCode: aiLang === "ta" ? "ta-IN" : "en-IN",
          speaker: "ritu",
        }),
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
      setPlayingId(entry.id);
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      await audio.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice playback failed");
    } finally {
      setLoadingTtsId(null);
    }
  };

  const starters =
    lang === "ta"
      ? [
          "இந்தப் பக்கத்தின் முக்கிய கருத்து என்ன?",
          "இதை எளிமையா ஒரு உதாரணத்தோட சொல்லு",
          "என்னை ஒரு சுவாரஸ்யமான கேள்வி கேள்!",
        ]
      : [
          "What's the main takeaway from this book?",
          "Explain it to me with a simple example",
          "Quiz me casually like a friend!",
        ];

  return (
    <div className="toem-card flex flex-col overflow-hidden">
      <ConfirmModal
        open={confirmResetOpen}
        title="Reset Chat?"
        message="Clear this buddy conversation and start fresh?"
        confirmLabel="Clear Chat"
        cancelLabel="Cancel"
        onConfirm={handleReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
      {/* Buddy header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-dashed border-[#121212] bg-[#fafaf7] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#121212] bg-[#121212] text-white">
            <MessageCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
              BUDDY CHAT · SARVAM-105B-CONVERSATIONS
            </p>
            <h2 className="font-toem-display text-[20px] font-bold leading-tight text-[#121212]">
              {lang === "ta" ? "படி நண்பனுடன் உரையாடு" : "Reading Buddy Chat"}
            </h2>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="toem-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{lang === "ta" ? "புதிதா தொடங்கு" : "Reset"}</span>
          </button>
        )}
      </div>

      {/* Message area */}
      <div className="toem-halftone max-h-[55vh] min-h-[300px] space-y-4 overflow-y-auto p-5">
        {loading ? (
          <p className="font-toem-mono text-center text-[12px] font-bold">LOADING...</p>
        ) : messages.length === 0 ? (
          <div className="mx-auto max-w-lg rounded-2xl border-[2.5px] border-[#121212] bg-white p-6 text-center shadow-[4px_4px_0_#121212]">
            <p className="font-toem-display text-[20px] font-bold text-[#121212]">
              {lang === "ta" ? "வணக்கம் நண்பா! பேச ஆரம்பிக்கலாமா?" : "Hey buddy! Ready to discuss?"}
            </p>
            <p className="mt-1 text-[13px] text-[#555550]">
              {lang === "ta"
                ? `“${book.title}” புத்தகத்தைப் பற்றி சுதந்திரமா பேசுங்க — பழைய messages-ம் நினைவில் இருக்கும்.`
                : `Chat naturally about “${book.title}” — I remember our full conversation and cite pages!`}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {starters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendMessage(s)}
                  className="toem-btn px-3.5 py-1.5 text-[12px] font-bold cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => {
            const isUser = m.role === "user";
            return (
              <div
                key={m.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl border-[2.5px] border-[#121212] px-4 py-3 sm:max-w-[74%] ${
                    isUser
                      ? "bg-[#121212] text-white shadow-[3px_3px_0_rgba(18,18,18,0.25)]"
                      : "bg-white text-[#121212] shadow-[3px_3px_0_#121212]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`font-toem-mono text-[10px] font-bold uppercase ${
                        isUser ? "text-neutral-300" : "text-[#6b6b66]"
                      }`}
                    >
                      {isUser
                        ? lang === "ta"
                          ? "நீங்கள்"
                          : "YOU"
                        : lang === "ta"
                          ? "படி நண்பன்"
                          : "BUDDY"}
                    </span>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleSpeak(m)}
                        disabled={loadingTtsId === m.id}
                        className="inline-flex items-center gap-1 rounded-full border border-[#121212] px-2 py-0.5 text-[10px] font-bold hover:bg-[#121212] hover:text-white transition cursor-pointer"
                        aria-label="Play buddy reply"
                      >
                        {loadingTtsId === m.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Volume2
                            className={`h-3 w-3 ${playingId === m.id ? "animate-pulse" : ""}`}
                          />
                        )}
                        <span>{playingId === m.id ? "Stop" : "Listen"}</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[14.5px] leading-relaxed">
                    {m.content}
                  </p>
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#121212] bg-white px-4 py-2.5 text-[13px] font-bold shadow-[3px_3px_0_#121212]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{lang === "ta" ? "யோசிக்கிறேன்..." : "Thinking..."}</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mx-5 mt-3 flex items-start gap-2 rounded-xl border-2 border-[#dc2626] bg-[#fff5f5] p-3 text-[12.5px] font-bold text-[#7f1d1d]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 border-t-[2.5px] border-[#121212] bg-white p-4"
      >
        <button
          type="button"
          onClick={toggleRecording}
          disabled={transcribing || sending}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[2.5px] transition cursor-pointer ${
            recording
              ? "border-[#dc2626] bg-[#dc2626] text-white animate-pulse"
              : "border-[#121212] bg-white text-[#121212] hover:bg-[#f2f2ec]"
          }`}
          aria-label="Speak message (Saaras)"
        >
          {transcribing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : recording ? (
            <Square className="h-4 w-4 fill-current" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            lang === "ta"
              ? "நண்பனிடம் புத்தகத்தைப் பற்றிப் பேசுங்கள்..."
              : "Chat with your reading buddy..."
          }
          className="toem-input h-11 flex-1 px-4 text-[14px]"
        />

        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="toem-btn-ink inline-flex h-11 shrink-0 items-center gap-1.5 px-5 text-[13.5px] font-bold disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{lang === "ta" ? "அனுப்பு" : "Send"}</span>
        </button>
      </form>
    </div>
  );
}

