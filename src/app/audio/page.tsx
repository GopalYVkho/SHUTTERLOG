"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  Headphones,
  Loader2,
  Pause,
  Play,
  Square,
  UploadCloud,
  Volume2,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { t } from "@/lib/i18n";
import { CassetteReel } from "@/components/ToemArtwork";
import type { AudioSegment } from "@/lib/types";

interface BookSummary {
  id: string;
  title: string;
  pageCount: number;
}

export default function AudioPage() {
  const { lang } = useLanguage();
  const copy = t(lang);

  const [books, setBooks] = useState<BookSummary[]>([]);
  const [selectedBookId, setSelectedBookId] = useState("");
  const [loadingBooks, setLoadingBooks] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [segments, setSegments] = useState<AudioSegment[]>([]);

  const [activeIdx, setActiveIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch("/api/books")
      .then((res) => res.json())
      .then((data: { books?: BookSummary[] }) => {
        const list = data.books ?? [];
        setBooks(list);
        if (list.length > 0) setSelectedBookId(list[0].id);
      })
      .catch(() => {})
      .finally(() => setLoadingBooks(false));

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

    if (audioRef.current) {
      audioRef.current.pause();
    }

    const seg = segList[index];
    const audio = new Audio(`data:${seg.mimeType};base64,${seg.audioBase64}`);
    audioRef.current = audio;
    setActiveIdx(index);
    setIsPlaying(true);

    audio.onended = () => {
      if (index + 1 < segList.length) {
        playSegment(index + 1, segList);
      } else {
        setIsPlaying(false);
      }
    };
    audio.onerror = () => {
      setIsPlaying(false);
    };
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
    if (!selectedBookId) return;
    handleStop();
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/sarvam/audio-overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId: selectedBookId }),
      });
      const data = (await res.json()) as {
        titleTa?: string;
        segments?: AudioSegment[];
        error?: string;
      };
      if (!res.ok || !data.segments) {
        throw new Error(data.error || "Audio generation failed");
      }
      setEpisodeTitle(data.titleTa || "");
      setSegments(data.segments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio generation failed");
    } finally {
      setGenerating(false);
    }
  };

  if (loadingBooks) {
    return <p className="p-8 font-toem-mono text-[13px]">{copy.common.loading}</p>;
  }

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
      <div>
        <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
          CASSETTE RADIO · BULBUL V3
        </p>
        <h1 className="font-toem-display text-[32px] font-bold leading-tight text-[#121212]">
          {copy.audio.title}
        </h1>
        <p className="mt-1 max-w-2xl text-[14px] text-[#454540]">{copy.audio.subtitle}</p>
      </div>

      <div className="toem-card flex flex-wrap items-end justify-between gap-4 p-5">
        <div className="w-full sm:w-80">
          <label
            htmlFor="audio-book-select"
            className="font-toem-mono mb-1 block text-[11px] font-bold uppercase text-[#121212]"
          >
            {copy.common.selectBook}
          </label>
          <select
            id="audio-book-select"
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
              <span>{copy.audio.generateBtn}</span>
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
        <div className="toem-card toem-halftone p-10 text-center">
          <p className="inline-block rounded-lg border-2 border-[#121212] bg-white px-5 py-2.5 text-[13px] font-bold">
            {copy.audio.emptyHint}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Portable Cassette Deck */}
          <div className="toem-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-dashed border-[#121212] pb-4">
              <div>
                <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
                  SIDE A · TAMIL MIXTAPE
                </p>
                <h2 className="font-toem-display text-[24px] font-bold text-[#121212]">
                  {episodeTitle}
                </h2>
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

            {/* Spinning Reels Window */}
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

          {/* Alternating Comic Speech-Bubble Transcript */}
          <div className="space-y-3">
            <h3 className="font-toem-mono text-[11px] font-bold uppercase tracking-widest text-[#6b6b66]">
              {copy.audio.transcriptTitle}
            </h3>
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
