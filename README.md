<div align="center">

<img src="public/icons/icon-512.png" alt="SHUTTERLOG Logo" width="110" height="110" />

# SHUTTERLOG

**Snap a book page. Parse, ask, chat, quiz, and listen in 5 Indian languages.**

Built with **Next.js 15**, **TypeScript**, **Tailwind CSS v4**, **MySQL / TiDB Cloud**, and **Sarvam AI**.

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)
![PWA](https://img.shields.io/badge/PWA-Installable-121212?style=for-the-badge)
![Sarvam AI](https://img.shields.io/badge/Powered_by-Sarvam_AI-121212?style=for-the-badge)

**[English](#english) · [தமிழ்](#tamil)**

</div>

---

## Screenshots

### 1. Pick Your Language (5 Indian Languages)
Choose **English, தமிழ், ಕನ್ನಡ, తెలుగు, or हिन्दी** on first visit — the entire UI, AI replies, quizzes, and voice reading switch together. Change anytime from the navbar dropdown.

![Pick Your Language](docs/screenshots/01-language-picker.jpg)

### 2. Guided First-Time Tour
Need help getting started? A 5-step interactive spotlight tour walks through every control (replayable anytime via the `?` button in the navbar).

![Interactive Guided Tour](docs/screenshots/02-guided-tour.jpg)

### 3. Story Camp Dashboard (Guest or Google Sign-In)
Start immediately as a **guest** (private tab `sessionStorage`, cleared when the tab closes — zero login wall), or optionally **Sign in with Google** to persist books, chats, XP stars, and streaks in MySQL / TiDB.

![Story Camp Dashboard](docs/screenshots/03-dashboard.png)

### 4. Add a New Book (Direct 3-Panel Workspace)
Clicking **Add a Book** opens an empty 3-panel workspace (`/book/new`) — drop 1 to 20 book photos or PDFs (`<= 3 MB` each) inside **Sources**, reorder pages, pick book language, and extract directly via **Sarvam Vision**.

![Add a New Book](docs/screenshots/04-add-book.png)

### 5. Book Workspace — Sources, Ask & Chat, and Studio
Select specific pages in **Sources** (click any page to view/highlight in a spiral notebook modal), switch between **Ask Me!** and **Chat Friend** with voice input/playback in the center, and launch **Story Radio** (independent 5-language picker) or **Fun Quiz** from **Studio**.

![3-Panel Book Workspace](docs/screenshots/05-book-workspace.png)

---

<a id="english"></a>

## English

### Overview

SHUTTERLOG turns uploaded book pages (PDFs or screenshots) into a 3-panel reading workspace powered server-side by 7 Sarvam AI models.

- **Full 5-language UI + AI + Voice**: `English (en-IN)`, `Tamil (ta-IN)`, `Kannada (kn-IN)`, `Telugu (te-IN)`, `Hindi (hi-IN)` — plus an independent language picker inside **Story Radio**
- **Strict Guest Privacy**: Anonymous users work strictly inside browser `sessionStorage` (wiped automatically on tab close; never written to or read from the shared DB)
- **Optional Google Sign-In**: Signed-in users get private, `user_id`-scoped books, chats, quizzes, XP, and streaks in MySQL / TiDB Cloud
- **Mobile-first & PWA**: Responsive down to `360 × 800`, installable via `/manifest.webmanifest` and `public/sw.js`
- **Clear Visual Hierarchy**: Tactile ink-bordered Polaroid cards/buttons for actions, flat read-only strips for steps, features, streak & XP counters, and portal-rendered modals (`ConfirmModal`) above sticky panels

---

### Installation

```bash
git clone https://github.com/GopalYVkho/SHUTTERLOG.git
cd SHUTTERLOG
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

---

### Configuration

All secrets stay server-side. Never commit `.env` or `.env.local`.

| Variable | Required | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `SARVAM_API_KEY` | Yes | — | Sarvam AI API key (`SARVAM_API_SUBSCRIPTION_KEY` also supported) |
| `DATABASE_URL` | No | — | MySQL / TiDB Cloud connection URI (auto-enables TLS for remote hosts) |
| `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | No | `shutterlog` | Local MySQL alternative when `DATABASE_URL` is unset |
| `NEXTAUTH_URL` | No | — | App URL (`http://localhost:3000` or your deployed domain) |
| `NEXTAUTH_SECRET` | No | — | Random secret for NextAuth JWT sessions |
| `GOOGLE_CLIENT_ID` | No | — | Google OAuth Client ID (enables optional Sign-In) |
| `GOOGLE_CLIENT_SECRET` | No | — | Google OAuth Client Secret |
| `SARVAM_CHAT_MODEL` | No | `sarvam-105b` | Override chat/Q&A model |
| `SARVAM_CONVERSATIONS_MODEL` | No | `sarvam-105b-conversations` | Override multi-turn chat model |
| `SARVAM_STT_MODEL` | No | `saaras:v4` | Override speech-to-text model |
| `SARVAM_TTS_MODEL` | No | `bulbul:v3` | Override text-to-speech model |
| `SARVAM_PRISM_MODEL` | No | `sarvam-prism` | Override quiz grading model |

If no DB variable is set, signed-in storage falls back to `data/padi-db.json` (local) or `/tmp` + browser `localStorage` (serverless). Anonymous guests always use `sessionStorage`.

---

### Example Usage

#### 1. Direct 3-Panel Upload (`/book/new`)

Click **Add a Book** from the navbar, hero, or shelf (legacy `/upload` redirects to `/book/new`). Drop 1 to 20 files (`PDF`, `JPG`, `PNG`, `TIFF`, max **3 MB each**), reorder pages with arrow controls, and extract sequentially via Sarvam Vision directly into the 3-panel workspace.

#### 2. Sources Panel & Page Highlighting

Check or uncheck pages in **Sources** to scope AI answers, chats, quizzes, and audio shows to specific pages. Click any page row (or any citation chip) to open the spiral field-notebook modal with exact matching lines highlighted. Add more pages or delete individual pages inline.

#### 3. Grounded Q&A vs Multi-turn Chat (Center Panel)

Toggle right inside the center panel header:

- **Ask Me!** (`sarvam-105b`): Single-turn fact-finder strictly grounded in selected pages with clickable page citations, highlighted quotes, honest refusal when absent, Mayura translation, and Bulbul voice playback.
- **Chat Friend** (`sarvam-105b-conversations`): Casual reading partner remembering the last 12 turns, with Bulbul **Listen** playback and playful follow-ups.

Both support voice input via the Saaras v4 mic button (30s auto-stop countdown).

#### 4. Daily Flashcard Quiz (**Studio → Fun Quiz**)

Generate 3 micro-lessons in your active language as 3D flip flashcards. Answers are graded by Sarvam Prism (`noul` yes/no probability + `0–4` score) to award `+25 XP` and update IST daily streaks with celebration animations.

#### 5. Two-Voice Story Radio (**Studio → Story Radio**)

Pick any of the 5 languages independently inside the Story Radio card, generate a 4–6 turn dialogue script strictly from selected pages, and play alternating WAV tracks (`rohan` and `ritu`) synthesized with Bulbul v3.

#### 6. Global Language Switching (Navbar)

Switch between **EN / TA / KN / TE / HI** anytime from the navbar globe dropdown or the first-visit modal. The entire UI, `<html lang>`, AI replies, quizzes, and voice playback switch immediately.

---

### API Smoke Checks

```bash
# Check Sarvam key and active storage backend (mysql / local-json / vercel-tmp)
curl http://localhost:3000/api/sarvam/status

# Check optional Google OAuth status
curl http://localhost:3000/api/auth/status

# Fetch dashboard data (returns empty guest payload when unauthenticated)
curl http://localhost:3000/api/dashboard
```

---

### Sarvam AI Integration

All calls execute in server routes under `src/app/api/sarvam/*`. Missing API keys return HTTP `503` (never mock answers).

| Product / Model | Endpoint | Role | Files |
| :--- | :--- | :--- | :--- |
| Document AI (`Sarvam Vision`) | `POST /doc-ai/v1/job/parse`, `GET /status`, `GET /results` | Async OCR preserving `page_num` and `reading_order` | `src/app/api/sarvam/upload/route.ts`, `src/lib/sarvam.ts` |
| `sarvam-105b` | `POST /v2/chat/completions` | Grounded Q&A, 3 daily quizzes, Story Radio script | `ask/`, `lessons/`, `audio-overview/`, `reminder/` |
| `sarvam-105b-conversations` | `POST /v2/chat/completions` | Multi-turn **Chat Friend** with history | `src/app/api/sarvam/chat/route.ts` |
| `saaras:v4` | `POST /speech-to-text` | Voice input transcription (`multipart/form-data`) | `src/app/api/sarvam/stt/route.ts` |
| `bulbul:v3` | `POST /text-to-speech` | Base64 WAV synthesis across 5 languages | `tts/`, `audio-overview/`, `reminder/` |
| `sarvam-prism` | `POST /v2/systemone` | Calibrated quiz grading (`noul` + `score`) | `src/app/api/sarvam/grade/route.ts` |
| `mayura:v1` | `POST /translate` | On-demand `en-IN` ↔ `ta-IN` answer translation | `src/app/api/sarvam/translate/route.ts` |

---

### Validation Limits

Defined once in `src/lib/validation.ts` and shared by client and server:

| Feature / Model | Limits |
| :--- | :--- |
| Document AI | `PDF`, `JPG`, `JPEG`, `PNG`, `TIFF` · max **3 MB/file** · max **20 pages/batch** · title max 120 chars |
| Saaras v4 (STT) | max **30s** recording · **800 B – 4 MB** · strips codec suffix (`;codecs=opus`) |
| Bulbul v3 (TTS) | max **2,500 chars** · `en-IN`, `ta-IN`, `kn-IN`, `te-IN`, `hi-IN` |
| Mayura v1 | max **1,000 chars** · `en-IN` ↔ `ta-IN` |
| Ask / Chat | max **1,000 chars** per prompt |
| Prism (Grade) | max **500 chars** per answer |

---

### Database Schema (MySQL / TiDB Cloud)

Tables are auto-created and safely migrated on first request in `src/lib/mysql.ts` (`utf8mb4`):

- `books` (`user_id` scoped) · `book_chunks`
- `qa_history` · `buddy_chats` · `daily_lessons`
- `user_progress` · `progress` (legacy) · `reminder_cache` (`VARCHAR(32)` key: `YYYY-MM-DD:<lang>`) · `users`

Anonymous guest requests never read from or write to the database; signed-in accounts are strictly isolated by `session.user.id`.

---

### PWA (Progressive Web App)

SHUTTERLOG is an installable **Progressive Web App (PWA)** — works like a native app on Android, iOS, and desktop browsers.

- **Web App Manifest**: `src/app/manifest.ts` → `/manifest.webmanifest`
- **Service Worker**: `public/sw.js` (`shutterlog-shell-v2`, caches `/`, `/book/new`, and icons; bypasses `/api/*` so AI responses stay fresh)
- **Icons**: `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/apple-touch-icon.png`
- **Install**:
  - **Chrome / Edge / Android**: Open the app in your browser → tap the **Install app** icon (or menu → **Install SHUTTERLOG**)
  - **iOS Safari**: Tap **Share** → **Add to Home Screen**

---

### Deployment (Vercel + TiDB Cloud)

1. Create a **TiDB Cloud Starter** database and run `CREATE DATABASE IF NOT EXISTS shutterlog CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`.
2. Import this repo in Vercel and add `SARVAM_API_KEY` + `DATABASE_URL` (plus optional `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).
3. Push to `main` — Vercel auto-builds and runs safe migrations on first API hit.

> NextAuth OAuth on Vercel uses explicit deterministic `useSecureCookies` (`__Secure-`) and `10s` token timeout in `src/lib/auth.ts`.

---

### Commands

```bash
npm run dev    # Local development server
npm run lint   # TypeScript type-check (tsc --noEmit)
npm run build  # Production build
npm start      # Start built server
```

---

<a id="tamil"></a>

## தமிழ்

### அறிமுகம்

**SHUTTERLOG** என்பது பதிவேற்றிய புத்தகப் பக்கங்களை (PDF அல்லது புகைப்படம்) 7 **Sarvam AI** மாடல்களைப் பயன்படுத்தி 3-panel பணியகமாக (Sources + Ask & Chat + Studio) மாற்றும் வெப் ஆப் ஆகும்.

- **5 மொழிகளில் முழு ஆப் + AI + குரல்**: தமிழ் (`ta-IN`), ஆங்கிலம் (`en-IN`), கன்னடம் (`kn-IN`), தெலுங்கு (`te-IN`), இந்தி (`hi-IN`) — மேலே உள்ள Navbar dropdown மூலம் எப்போதும் மாற்றலாம்.
- **Guest Privacy (`sessionStorage`)**: Login செய்யாமல் பயன்படுத்துபவர்களின் புத்தகங்கள், உரையாடல், XP அனைத்தும் அந்த browser tab-இல் மட்டுமே இருக்கும்; tab மூடியவுடன் தானாக அழிந்துவிடும். மற்றவர்களுக்குத் தெரியாது.
- **விருப்ப Google உள்நுழைவு**: Google-இல் உள்நுழைந்தால் புத்தகங்கள், உரையாடல், XP, தொடர்ச்சி அனைத்தும் MySQL / TiDB DB-இல் உங்கள் கணக்கில் தனியாகச் சேமிக்கப்படும்.
- **மொபைல் + PWA**: `360 × 800` மொபைல் திரையிலும் நன்றாக வேலை செய்யும்; Android / iOS / கணினியில் ஆப் போல நிறுவலாம் (`manifest.ts` + `public/sw.js`).

---

### நிறுவும் முறை (Installation)

```bash
git clone https://github.com/GopalYVkho/SHUTTERLOG.git
cd SHUTTERLOG
npm install
cp .env.example .env.local
npm run dev
```

Browser-இல் `http://localhost:3000` திறக்கவும்.

---

### முக்கிய அம்சங்கள்

1. **நேரடி 3-Panel புத்தகம் சேர்த்தல் (`/book/new`)** — **Add a Book** அழுத்தினால் நேரடியாக 3-panel workspace திறக்கும் (பழைய `/upload` தானாக `/book/new`-க்கு redirect ஆகும்). `PDF`, `JPG`, `PNG`, `TIFF` (ஒரு கோப்பு அதிகபட்சம் **3 MB**, ஒரு முறை **20 பக்கங்கள்** வரை) சேர்த்து Sarvam Vision மூலம் படிக்கலாம்.
2. **`Sources` & பக்க Highlight** — எந்தப் பக்கங்களை மட்டும் தேர்வு செய்கிறீர்களோ அவற்றிலிருந்து AI பதிலளிக்கும். எந்தப் பக்கத்தையும் click செய்தால் spiral notebook modal-இல் சரியான வரி highlight ஆகித் தெரியும்.
3. **`Ask Me!` vs `Chat Friend`** — மையப் பலகையில் ஒரே toggle மூலம் மாற்றலாம்:
   - **Ask Me!** (`sarvam-105b`): பக்க எண் ஆதாரத்துடன் துல்லியமான பதில்; புத்தகத்தில் இல்லாததை யூகிக்காது. Mayura மொழிபெயர்ப்பு + Bulbul குரல்.
   - **Chat Friend** (`sarvam-105b-conversations`): பழைய 12 செய்திகளை நினைவில் வைத்துப் பேசும் வாசிப்பு நண்பன் + Bulbul **Listen** குரல்.
   - இரண்டிலும் Saaras v4 மைக் (30 வினாடிகள்) வசதி உண்டு.
4. **ஜாலி வினா (`Studio → Fun Quiz`)** — தினமும் 3 சிறு பாடங்கள் 3D flip ஃபிளாஷ்கார்டுகளாக உருவாகும். **Sarvam Prism** மதிப்பிட்டு `+25 XP` மற்றும் தொடர்ச்சி (streak) வழங்கும்.
5. **கதை ரேடியோ (`Studio → Story Radio`)** — தனியாக **5 மொழி தேர்வு** (`English`, `தமிழ்`, `ಕನ್ನಡ`, `తెలుగు`, `हिन्दी`) உள்ளது. இரண்டு குரல்களில் (`rohan` & `ritu`) புத்தகச் சுருக்கம் ஆடியோ நிகழ்ச்சியாக உருவாகும்.

---

### Sarvam AI மாடல்கள்

| மாடல் | வேலை | கோப்பு |
| :--- | :--- | :--- |
| Document AI (`Sarvam Vision`) | PDF / படங்களில் இருந்து எழுத்து மற்றும் பக்க எண் பிரித்தெடுத்தல் | `src/app/api/sarvam/upload/route.ts` |
| `sarvam-105b` | ஆதாரப் பதில், 3 தினசரி வினா, Story Radio ஸ்கிரிப்ட் | `ask/`, `lessons/`, `audio-overview/`, `reminder/` |
| `sarvam-105b-conversations` | தொடர்ச்சியான உரையாடல் (**Chat Friend**) | `src/app/api/sarvam/chat/route.ts` |
| `saaras:v4` | குரலை எழுத்தாக மாற்றுதல் (Speech-to-Text) | `src/app/api/sarvam/stt/route.ts` |
| `bulbul:v3` | 5 மொழிகளில் குரல் வாசிப்பு (Text-to-Speech) | `tts/`, `audio-overview/`, `reminder/` |
| `sarvam-prism` | வினாடி வினா பதில் மதிப்பீடு (`noul` + `score`) | `src/app/api/sarvam/grade/route.ts` |
| `mayura:v1` | தேவைப்படும்போது `en-IN` ↔ `ta-IN` மொழிபெயர்ப்பு | `src/app/api/sarvam/translate/route.ts` |

---

### திரைக்காட்சிகள் (Screenshots)

1. **மொழியைத் தேர்ந்தெடு** — [01-language-picker.jpg](docs/screenshots/01-language-picker.jpg) (`English`, `தமிழ்`, `ಕನ್ನಡ`, `తెలుగు`, `हिन्दी`)
2. **வழிகாட்டி சுற்றுலா (Guided Tour)** — [02-guided-tour.jpg](docs/screenshots/02-guided-tour.jpg) (`?` பொத்தான் மூலம் எப்போதும் பார்க்கலாம்)
3. **முகப்பு (Dashboard)** — [03-dashboard.png](docs/screenshots/03-dashboard.png) (Guest `sessionStorage` அல்லது Google Login)
4. **புத்தகம் சேர்க்கும் பணியகம் (`/book/new`)** — [04-add-book.png](docs/screenshots/04-add-book.png) (நேரடி 3-panel workspace)
5. **புத்தகப் பணியகம் (3-Panel)** — [05-book-workspace.png](docs/screenshots/05-book-workspace.png) (`Sources` + `Ask Me!` / `Chat Friend` + `Studio`: `Story Radio` & `Fun Quiz`)

---

### Vercel + TiDB Cloud Deploy

1. **TiDB Cloud Starter** database உருவாக்கி `shutterlog` DB-ஐ உருவாக்கவும்.
2. Vercel-இல் இந்த repository-ஐ import செய்து **`SARVAM_API_KEY`**, **`DATABASE_URL`** (மற்றும் விருப்பமாக `NEXTAUTH_*`, `GOOGLE_*`) environment variables சேர்க்கவும்.
3. `main` branch-க்கு push செய்தால் Vercel தானாகவே deploy செய்து table-களை உருவாக்கிக்கொள்ளும்.

---

### பயனுள்ள Commands

```bash
npm run dev    # உள்ளூர் சர்வர் தொடங்க
npm run lint   # TypeScript சரிபார்ப்பு
npm run build  # Production build
npm start      # Build செய்யப்பட்ட ஆப்பை இயக்க
```
