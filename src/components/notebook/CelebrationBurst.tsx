"use client";

import React, { useEffect } from "react";
import { Flame, Sparkles, Zap } from "lucide-react";

export interface CelebrationPayload {
  id: number;
  xpAdded: number;
  streakExtended: boolean;
  newStreak: number;
  allDone: boolean;
  lang: "ta" | "en";
}

const CONFETTI_PIECES = [
  { tx: "-180px", ty: "-140px", rot: "210deg", size: 12, kind: "square", fill: "#121212" },
  { tx: "-120px", ty: "-190px", rot: "-150deg", size: 10, kind: "circle", fill: "#dc2626" },
  { tx: "-60px", ty: "-160px", rot: "120deg", size: 14, kind: "star", fill: "#121212" },
  { tx: "10px", ty: "-210px", rot: "-220deg", size: 11, kind: "square", fill: "#ffffff" },
  { tx: "85px", ty: "-185px", rot: "180deg", size: 12, kind: "circle", fill: "#121212" },
  { tx: "155px", ty: "-145px", rot: "-190deg", size: 14, kind: "star", fill: "#dc2626" },
  { tx: "210px", ty: "-80px", rot: "260deg", size: 11, kind: "square", fill: "#121212" },
  { tx: "-220px", ty: "-50px", rot: "-240deg", size: 12, kind: "circle", fill: "#ffffff" },
  { tx: "-170px", ty: "60px", rot: "145deg", size: 11, kind: "square", fill: "#dc2626" },
  { tx: "175px", ty: "55px", rot: "-165deg", size: 13, kind: "circle", fill: "#121212" },
  { tx: "-90px", ty: "120px", rot: "200deg", size: 10, kind: "circle", fill: "#121212" },
  { tx: "95px", ty: "125px", rot: "-205deg", size: 12, kind: "square", fill: "#ffffff" },
  { tx: "-250px", ty: "-115px", rot: "170deg", size: 12, kind: "star", fill: "#121212" },
  { tx: "245px", ty: "-120px", rot: "-175deg", size: 11, kind: "circle", fill: "#dc2626" },
  { tx: "-140px", ty: "-95px", rot: "95deg", size: 9, kind: "square", fill: "#121212" },
  { tx: "130px", ty: "-90px", rot: "-110deg", size: 9, kind: "square", fill: "#121212" },
];

export function CelebrationBurst({
  payload,
  onDone,
}: {
  payload: CelebrationPayload | null;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!payload) return;
    const ms = payload.streakExtended || payload.allDone ? 2500 : 1650;
    const timer = setTimeout(onDone, ms);
    return () => clearTimeout(timer);
  }, [payload, onDone]);

  if (!payload) return null;

  return (
    <div
      key={payload.id}
      onClick={onDone}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 backdrop-blur-[1px] cursor-pointer"
      role="status"
      aria-live="polite"
    >
      {/* Hand-drawn monochrome ink confetti explosion */}
      {CONFETTI_PIECES.map((p, idx) => (
        <span
          key={idx}
          className="confetti-bit"
          style={
            {
              "--tx": p.tx,
              "--ty": p.ty,
              "--rot": p.rot,
              width: p.size,
              height: p.size,
              backgroundColor: p.kind === "star" ? "transparent" : p.fill,
              border: p.kind === "star" ? "none" : "2px solid #121212",
              borderRadius: p.kind === "circle" ? "999px" : "2px",
            } as React.CSSProperties
          }
        >
          {p.kind === "star" && (
            <svg viewBox="0 0 24 24" className="h-full w-full" fill={p.fill} stroke="#121212" strokeWidth="1.5">
              <path d="M12 2l2.9 6.6L22 9.4l-5.4 4.7L18.2 21 12 17.3 5.8 21l1.6-6.9L2 9.4l7.1-.8L12 2z" />
            </svg>
          )}
        </span>
      ))}

      {/* Crisp TOEM celebration card */}
      <div className="anim-pop-in toem-card relative mx-4 max-w-sm p-6 text-center shadow-[7px_7px_0_#121212]">
        {payload.streakExtended ? (
          <>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#121212] bg-[#121212] text-white">
              <Flame className="anim-flame h-11 w-11 fill-white text-white" />
            </div>
            <span className="anim-stamp-slam toem-stamp toem-stamp-red mt-4 inline-flex">
              {payload.lang === "ta" ? "தொடர்ச்சி நீண்டது!" : "STREAK EXTENDED!"}
            </span>
            <p className="font-toem-display mt-2 text-[44px] font-bold leading-none text-[#121212]">
              {payload.newStreak} {payload.lang === "ta" ? "நாள்" : "DAY"}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#121212] bg-[#f4f4ee] px-4 py-1 font-toem-mono text-[13px] font-bold">
              <Zap className="h-4 w-4 fill-[#121212]" />+{payload.xpAdded} XP
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-[#121212] bg-[#121212] text-white">
              {payload.allDone ? (
                <Sparkles className="h-9 w-9" />
              ) : (
                <Zap className="h-9 w-9 fill-white" />
              )}
            </div>
            <p className="font-toem-display mt-3 text-[40px] font-bold leading-none text-[#121212]">
              +{payload.xpAdded} XP
            </p>
            <span className="anim-stamp-slam toem-stamp mt-3 inline-flex">
              {payload.allDone
                ? payload.lang === "ta"
                  ? "3/3 முடிந்தது! ★"
                  : "ALL 3 CLEARED! ★"
                : payload.lang === "ta"
                  ? "சரியான பதில்! ✓"
                  : "STAMP EARNED! ✓"}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

