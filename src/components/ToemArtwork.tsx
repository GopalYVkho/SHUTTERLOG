"use client";

import React from "react";

/**
 * Hand-drawn monochrome TOEM-style reading camp illustration.
 * Pure inline SVG: crisp black outlines, soft halftone shading, zero external images.
 */
export function ToemCampScene({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Monochrome reading camp illustration"
    >
      <defs>
        <pattern id="toemDots" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#121212" opacity="0.22" />
        </pattern>
      </defs>

      {/* Sky clouds */}
      <path
        d="M52 52C52 44 59 38 68 38C71 30 79 25 89 25C101 25 111 33 113 44C121 44 127 50 127 57H52V52Z"
        fill="#FFFFFF"
        stroke="#121212"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M322 48C322 42 327 37 334 37C337 31 344 27 352 27C362 27 370 34 372 43C379 43 384 48 384 54H322V48Z"
        fill="#FFFFFF"
        stroke="#121212"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Crescent moon + sparkles */}
      <path
        d="M238 22C227 24 220 34 222 45C224 55 234 62 245 60C237 56 232 48 232 39C232 32 234 26 238 22Z"
        fill="#121212"
      />
      <path d="M180 42L182 48L188 50L182 52L180 58L178 52L172 50L178 48L180 42Z" fill="#121212" />
      <circle cx="275" cy="36" r="2.5" fill="#121212" />
      <circle cx="156" cy="24" r="2" fill="#121212" />

      {/* Back mountains (TOEM Scandinavian hill vibe) */}
      <path
        d="M-10 175L92 78L176 142L262 66L365 148L470 86V210H-10V175Z"
        fill="url(#toemDots)"
        stroke="#121212"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Foreground soft hill */}
      <path
        d="M-10 170C80 132 185 130 290 156C355 172 420 152 470 144V215H-10V170Z"
        fill="#FFFFFF"
        stroke="#121212"
        strokeWidth="2.8"
      />

      {/* Pine trees left */}
      <g stroke="#121212" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M62 152L46 152L54 134L48 134L58 112L68 134L62 134L70 152H62Z" fill="#121212" />
        <path d="M88 154L76 154L82 140L78 140L86 123L94 140L90 140L96 154H88Z" fill="#FFFFFF" />
      </g>

      {/* Pine tree right */}
      <g stroke="#121212" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M385 162L371 162L378 145L373 145L383 122L393 145L388 145L395 162H385Z" fill="#121212" />
      </g>

      {/* Giant cozy stacked books house / monument */}
      <g stroke="#121212" strokeWidth="2.6" strokeLinejoin="round">
        <rect x="166" y="138" width="128" height="24" rx="4" fill="#FFFFFF" />
        <line x1="178" y1="138" x2="178" y2="162" />
        <line x1="190" y1="145" x2="278" y2="145" strokeWidth="1.8" />
        <line x1="190" y1="153" x2="255" y2="153" strokeWidth="1.8" />

        <rect x="178" y="116" width="104" height="22" rx="4" fill="#121212" />
        <line x1="192" y1="127" x2="268" y2="127" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />

        <rect x="190" y="96" width="82" height="20" rx="4" fill="#FFFFFF" />
        <line x1="202" y1="96" x2="202" y2="116" />
      </g>

      {/* Little round TOEM-style reader mascot holding a camera! */}
      <g transform="translate(212, 54)" stroke="#121212" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {/* Hat */}
        <path d="M6 17C8 7 30 7 32 17Z" fill="#121212" />
        <ellipse cx="19" cy="17" rx="16" ry="3.5" fill="#121212" />
        {/* Head */}
        <circle cx="19" cy="28" r="11" fill="#FFFFFF" />
        {/* Camera held in front */}
        <rect x="11" y="25" width="16" height="11" rx="2.5" fill="#FFFFFF" />
        <circle cx="19" cy="30.5" r="3.4" fill="#121212" />
        <circle cx="23.5" cy="27.5" r="1" fill="#DC2626" stroke="none" />
        {/* Legs */}
        <line x1="14" y1="39" x2="12" y2="44" />
        <line x1="24" y1="39" x2="26" y2="44" />
      </g>

      {/* Cute little flag on right book */}
      <line x1="274" y1="96" x2="274" y2="68" stroke="#121212" strokeWidth="2.4" />
      <path d="M274 68L302 75L274 82Z" fill="#DC2626" stroke="#121212" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Ground tufts */}
      <path d="M128 164L132 158L136 164" stroke="#121212" strokeWidth="2" strokeLinecap="round" />
      <path d="M324 176L328 170L332 176" stroke="#121212" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Spinning cassette reel for the two-voice Tamil Radio page.
 */
export function CassetteReel({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`h-12 w-12 ${spinning ? "reel-spinning" : ""}`}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="28" fill="#121212" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="32" cy="32" r="11" fill="#FFFFFF" />
      <rect x="30" y="7" width="4" height="10" rx="2" fill="#FFFFFF" />
      <rect x="30" y="47" width="4" height="10" rx="2" fill="#FFFFFF" />
      <rect x="7" y="30" width="10" height="4" rx="2" fill="#FFFFFF" />
      <rect x="47" y="30" width="10" height="4" rx="2" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="4.5" fill="#121212" />
    </svg>
  );
}

