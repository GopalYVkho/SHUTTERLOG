"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Headphones, Loader2, Pause, Play, Square, Volume2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastContext";
import { t } from "@/lib/i18n";
import { CassetteReel, StoryRadioBird } from "@/components/ToemArtwork";
import type { AudioSegment, Book } from "@/lib/types";

export function RadioTab({ book }: { book: Book }) {
  const bookId = book.id;
  const { lang, aiLang } = useLanguage();
  const copy = t(lang);
  const toast = useToast();

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [segments, setSegments] = useState<AudioSegment[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const playSegment = (index: number, segList = segments) => {
    if (index < 0 || index >= segList.length) {
      setIsPlaying(false);
      setActiveIdx(-1);
      return;
    }
    if (audioRef.current) audioRef.current.pause();

    const seg = segList[index];
    const audio = new Audio(`data:${seg.mimeType};base64,${seg.audioBase64}`);
    audioRef.current = audio;
    setActiveIdx(index);
    setIsPlaying(true);

    audio.onended = () => {
      if (index + 1 < segList.length) playSegment(index + 1, segList);
      else setIsPlaying(false);
    };
    audio.onerror = () => setIsPlaying(false);
    audio.play().catch(() => setIsPlaying(false));
  };

  const handlePauseToggle = () => {
    if (!audioRef.current) {
      if (segments.length > 0) playSegment(0);
      return;
    }
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setActiveIdx(-1);
  };

  const handleGenerate = async () => {
    handleStop();
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/audio-overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId,
          voiceLang: aiLang === "ta" ? "ta-IN" : "en-IN",
          bookSnapshot: book,
        }),
      });
      const data = (await res.json()) as {
        titleTa?: string;
        segments?: AudioSegment[];
        error?: string;
      };
      if (!res.ok || !data.segments) throw new Error(data.error || "Audio generation failed");
      setEpisodeTitle(data.titleTa || "");
      setSegments(data.segments);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Audio generation failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="toem-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            STORY SHOW!
          </p>
          <h2 className="font-toem-display text-[22px] font-bold text-[#121212]">
            Story Radio
          </h2>
          <p className="mt-0.5 text-[13px] text-[#555550]">
            Two friendly voices chat about your book like a fun little show!
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="toem-btn-ink inline-flex items-center gap-2 px-6 py-2.5 text-[13.5px] font-bold disabled:opacity-50 cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{copy.audio.generating}</span>
            </>
          ) : (
            <>
              <Headphones className="h-4 w-4" />
              <span>Make My Story Show!</span>
            </>
          )}
        </button>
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

      {segments.length === 0 ? (
        <div className="toem-card toem-halftone p-8 text-center">
          <div className="mx-auto inline-flex flex-col items-center rounded-2xl border-2 border-[#121212] bg-white px-6 py-5 shadow-[3px_3px_0_#121212]">
            <StoryRadioBird className="h-24 w-28" />
            <p className="mt-1 text-[13.5px] font-bold text-[#121212]">
              Tap &ldquo;Make My Story Show!&rdquo; to hear two friends talk about your book!
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="toem-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-dashed border-[#121212] pb-4">
              <div>
                <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                  SIDE A · TAMIL MIXTAPE
                </p>
                <h3 className="font-toem-display text-[24px] font-bold text-[#121212]">
                  {episodeTitle}
                </h3>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePauseToggle}
                  className="toem-btn-ink inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-bold cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>{copy.audio.pause}</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>{copy.audio.playAll}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="toem-btn p-2.5 cursor-pointer"
                  aria-label={copy.audio.stop}
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              </div>
            </div>

            <div className="toem-halftone flex items-center justify-center gap-6 rounded-2xl border-[2.5px] border-[#121212] py-5 px-4 sm:gap-12">
              <CassetteReel spinning={isPlaying} />
              <div className="font-toem-mono rounded-lg border-2 border-[#121212] bg-white px-4 py-2 text-center">
                <p className="text-[10px] font-bold uppercase text-[#6b6b66]">
                  {isPlaying ? "● ON AIR" : "STANDBY"}
                </p>
                <p className="text-[13px] font-bold text-[#121212]">
                  {activeIdx >= 0
                    ? `${lang === "ta" ? segments[activeIdx].nameTa : segments[activeIdx].nameEn} (${activeIdx + 1}/${segments.length})`
                    : `${segments.length} TRACKS`}
                </p>
              </div>
              <CassetteReel spinning={isPlaying} />
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-toem-mono text-[11px] font-bold uppercase tracking-widest text-[#6b6b66]">
              {copy.audio.transcriptTitle}
            </h4>
            {segments.map((seg, idx) => {
              const isKavin = seg.speaker === "rohan";
              const isCurrent = idx === activeIdx;
              return (
                <div
                  key={idx}
                  className={`flex ${isKavin ? "justify-start" : "justify-end"}`}
                >
                  <button
                    type="button"
                    onClick={() => playSegment(idx)}
                    className={`flex max-w-[90%] items-start gap-3 rounded-2xl border-[2.5px] border-[#121212] p-4 text-left transition cursor-pointer sm:max-w-[78%] ${
                      isCurrent
                        ? "bg-[#121212] text-white shadow-[4px_4px_0_rgba(18,18,18,0.28)]"
                        : "bg-white text-[#121212] shadow-[3px_3px_0_#121212] hover:-translate-y-0.5"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-[13px] font-bold ${
                        isCurrent
                          ? "border-white bg-white text-[#121212]"
                          : isKavin
                            ? "border-[#121212] bg-[#121212] text-white"
                            : "border-[#121212] bg-[#f4f4ee] text-[#121212]"
                      }`}
                    >
                      {isKavin ? "க" : "அ"}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-toem-mono text-[11px] font-bold uppercase">
                          {lang === "ta" ? seg.nameTa : seg.nameEn}
                        </span>
                        {isCurrent && isPlaying && (
                          <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                        )}
                      </div>
                      <p className="mt-1 text-[14.5px] leading-relaxed">{seg.text}</p>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

