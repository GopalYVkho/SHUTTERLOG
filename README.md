<div align="center">

# SHUTTERLOG

**Snap a book page. Parse, ask, chat, quiz, and listen in 5 Indian languages.**

Built with **Next.js 15**, **TypeScript**, **Tailwind CSS v4**, **MySQL / TiDB Cloud**, and **Sarvam AI**.

[![Live Demo](https://img.shields.io/badge/Live_Demo-shutterlog.vercel.app-121212?style=for-the-badge)](https://shutterlog.vercel.app)
[![Demo Video](https://img.shields.io/badge/Demo_Video-Watch_Here-dc2626?style=for-the-badge)](https://youtu.be/YOUR_DEMO_VIDEO_ID)
![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)
![PWA](https://img.shields.io/badge/PWA-Installable-121212?style=for-the-badge)
![Sarvam AI](https://img.shields.io/badge/Powered_by-Sarvam_AI-121212?style=for-the-badge)

**[English](#english) · [தமிழ்](#tamil)**

</div>

---

## Live Link & Demo Video

| Resource | Link |
| :--- | :--- |
| **Live App** | https://shutterlog.vercel.app |
| **Demo Video** | https://youtu.be/YOUR_DEMO_VIDEO_ID *(replace with your YouTube / Loom link)* |
| **Repository** | https://github.com/GopalYVkho/SHUTTERLOG |

> **Note for Demo Thumbnail:** Put a screenshot at `docs/screenshots/03-dashboard.png` (already added!) or swap in your video thumbnail:
> `[![SHUTTERLOG Demo](docs/screenshots/03-dashboard.png)](https://youtu.be/YOUR_DEMO_VIDEO_ID)`

---

## Screenshots

### 1. Pick Your Language (5 Indian Languages)
Choose **English, தமிழ், ಕನ್ನಡ, తెలుగు, or हिन्दी** on first visit — the entire UI, Happy Note, AI replies, and voice reading switch together.

![Pick Your Language](docs/screenshots/01-language-picker.jpg)

### 2. Guided First-Time Tour
Need help getting started? A 5-step interactive spotlight tour walks through every control (replayable anytime via the `?` button in the navbar).

![Interactive Guided Tour](docs/screenshots/02-guided-tour.jpg)

### 3. Story Camp Dashboard (Guest or Google Sign-In)
Start immediately as a **guest** with zero login wall, or optionally **Sign in with Google** to keep your books, chats, XP stars, and streaks synced across devices.

![Story Camp Dashboard](docs/screenshots/03-dashboard.png)

### 4. Add a New Book (Multi-Page Sarvam Vision OCR)
Drop 1 to 20 book photos or PDFs (`<= 1 MB` each), sort page order with arrow buttons, select book language, and extract text page-by-page with **Sarvam Vision**.

![Add a New Book](docs/screenshots/04-add-book.png)

### 5. Book Workspace — Pages, Ask Me!, Chat Friend, Fun Quiz & Story Radio
Inspect extracted Tamil/English lines (`athichudi` example below), then jump straight into **Ask Me!** (grounded Q&A + voice + proof highlights), **Chat Friend** (`sarvam-105b-conversations`), **Fun Quiz** (3D flashcards + Sarvam Prism), and **Story Radio** (2-voice Bulbul v3 show).

![Book Workspace with Extracted Tamil Text](docs/screenshots/05-book-workspace.png)

---

<a id="english"></a>

## English

### Overview

SHUTTERLOG turns uploaded book pages (PDFs or screenshots) into an interactive reading workspace powered server-side by 7 Sarvam AI models.

- **Full 5-language UI + AI + Voice**: `English (en-IN)`, `Tamil (ta-IN)`, `Kannada (kn-IN)`, `Telugu (te-IN)`, `Hindi (hi-IN)`
- **Optional Google Sign-In**: Guests can use every feature with zero login; signed-in users get private, DB-scoped books, chats, XP, and streaks
- **PWA ready**: Installable via `/manifest.webmanifest` and `public/sw.js`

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
| `NEXTAUTH_URL` | No | — | App URL (`http://localhost:3000` or `https://shutterlog.vercel.app`) |
| `NEXTAUTH_SECRET` | No | — | Random secret for NextAuth JWT sessions |
| `GOOGLE_CLIENT_ID` | No | — | Google OAuth Client ID (enables optional Sign-In) |
| `GOOGLE_CLIENT_SECRET` | No | — | Google OAuth Client Secret |
| `SARVAM_CHAT_MODEL` | No | `sarvam-105b` | Override chat/Q&A model |
| `SARVAM_CONVERSATIONS_MODEL` | No | `sarvam-105b-conversations` | Override multi-turn chat model |
| `SARVAM_STT_MODEL` | No | `saaras:v4` | Override speech-to-text model |
| `SARVAM_TTS_MODEL` | No | `bulbul:v3` | Override text-to-speech model |
| `SARVAM_PRISM_MODEL` | No | `sarvam-prism` | Override quiz grading model |

If no DB variable is set, storage falls back to `data/padi-db.json` (local) or `/tmp` + browser `localStorage` (serverless).

---

### Example Usage

#### 1. Multi-page OCR (`/upload`)

Drop 1 to 20 files (`PDF`, `JPG`, `PNG`, `TIFF`, max **1 MB each**). Reorder pages with arrow controls, then extract sequentially via Sarvam Vision into a single book.

#### 2. Grounded Q&A (`/book/[id]` → **Ask Me!**)

Ask by text or hold-free mic button (Saaras v4, 30s max). Answers come strictly from uploaded pages with clickable page citations and highlighted matching lines. Out-of-source questions return an honest refusal.

#### 3. Multi-turn Chat (`/book/[id]` → **Chat Friend**)

Chat with memory of the last 12 turns via `sarvam-105b-conversations`. Tap **Listen** on any reply for Bulbul v3 voice playback.

#### 4. Daily Flashcard Quiz (`/book/[id]` → **Fun Quiz**)

Generate 3 micro-lessons in your active language as 3D flip flashcards. Answers are graded by Sarvam Prism (`noul` yes/no probability + `0–4` score) to award `+25 XP` and update IST daily streaks.

#### 5. Two-voice Story Radio (`/book/[id]` → **Story Radio**)

Generates a 4–6 turn dialogue script and synthesizes alternating WAV tracks (`rohan` and `ritu`) with Bulbul v3.

#### 6. Language Switching (Navbar / Happy Note)

Switch between **EN / TA / KN / TE / HI** from the navbar globe dropdown, first-visit modal, or Happy Note panel. Updates the entire UI, Happy Note text & voice, Ask Me!, Chat Friend, Fun Quiz, and Story Radio.

---

### API Smoke Checks

```bash
# Check Sarvam key and active storage backend (mysql / local-json / vercel-tmp)
curl https://shutterlog.vercel.app/api/sarvam/status

# Check optional Google OAuth status
curl https://shutterlog.vercel.app/api/auth/status

# Fetch dashboard data (scoped to guest when unauthenticated)
curl https://shutterlog.vercel.app/api/dashboard
```

---

### Sarvam AI Integration

All calls execute in server routes under `src/app/api/sarvam/*`. Missing API keys return HTTP `503` (never mock answers).

| Product / Model | Endpoint | Role | Files |
| :--- | :--- | :--- | :--- |
| Document AI (`Sarvam Vision`) | `POST /doc-ai/v1/job/parse`, `GET /status`, `GET /results` | Async OCR preserving `page_num` and `reading_order` | `src/app/api/sarvam/upload/route.ts`, `src/lib/sarvam.ts` |
| `sarvam-105b` | `POST /v2/chat/completions` | Grounded Q&A, 3 daily quizzes, podcast script, Happy Note | `ask/`, `lessons/`, `audio-overview/`, `reminder/` |
| `sarvam-105b-conversations` | `POST /v2/chat/completions` | Multi-turn book chat with history | `src/app/api/sarvam/chat/route.ts` |
| `saaras:v4` | `POST /speech-to-text` | Voice input transcription (`multipart/form-data`) | `src/app/api/sarvam/stt/route.ts` |
| `bulbul:v3` | `POST /text-to-speech` | Base64 WAV synthesis across 5 languages | `tts/`, `audio-overview/`, `reminder/` |
| `sarvam-prism` | `POST /v2/systemone` | Calibrated quiz grading (`noul` + `score`) | `src/app/api/sarvam/grade/route.ts` |
| `mayura:v1` | `POST /translate` | On-demand `en-IN` ↔ `ta-IN` answer translation | `src/app/api/sarvam/translate/route.ts` |

---

### Validation Limits

Defined once in `src/lib/validation.ts` and shared by client and server:

| Feature / Model | Limits |
| :--- | :--- |
| Document AI | `PDF`, `JPG`, `JPEG`, `PNG`, `TIFF` · max **1 MB/file** · max **20 pages/batch** · title max 120 chars |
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
- `user_progress` · `progress` (legacy guest) · `reminder_cache` (`VARCHAR(32)` key: `YYYY-MM-DD:<lang>`) · `users`

---

### PWA (Progressive Web App)

SHUTTERLOG is an installable **Progressive Web App (PWA)** — works like a native app on Android, iOS, and desktop browsers.

- **Web App Manifest**: `src/app/manifest.ts` → `/manifest.webmanifest`
- **Service Worker**: `public/sw.js` (registered via `src/components/PwaRegister.tsx`; caches the app shell and bypasses `/api/*` so AI responses stay fresh)
- **Icons**: `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/apple-touch-icon.png`
- **Install**:
  - **Chrome / Edge / Android**: Open `https://shutterlog.vercel.app` → tap the **Install app** icon (or menu → **Install SHUTTERLOG**)
  - **iOS Safari**: Tap **Share** → **Add to Home Screen**

---

### Deployment (Vercel + TiDB Cloud)

1. Create a **TiDB Cloud Starter** database and run `CREATE DATABASE IF NOT EXISTS shutterlog CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`.
2. Import this repo in Vercel and add `SARVAM_API_KEY` + `DATABASE_URL` (plus optional `NEXTAUTH_*` / `GOOGLE_*` variables).
3. Push to `main` — Vercel auto-builds and runs migrations on first API hit.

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

**SHUTTERLOG** என்பது பதிவேற்றிய புத்தகப் பக்கங்களை (PDF அல்லது புகைப்படம்) 7 **Sarvam AI** மாடல்களைப் பயன்படுத்தி கேள்வி-பதில், உரையாடல், ஃபிளாஷ்கார்ட் வினாடி வினா, மற்றும் ஆடியோ நிகழ்ச்சியாக மாற்றும் வெப் ஆப் ஆகும்.

- **5 மொழிகளில் முழு ஆப் + AI + குரல்**: தமிழ் (`ta-IN`), ஆங்கிலம் (`en-IN`), கன்னடம் (`kn-IN`), தெலுங்கு (`te-IN`), இந்தி (`hi-IN`)
- **விருப்ப Google உள்நுழைவு**: உள்நுழையாமலேயே (Guest) அனைத்து வசதிகளையும் பயன்படுத்தலாம்; Google-இல் உள்நுழைந்தால் புத்தகங்கள், உரையாடல், XP, தொடர்ச்சி அனைத்தும் உங்கள் கணக்கில் தனியாகச் சேமிக்கப்படும்.
- **PWA (Progressive Web App)**: மொபைல் (Android / iOS) மற்றும் கணினியில் ஆப் போல நிறுவலாம் (`manifest.ts` + `public/sw.js` — **Add to Home Screen / Install SHUTTERLOG**). API call-கள் cache ஆகாது, அதனால் AI பதில்கள் எப்போதும் fresh-ஆக வரும்.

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

1. **பல பக்கப் பதிவேற்றம் (`/upload`)** — `PDF`, `JPG`, `PNG`, `TIFF` (ஒரு கோப்பு அதிகபட்சம் **1 MB**, ஒரு முறை **20 பக்கங்கள்** வரை). பக்கங்களின் வரிசையை மாற்றி Sarvam Vision மூலம் படித்துச் சேமிக்கலாம்.
2. **ஆதாரத்துடன் கேள்வி-பதில் (`கேள்வி கேள்!`)** — எழுத்திலோ அல்லது குரலிலோ (Saaras v4, அதிகபட்சம் 30 வினாடிகள்) கேள்வி கேட்கலாம். பதிலுடன் பக்க எண்ணும் சரியான வரியும் highlight ஆகும்; புத்தகத்தில் இல்லாததை யூகிக்காமல் `புத்தகத்தில் இல்லை` என்று சொல்லும்.
3. **பேசு நண்பன் (`Chat Friend`)** — `sarvam-105b-conversations` மூலம் பழைய உரையாடலை (12 messages) நினைவில் வைத்துப் பேசும். `Listen` பொத்தான் மூலம் Bulbul v3 குரலில் கேட்கலாம்.
4. **ஜாலி வினா (`Fun Quiz`)** — தினமும் 3 சிறு பாடங்கள் 3D flip ஃபிளாஷ்கார்டுகளாக உருவாகும். உங்கள் பதிலை **Sarvam Prism** மதிப்பிட்டு `+25 XP` மற்றும் தொடர்ச்சி (streak) வழங்கும்.
5. **கதை ரேடியோ (`Story Radio`)** — இரண்டு தொகுப்பாளர்களின் குரலில் (`rohan` & `ritu`) புத்தகச் சுருக்கம் ஆடியோ நிகழ்ச்சியாக உருவாகும்.
6. **முழு மொழி மாற்றம்** — மேலே உள்ள Navbar dropdown அல்லது Happy Note-இல் மொழியை மாற்றினால் முழு ஆப்பும், வினாக்களும், குரலும் உடனே மாறும்.

---

### Sarvam AI மாடல்கள்

| மாடல் | வேலை | கோப்பு |
| :--- | :--- | :--- |
| Document AI (`Sarvam Vision`) | PDF / படங்களில் இருந்து எழுத்து மற்றும் பக்க எண் பிரித்தெடுத்தல் | `src/app/api/sarvam/upload/route.ts` |
| `sarvam-105b` | ஆதாரப் பதில், 3 தினசரி வினா, கதை ரேடியோ ஸ்கிரிப்ட், Happy Note | `ask/`, `lessons/`, `audio-overview/`, `reminder/` |
| `sarvam-105b-conversations` | தொடர்ச்சியான உரையாடல் (Chat Friend) | `src/app/api/sarvam/chat/route.ts` |
| `saaras:v4` | குரலை எழுத்தாக மாற்றுதல் (Speech-to-Text) | `src/app/api/sarvam/stt/route.ts` |
| `bulbul:v3` | 5 மொழிகளில் குரல் வாசிப்பு (Text-to-Speech) | `tts/`, `audio-overview/`, `reminder/` |
| `sarvam-prism` | வினாடி வினா பதில் மதிப்பீடு (`noul` + `score`) | `src/app/api/sarvam/grade/route.ts` |
| `mayura:v1` | தேவைப்படும்போது `en-IN` ↔ `ta-IN` மொழிபெயர்ப்பு | `src/app/api/sarvam/translate/route.ts` |

---

### திரைக்காட்சிகள் (Screenshots)

1. **மொழியைத் தேர்ந்தெடு** — [01-language-picker.jpg](docs/screenshots/01-language-picker.jpg) (`English`, `தமிழ்`, `ಕನ್ನಡ`, `తెలుగు`, `हिन्दी`)
2. **வழிகாட்டி சுற்றுலா (Guided Tour)** — [02-guided-tour.jpg](docs/screenshots/02-guided-tour.jpg) (சந்தேகம் இருந்தால் `?` பொத்தான் மூலம் எப்போதும் பார்க்கலாம்)
3. **முகப்பு (Dashboard)** — [03-dashboard.png](docs/screenshots/03-dashboard.png) (Google login விருப்பமானது — Guest-ஆகவும் நேரடியாகப் பயன்படுத்தலாம்)
4. **புத்தகம் சேர்க்கும் பக்கம்** — [04-add-book.png](docs/screenshots/04-add-book.png) (பல படங்களை வரிசைப்படுத்தி Sarvam Vision மூலம் படித்தல்)
5. **புத்தகப் பணியகம்** — [05-book-workspace.png](docs/screenshots/05-book-workspace.png) (`ஆத்திசூடி` பக்கப் பிரித்தெடுப்பு + `Ask Me!`, `Chat Friend`, `Fun Quiz`, `Story Radio`)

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
