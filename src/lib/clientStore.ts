"use client";

import type { Book, ChatTurnEntry, DailyLesson, ProgressState, QAEntry } from "./types";

let activeScope = "guest";

export function setClientScope(userId?: string | null): void {
  activeScope = userId && userId.trim() ? userId.trim() : "guest";
}

function isGuestScope(): boolean {
  return activeScope === "guest";
}

function getStore(): Storage | null {
  if (typeof window === "undefined") return null;
  // Anonymous guests stay strictly inside this browser tab (cleared automatically on tab close)
  return isGuestScope() ? window.sessionStorage : window.localStorage;
}

function scopedKey(base: string): string {
  return `${base}::${activeScope}`;
}

const BOOKS_BASE = "shutterlog-books-v1";
const QA_BASE = "shutterlog-qa-v1";
const CHAT_BASE = "shutterlog-chat-v1";
const LESSONS_BASE = "shutterlog-lessons-v1";
const PROGRESS_BASE = "shutterlog-progress-v1";

function safeParse<T>(key: string, fallback: T): T {
  const store = getStore();
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave(key: string, value: unknown): void {
  const store = getStore();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

/**
 * Remove any legacy un-scoped keys AND old persistent ::guest localStorage keys
 * so previously saved anonymous uploads never stick around across tabs/sessions.
 */
export function purgeLegacyUnscopedKeys(): void {
  if (typeof window === "undefined") return;
  try {
    for (const k of [BOOKS_BASE, QA_BASE, CHAT_BASE, LESSONS_BASE, PROGRESS_BASE]) {
      window.localStorage.removeItem(k);
      window.localStorage.removeItem(`${k}::guest`);
    }
  } catch {
    // ignore
  }
}

// --- Books ---
export function getClientBooks(): Book[] {
  return safeParse<Book[]>(scopedKey(BOOKS_BASE), []);
}

export function getClientBook(id: string): Book | undefined {
  return getClientBooks().find((b) => b.id === id);
}

export function saveClientBook(book: Book): void {
  const key = scopedKey(BOOKS_BASE);
  const list = getClientBooks().filter((b) => b.id !== book.id);
  list.unshift(book);
  safeSave(key, list);
}

export function deleteClientBook(id: string): void {
  safeSave(
    scopedKey(BOOKS_BASE),
    getClientBooks().filter((b) => b.id !== id)
  );
  safeSave(
    scopedKey(QA_BASE),
    safeParse<QAEntry[]>(scopedKey(QA_BASE), []).filter((q) => q.bookId !== id)
  );
  safeSave(
    scopedKey(CHAT_BASE),
    safeParse<ChatTurnEntry[]>(scopedKey(CHAT_BASE), []).filter((m) => m.bookId !== id)
  );
  safeSave(
    scopedKey(LESSONS_BASE),
    safeParse<DailyLesson[]>(scopedKey(LESSONS_BASE), []).filter((l) => l.bookId !== id)
  );
}

// --- Q&A ---
export function getClientQA(bookId: string): QAEntry[] {
  return safeParse<QAEntry[]>(scopedKey(QA_BASE), []).filter((q) => q.bookId === bookId);
}

export function saveClientQA(bookId: string, entries: QAEntry[]): void {
  const key = scopedKey(QA_BASE);
  const others = safeParse<QAEntry[]>(key, []).filter((q) => q.bookId !== bookId);
  safeSave(key, [...entries.slice(0, 30), ...others].slice(0, 80));
}

// --- Buddy Chat ---
export function getClientChat(bookId: string): ChatTurnEntry[] {
  return safeParse<ChatTurnEntry[]>(scopedKey(CHAT_BASE), []).filter((m) => m.bookId === bookId);
}

export function saveClientChat(bookId: string, messages: ChatTurnEntry[]): void {
  const key = scopedKey(CHAT_BASE);
  const others = safeParse<ChatTurnEntry[]>(key, []).filter((m) => m.bookId !== bookId);
  safeSave(key, [...others, ...messages.slice(-60)]);
}

// --- Daily Lessons ---
export function getClientLessons(bookId: string): DailyLesson[] {
  return safeParse<DailyLesson[]>(scopedKey(LESSONS_BASE), []).filter((l) => l.bookId === bookId);
}

export function saveClientLessons(bookId: string, lessons: DailyLesson[]): void {
  const key = scopedKey(LESSONS_BASE);
  const others = safeParse<DailyLesson[]>(key, []).filter((l) => l.bookId !== bookId);
  safeSave(key, [...others, ...lessons]);
}

// --- Progress ---
export function getClientProgress(): ProgressState | null {
  return safeParse<ProgressState | null>(scopedKey(PROGRESS_BASE), null);
}

export function saveClientProgress(progress: ProgressState): void {
  safeSave(scopedKey(PROGRESS_BASE), progress);
}
