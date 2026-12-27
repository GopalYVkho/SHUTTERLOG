"use client";

import React from "react";

/**
 * Hand-drawn monochrome TOEM-style reading camp illustration.
 * Pure inline SVG: crisp black outlines, soft halftone shading, zero AI slop.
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

      {/* Back mountains */}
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

      {/* Giant cozy stacked books house */}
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

      {/* Reader mascot holding camera */}
      <g transform="translate(212, 54)" stroke="#121212" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 17C8 7 30 7 32 17Z" fill="#121212" />
        <ellipse cx="19" cy="17" rx="16" ry="3.5" fill="#121212" />
        <circle cx="19" cy="28" r="11" fill="#FFFFFF" />
        <rect x="11" y="25" width="16" height="11" rx="2.5" fill="#FFFFFF" />
        <circle cx="19" cy="30.5" r="3.4" fill="#121212" />
        <circle cx="23.5" cy="27.5" r="1" fill="#DC2626" stroke="none" />
        <line x1="14" y1="39" x2="12" y2="44" />
        <line x1="24" y1="39" x2="26" y2="44" />
      </g>

      {/* Little flag */}
      <line x1="274" y1="96" x2="274" y2="68" stroke="#121212" strokeWidth="2.4" />
      <path d="M274 68L302 75L274 82Z" fill="#DC2626" stroke="#121212" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Ground tufts */}
      <path d="M128 164L132 158L136 164" stroke="#121212" strokeWidth="2" strokeLinecap="round" />
      <path d="M324 176L328 170L332 176" stroke="#121212" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Spinning cassette reel for Story Radio.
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

/**
 * Recurring hand-inked SHUTTERLOG buddy mascot with 3 expressive poses.
 */
