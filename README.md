# SHUTTERLOG — Tamil-first Reading Companion

**Sarvam Year-End Hackathon · Track: Read More Books**

SHUTTERLOG is a NotebookLM + Duolingo style reading companion built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Sarvam AI**.

Upload any PDF or page photo, ask source-grounded questions with highlighted page citations (via text or Tamil voice), finish 3 daily bite-sized lessons graded by **Sarvam Prism** to build your reading streak & XP, and listen to a two-voice Tamil audio overview mini-podcast.

---

## Sarvam AI Product Table

| Product | Velai (What it does in SHUTTERLOG) | File |
| :--- | :--- | :--- |
| **Document AI (Sarvam Vision)** | Extracts text + page numbers from uploaded PDFs or page photos (`POST /doc-ai/v1/job/parse`) | `src/app/api/sarvam/upload/route.ts`, `src/lib/sarvam.ts` |
| **Sarvam 105B** | Strictly source-grounded Q&A with verbatim citations, daily 3 micro-lessons generation, two-host Tamil podcast script, and daily reading reminder (`POST /v2/chat/completions`) | `src/app/api/sarvam/ask/route.ts`, `src/app/api/sarvam/lessons/route.ts`, `src/app/api/sarvam/audio-overview/route.ts`, `src/app/api/sarvam/reminder/route.ts` |
| **Sarvam 105B Conversations** | Multi-turn Reading Buddy Chat inside each notebook (`/book/[id]`) with memory, Tamil tone, and page references (`POST /v2/chat/completions`) | `src/app/api/sarvam/chat/route.ts`, `src/components/notebook/ChatTab.tsx` |
| **Saaras (`saaras:v4`)** | Speech-to-text for asking questions by voice in Tamil or English (`POST /speech-to-text`) | `src/app/api/sarvam/stt/route.ts`, `src/app/ask/page.tsx` |
| **Bulbul (`bulbul:v3`)** | Text-to-speech for two-voice Tamil audio overview (`rohan` = Kavin, `ritu` = Ananya) and voice reading reminders (`POST /text-to-speech`) | `src/app/api/sarvam/audio-overview/route.ts`, `src/app/api/sarvam/reminder/route.ts`, `src/app/audio/page.tsx` |
| **Sarvam Prism (`sarvam-prism`)** | Grades quiz answers with calibrated yes/no probability and 0–4 score to award XP (`POST /v2/systemone`) | `src/app/api/sarvam/grade/route.ts`, `src/app/learn/page.tsx` |
| **Mayura (`mayura:v1`)** | Optional Tamil ↔ English translation toggle on Q&A answers (`POST /translate`) | `src/app/api/sarvam/translate/route.ts`, `src/app/ask/page.tsx` |

All Sarvam API calls run **exclusively on the server** under `src/app/api/sarvam/...`. The API key is never exposed to the browser and no mock AI answers are returned when the key is missing.

---

## Setup Steps (Local)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and paste your key from [dashboard.sarvam.ai](https://dashboard.sarvam.ai):
   ```bash
   cp .env.example .env.local
   ```
   ```env
   SARVAM_API_KEY=your_real_sarvam_api_key
   ```
   *(If you already use `SARVAM_API_SUBSCRIPTION_KEY` in `.env`, SHUTTERLOG automatically supports that variable name too.)*

3. **Run development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Type-check & production build**
   ```bash
   npm run lint
   npm run build
   ```

---

## Deploy to Vercel

1. Push this repo to GitHub and import it in Vercel.
2. Under **Project Settings → Environment Variables**, add `SARVAM_API_KEY`.
3. Deploy!

> **Storage Note:** SHUTTERLOG stores books, Q&A history, lessons, streak, and XP in a local JSON file (`data/padi-db.json`) so there are zero native SQLite binary issues on Vercel. On Vercel serverless functions, it writes to `/tmp/padi-data/padi-db.json`, which is ephemeral per serverless instance. For persistent multi-device storage later, swap `src/lib/db.ts` with Vercel Postgres / Supabase / KV.

---

## Project Pages

- `/` — Home Dashboard: streak flame, XP, today's reading goal, **Start** button, AI reading reminder (with voice playback)
- `/upload` — Upload PDF / page photo → Document AI extracts text + page numbers
- `/ask` — Source-grounded Q&A + Saaras mic button + clickable page citations with highlighted lines + strict "source-la இல்லை" refusal
- `/learn` — Daily 3 micro-lessons + Sarvam Prism answer grading + XP & streak updates
- `/audio` — Two-voice Tamil audio overview podcast player (Kavin & Ananya)

