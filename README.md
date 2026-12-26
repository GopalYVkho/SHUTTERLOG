# SHUTTERLOG

Web application for document parsing, source-grounded Q&A, multi-turn chat, flashcard quiz generation/grading, speech-to-text, and text-to-speech built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Sarvam AI REST APIs**.

## Features

- **Document Ingestion (`/upload`)**: Uploads PDFs or page images (up to 15 MB) to Sarvam Document AI, polls the job status, and stores extracted text grouped by page number and reading order.
- **Notebook Workspace (`/book/[id]`)**:
  - **Album**: Displays extracted page text chunks and allows notebook deletion.
  - **Snap**: Single-turn Q&A grounded strictly in uploaded page chunks with verbatim citations and line highlighting. Returns a refusal when the answer is absent from the source. Supports voice input via Saaras STT and optional translation via Mayura.
  - **Buddy Chat**: Multi-turn chat backed by `sarvam-105b-conversations` using the last 12 turns of conversation history and retrieved book context, with optional voice input (Saaras) and per-message audio playback (Bulbul).
  - **Quests**: Generates 3 daily micro-lessons from uploaded pages as 3D flip flashcards. User answers are graded by Sarvam Prism (`noul` yes/no probability + `0–4` score) to award XP and update IST-based daily streaks.
  - **Radio**: Generates a 4–6 turn two-host dialogue script and synthesizes alternating WAV audio segments using Bulbul (`rohan` and `ritu`).
- **Voice Language Selection**: UI copy stays in English. On first visit (and inside Camp Radio), users choose `en-IN` or `ta-IN` for AI replies, STT input, and TTS playback (`localStorage`).

## Sarvam AI API Integration

All Sarvam API calls execute server-side inside `src/app/api/sarvam/*` using `SARVAM_API_KEY` (also falls back to `SARVAM_API_SUBSCRIPTION_KEY`). Missing keys return HTTP `503`.

| Product / Model | Endpoint | Purpose | Files |
| :--- | :--- | :--- | :--- |
| Document AI (`Sarvam Vision`) | `POST /doc-ai/v1/job/parse`, `GET /status`, `GET /results` | Async PDF/image OCR with page numbers & `reading_order` | `src/app/api/sarvam/upload/route.ts`, `src/lib/sarvam.ts` |
| `sarvam-105b` | `POST /v2/chat/completions` | Grounded Q&A JSON, 3 daily lessons, podcast script, reading reminder | `src/app/api/sarvam/ask/route.ts`, `src/app/api/sarvam/lessons/route.ts`, `src/app/api/sarvam/audio-overview/route.ts`, `src/app/api/sarvam/reminder/route.ts` |
| `sarvam-105b-conversations` | `POST /v2/chat/completions` | Multi-turn notebook chat with history | `src/app/api/sarvam/chat/route.ts`, `src/components/notebook/ChatTab.tsx` |
| `saaras:v4` | `POST /speech-to-text` | Speech-to-text (`multipart/form-data`) | `src/app/api/sarvam/stt/route.ts` |
| `bulbul:v3` | `POST /text-to-speech` | Base64 WAV synthesis (`en-IN` / `ta-IN`, `rohan` & `ritu`) | `src/app/api/sarvam/audio-overview/route.ts`, `src/app/api/sarvam/reminder/route.ts`, `src/app/api/sarvam/tts/route.ts` |
| `sarvam-prism` | `POST /v2/systemone` | Calibrated quiz grading (`noul` + `score`) | `src/app/api/sarvam/grade/route.ts` |
| `mayura:v1` | `POST /translate` | On-demand `en-IN` ↔ `ta-IN` translation | `src/app/api/sarvam/translate/route.ts` |

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Lucide icons, Google Fonts (`Fredoka`, `Baloo Thambi 2`, `Noto Sans Tamil`, `Space Mono`)
- **Persistence**: Local JSON file (`data/padi-db.json` in dev, `/tmp/padi-data/padi-db.json` on Vercel) paired with browser `localStorage` (`src/lib/clientStore.ts`). AI API routes accept optional `bookSnapshot` / `lessonSnapshot` / `historySnapshot` payloads so stateless Vercel serverless invocations continue working when `/tmp` is not shared across containers.

## Setup

```bash
npm install
cp .env.example .env.local
```

Set your API key in `.env.local`:

```env
SARVAM_API_KEY=your_sarvam_api_key
```

Optional overrides (see `.env.example`): `SARVAM_CHAT_MODEL`, `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_PRISM_MODEL`.

## Commands

```bash
npm run dev    # Start local dev server
npm run lint   # TypeScript type-check (tsc --noEmit)
npm run build  # Production build
npm start      # Run production server
```

## Deployment (Vercel)

1. Import the repository in Vercel.
2. Add `SARVAM_API_KEY` under **Project Settings → Environment Variables**.
3. Deploy.
