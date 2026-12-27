import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { Book, ChatTurnEntry, DailyLesson, PadiDB, ProgressState, QAEntry } from "./types";
import { diffDaysYYYYMMDD, getTodayIST } from "./date";

function getDataDir(): string {
  // Vercel serverless filesystem is read-only outside /tmp.
  if (process.env.VERCEL) {
    return path.join("/tmp", "padi-data");
  }
  return path.join(process.cwd(), "data");
}

function getDbPath(): string {
  return path.join(getDataDir(), "padi-db.json");
}

function defaultProgress(): ProgressState {
  return {
    xp: 0,
    streak: 0,
    lastActiveDate: null,
    pagesReadToday: 0,
    dailyGoalPages: 5,
    completedLessonsTotal: 0,
    audioPlayedCount: 0,
  };
}

function defaultDB(): PadiDB {
  return {
    books: [],
    qaHistory: [],
    buddyChats: [],
    lessons: [],
    progress: defaultProgress(),
  };
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function normalizeStreak(progress: ProgressState): ProgressState {
  if (!progress.lastActiveDate) return progress;
  const today = getTodayIST();
  const gap = diffDaysYYYYMMDD(progress.lastActiveDate, today);
  if (gap > 1) {
    return {
      ...progress,
      streak: 0,
      pagesReadToday: 0,
    };
  }
  if (gap === 1) {
    return {
      ...progress,
      pagesReadToday: 0,
    };
  }
  return progress;
}

export function readDB(): PadiDB {
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    return defaultDB();
  }
  try {
    const raw = fs.readFileSync(dbPath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<PadiDB>;
    const db: PadiDB = {
      books: Array.isArray(parsed.books) ? parsed.books : [],
      qaHistory: Array.isArray(parsed.qaHistory) ? parsed.qaHistory : [],
      buddyChats: Array.isArray(parsed.buddyChats) ? parsed.buddyChats : [],
      lessons: Array.isArray(parsed.lessons) ? parsed.lessons : [],
      progress: normalizeStreak({
        ...defaultProgress(),
        ...(parsed.progress ?? {}),
      }),
      reminderCache: parsed.reminderCache,
    };
    return db;
  } catch {
    return defaultDB();
  }
}

export function writeDB(db: PadiDB): void {
  const dir = getDataDir();
  ensureDir(dir);
  const dbPath = getDbPath();
  const tmpPath = path.join(dir, `padi-db.${crypto.randomUUID()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf-8");
  fs.renameSync(tmpPath, dbPath);
}

export function recordActivity(
  db: PadiDB,
  opts: { xpDelta?: number; pagesDelta?: number; completedLesson?: boolean; playedAudio?: boolean }
): ProgressState {
  const today = getTodayIST();
  const p = normalizeStreak(db.progress);

  if (!p.lastActiveDate) {
    p.streak = 1;
  } else {
    const gap = diffDaysYYYYMMDD(p.lastActiveDate, today);
    if (gap === 1) {
      p.streak += 1;
    } else if (gap > 1) {
      p.streak = 1;
    }
    // gap === 0 keeps current streak
  }

  p.lastActiveDate = today;
  if (opts.xpDelta) p.xp += opts.xpDelta;
  if (opts.pagesDelta) p.pagesReadToday += opts.pagesDelta;
  if (opts.completedLesson) p.completedLessonsTotal += 1;
  if (opts.playedAudio) p.audioPlayedCount += 1;

  db.progress = p;
  return p;
}

export function addBook(book: Book): Book {
  const db = readDB();
  db.books.unshift(book);
  writeDB(db);
  return book;
}

export function getBookById(id: string): Book | undefined {
  return readDB().books.find((b) => b.id === id);
}

export function upsertBookChunks(id: string, chunks: Book["chunks"], fallbackBook?: Book): Book | null {
  const db = readDB();
  const renumbered = chunks.map((c, idx) => ({ ...c, pageNumber: idx + 1 }));
  const existing = db.books.find((b) => b.id === id);
  if (existing) {
    existing.chunks = renumbered;
    existing.pageCount = renumbered.length;
    writeDB(db);
    return existing;
  }
  if (fallbackBook) {
    const saved: Book = { ...fallbackBook, id, chunks: renumbered, pageCount: renumbered.length };
    db.books.unshift(saved);
    writeDB(db);
    return saved;
  }
  return null;
}

export function deleteBook(id: string): boolean {
  const db = readDB();
  const before = db.books.length;
  db.books = db.books.filter((b) => b.id !== id);
  db.qaHistory = db.qaHistory.filter((q) => q.bookId !== id);
  db.buddyChats = db.buddyChats.filter((m) => m.bookId !== id);
  db.lessons = db.lessons.filter((l) => l.bookId !== id);
  if (db.books.length !== before) {
    writeDB(db);
    return true;
  }
  return false;
}

export function addQAEntry(entry: QAEntry): QAEntry {
  const db = readDB();
  db.qaHistory.unshift(entry);
  // Keep latest 50 Q&As per app
  if (db.qaHistory.length > 50) {
    db.qaHistory = db.qaHistory.slice(0, 50);
  }
  writeDB(db);
  return entry;
}

export function saveTodayLessons(bookId: string, lessons: DailyLesson[]): DailyLesson[] {
  const db = readDB();
  const today = getTodayIST();
  db.lessons = db.lessons.filter((l) => !(l.bookId === bookId && l.date === today));
  db.lessons.push(...lessons);
  writeDB(db);
  return lessons;
}

export function getTodayLessons(bookId?: string): DailyLesson[] {
  const db = readDB();
  const today = getTodayIST();
  return db.lessons
    .filter((l) => l.date === today && (!bookId || l.bookId === bookId))
    .sort((a, b) => a.index - b.index);
}

export function getBookChat(bookId: string): ChatTurnEntry[] {
  return readDB().buddyChats.filter((m) => m.bookId === bookId);
}

export function appendBookChatTurns(bookId: string, turns: ChatTurnEntry[]): ChatTurnEntry[] {
  const db = readDB();
  db.buddyChats.push(...turns);
  // Keep latest 60 messages per book to keep local JSON fast
  const forBook = db.buddyChats.filter((m) => m.bookId === bookId);
  if (forBook.length > 60) {
    const keepIds = new Set(forBook.slice(-60).map((m) => m.id));
    db.buddyChats = db.buddyChats.filter((m) => m.bookId !== bookId || keepIds.has(m.id));
  }
  writeDB(db);
  return db.buddyChats.filter((m) => m.bookId === bookId);
}

export function clearBookChat(bookId: string): void {
  const db = readDB();
  db.buddyChats = db.buddyChats.filter((m) => m.bookId !== bookId);
  writeDB(db);
}