export function BuddyMascot({
  pose = "wave",
  className = "h-24 w-24",
}: {
  pose?: "wave" | "think" | "party";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 110 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="55" cy="96" rx="24" ry="5" fill="#121212" opacity="0.14" />

      {/* Sparkles for party pose */}
      {pose === "party" && (
        <g fill="#121212">
          <path d="M18 22l2.5 5.5L26 30l-5.5 2.5L18 38l-2.5-5.5L10 30l5.5-2.5z" />
          <path d="M90 18l2 4.5L96.5 24.5 92 26.5 90 31l-2-4.5-4.5-2 4.5-2z" fill="#DC2626" />
          <circle cx="26" cy="48" r="2.5" />
          <circle cx="88" cy="46" r="2.5" />
        </g>
      )}

      {/* Question dots for think pose */}
      {pose === "think" && (
        <g fill="#121212" fontFamily="monospace" fontWeight="700" fontSize="14">
          <text x="80" y="28">?</text>
          <circle cx="77" cy="36" r="2" />
        </g>
      )}

      {/* Wave lines for wave pose */}
      {pose === "wave" && (
        <g stroke="#121212" strokeWidth="2.4" strokeLinecap="round">
          <path d="M84 36C89 39 91 45 89 51" />
          <path d="M90 32C97 36 100 45 97 54" />
        </g>
      )}

      {/* Legs */}
      <path
        d={
          pose === "party"
            ? "M44 82L37 92M66 82L74 91"
            : "M46 81L44 93M64 81L66 93"
        }
        stroke="#121212"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Little round sweater body */}
      <rect
        x="37"
        y="58"
        width="36"
        height="26"
        rx="12"
        fill="#121212"
        stroke="#121212"
        strokeWidth="2.6"
      />
      {/* Camera strap */}
      <line x1="42" y1="60" x2="68" y2="79" stroke="#FFFFFF" strokeWidth="2" />

      {/* Arms */}
      {pose === "wave" && (
        <>
          <path d="M37 68L26 74" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M73 66L82 48" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="82" cy="46" r="4" fill="#FFFFFF" stroke="#121212" strokeWidth="2.4" />
        </>
      )}
      {pose === "party" && (
        <>
          <path d="M37 64L22 46" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M73 64L88 46" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="22" cy="44" r="4" fill="#FFFFFF" stroke="#121212" strokeWidth="2.4" />
          <circle cx="88" cy="44" r="4" fill="#FFFFFF" stroke="#121212" strokeWidth="2.4" />
        </>
      )}
      {pose === "think" && (
        <>
          <path d="M37 68L27 72" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M73 68L82 62" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
          {/* Tiny magnifying glass */}
          <circle cx="84" cy="54" r="8" fill="#FFFFFF" stroke="#121212" strokeWidth="2.6" />
          <line x1="80" y1="59" x2="75" y2="66" stroke="#121212" strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {/* Scarf */}
      <path d="M40 58C48 63 62 63 70 58" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" />

      {/* Big friendly round head */}
      <circle cx="55" cy="42" r="20" fill="#FFFFFF" stroke="#121212" strokeWidth="2.8" />

      {/* Cute beanie hat with pom-pom */}
      <path
        d="M35 37C36 20 74 20 75 37Z"
        fill="#121212"
        stroke="#121212"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <ellipse cx="55" cy="36" rx="22" ry="4.5" fill="#121212" />
      <circle cx="55" cy="18" r="5" fill="#FFFFFF" stroke="#121212" strokeWidth="2.6" />

      {/* Eyes + happy expression */}
      <circle cx="48" cy="45" r="2.6" fill="#121212" />
      <circle cx="62" cy="45" r="2.6" fill="#121212" />
      {/* Rosy ink cheeks */}
      <ellipse cx="42.5" cy="49" rx="3" ry="1.8" fill="#DC2626" opacity="0.35" />
      <ellipse cx="67.5" cy="49" rx="3" ry="1.8" fill="#DC2626" opacity="0.35" />

      {pose === "think" ? (
        <path d="M51 52H59" stroke="#121212" strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <path
          d={pose === "party" ? "M48 50C51 57 59 57 62 50Z" : "M49 51C52 55 58 55 61 51"}
          fill={pose === "party" ? "#121212" : "none"}
          stroke="#121212"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/**
 * Cute chunky cartoon bird wearing headphones for Story Radio empty state.
 */
export function StoryRadioBird({ className = "h-24 w-28" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 130 105"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="62" cy="92" rx="30" ry="5" fill="#121212" opacity="0.14" />

      {/* Floating musical notes */}
      <g fill="#121212" stroke="#121212" strokeWidth="2" strokeLinecap="round">
        <path d="M98 22V38M98 22L112 18V34" fill="none" />
        <circle cx="94" cy="39" r="3.5" />
        <circle cx="108" cy="35" r="3.5" />
        <circle cx="24" cy="24" r="2.2" />
      </g>

      {/* Little feet */}
      <path d="M52 80L50 90M46 90H54M72 80L74 90M70 90H78" stroke="#121212" strokeWidth="2.8" strokeLinecap="round" />

      {/* Tail feathers */}
      <path d="M36 62L18 54L26 66L16 70L34 74Z" fill="#121212" stroke="#121212" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Round bird body */}
      <ellipse cx="62" cy="58" rx="28" ry="25" fill="#FFFFFF" stroke="#121212" strokeWidth="2.8" />

      {/* Wing */}
      <path
        d="M44 58C44 48 64 46 68 58C64 68 48 68 44 58Z"
        fill="#121212"
        stroke="#121212"
        strokeWidth="2.2"
      />

      {/* Beak */}
      <path d="M89 48L102 53L89 58Z" fill="#DC2626" stroke="#121212" strokeWidth="2.4" strokeLinejoin="round" />

      {/* Eye */}
      <circle cx="77" cy="48" r="3" fill="#121212" />
      <circle cx="78" cy="47" r="1" fill="#FFFFFF" />

      {/* Big cozy headphones */}
      <path d="M48 39C50 18 78 18 80 39" stroke="#121212" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="42" y="37" width="11" height="17" rx="5" fill="#121212" stroke="#121212" strokeWidth="2" />
      <rect x="45" y="41" width="3" height="9" rx="1.5" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Tiny sleepy cat curled on stacked books for empty shelf states.
 */
export function SleepyBookCat({ className = "h-24 w-32" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Floating Zzz */}
      <g fill="#121212" fontFamily="monospace" fontWeight="700">
        <text x="92" y="24" fontSize="13">Z</text>
        <text x="104" y="16" fontSize="10">z</text>
      </g>

      {/* Stacked books */}
      <rect x="20" y="72" width="100" height="18" rx="4" fill="#FFFFFF" stroke="#121212" strokeWidth="2.6" />
      <line x1="34" y1="72" x2="34" y2="90" stroke="#121212" strokeWidth="2.4" />
      <line x1="46" y1="81" x2="106" y2="81" stroke="#121212" strokeWidth="2" strokeLinecap="round" />

      <rect x="28" y="56" width="84" height="16" rx="4" fill="#121212" stroke="#121212" strokeWidth="2.6" />
      <line x1="40" y1="64" x2="100" y2="64" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />

      {/* Curled cat body */}
      <ellipse cx="66" cy="46" rx="26" ry="15" fill="#FFFFFF" stroke="#121212" strokeWidth="2.6" />
      {/* Tail */}
      <path d="M40 50C26 52 24 38 36 38" stroke="#121212" strokeWidth="3.2" strokeLinecap="round" />
      {/* Head + ears */}
      <circle cx="82" cy="41" r="12" fill="#FFFFFF" stroke="#121212" strokeWidth="2.6" />
      <path d="M73 32L75 22L81 30Z" fill="#121212" stroke="#121212" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M84 30L90 22L92 33Z" fill="#121212" stroke="#121212" strokeWidth="1.8" strokeLinejoin="round" />
      {/* Closed sleepy eyes */}
      <path d="M77 41C78.5 43 80.5 43 82 41M85 41C86.5 43 88.5 43 90 41" stroke="#121212" strokeWidth="2" strokeLinecap="round" />
      <circle cx="84" cy="44.5" r="1.4" fill="#DC2626" />
    </svg>
  );
}

/**
 * Step 01 art: Hand-inked camera snapping an open book with flash burst.
 */
export function StepSnapArt({ className = "h-20 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      {/* Flash burst lines */}
      <path d="M88 14L96 8M96 24L106 23M80 12L78 4" stroke="#121212" strokeWidth="2.4" strokeLinecap="round" />
      {/* Mini open book peeking behind */}
      <path d="M18 36C28 31 40 31 48 36V66C40 61 28 61 18 66V36Z" fill="#FFFFFF" stroke="#121212" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M48 36C56 31 68 31 78 36V66C68 61 56 61 48 66V36Z" fill="#F4F4EE" stroke="#121212" strokeWidth="2.4" strokeLinejoin="round" />
      <line x1="25" y1="45" x2="41" y2="45" stroke="#121212" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="25" y1="52" x2="39" y2="52" stroke="#121212" strokeWidth="1.8" strokeLinecap="round" />
      {/* Chunky TOEM camera in front */}
      <rect x="44" y="28" width="56" height="42" rx="8" fill="#121212" stroke="#121212" strokeWidth="2.4" />
      <rect x="59" y="21" width="22" height="10" rx="3" fill="#121212" />
      <circle cx="72" cy="49" r="12" fill="#FFFFFF" stroke="#121212" strokeWidth="2.2" />
      <circle cx="72" cy="49" r="5.5" fill="#121212" />
      <circle cx="74" cy="47" r="1.8" fill="#FFFFFF" />
      <circle cx="90" cy="36" r="3" fill="#DC2626" />
      {/* Ground line */}
      <line x1="12" y1="76" x2="108" y2="76" stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
    </svg>
  );
}

/**
 * Step 02 art: Overlapping comic speech bubbles + tiny music note.
 */
export function StepChatArt({ className = "h-20 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      {/* Back dark speech bubble */}
      <rect x="48" y="16" width="56" height="36" rx="12" fill="#121212" stroke="#121212" strokeWidth="2.4" />
      <path d="M88 52L96 62L78 52Z" fill="#121212" stroke="#121212" strokeWidth="2" strokeLinejoin="round" />
      <line x1="60" y1="30" x2="92" y2="30" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="60" y1="39" x2="82" y2="39" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      {/* Front white speech bubble */}
      <rect x="14" y="34" width="54" height="34" rx="12" fill="#FFFFFF" stroke="#121212" strokeWidth="2.6" />
      <path d="M24 68L18 78L36 68Z" fill="#FFFFFF" stroke="#121212" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Chat dots inside */}
      <circle cx="30" cy="51" r="3" fill="#121212" />
      <circle cx="41" cy="51" r="3" fill="#DC2626" />
      <circle cx="52" cy="51" r="3" fill="#121212" />
      {/* Little music note floating */}
      <path d="M32 14V26M32 14L42 11V23" stroke="#121212" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="29" cy="27" r="2.8" fill="#121212" />
      <circle cx="39" cy="24" r="2.8" fill="#121212" />
    </svg>
  );
}

/**
 * Step 03 art: Hand-inked chunky star badge + streak flame & confetti.
 */
export function StepStarArt({ className = "h-20 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      {/* Confetti flecks */}
      <rect x="16" y="18" width="6" height="6" rx="1" fill="#121212" transform="rotate(-18 16 18)" />
      <circle cx="100" cy="20" r="3.5" fill="#DC2626" />
      <rect x="96" y="52" width="6" height="6" rx="1" fill="#121212" transform="rotate(22 96 52)" />
      <circle cx="20" cy="58" r="3" fill="#121212" />
      {/* Big happy star medal */}
      <path
        d="M52 12L60.2 29.8L79.6 32.1L65.2 45.4L69.1 64.6L52 55L34.9 64.6L38.8 45.4L24.4 32.1L43.8 29.8L52 12Z"
        fill="#FFFFFF"
        stroke="#121212"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Cute star smile */}
      <circle cx="46.5" cy="39" r="2" fill="#121212" />
      <circle cx="57.5" cy="39" r="2" fill="#121212" />
      <path d="M47 45C50 48.5 54 48.5 57 45" stroke="#121212" strokeWidth="2" strokeLinecap="round" />
      {/* Little red streak flame tucked on right */}
      <path
        d="M84 44C91 52 93 58 91 65C89 71 84 74 79 74C74 74 69 70 69 64C69 58 74 54 77 50C77 54 79 56 81 56C82 52 83 48 84 44Z"
        fill="#DC2626"
        stroke="#121212"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <line x1="18" y1="76" x2="104" y2="76" stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
    </svg>
  );
}
