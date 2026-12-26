"use client";

import type { Book, ChatTurnEntry, DailyLesson, ProgressState, QAEntry } from "./types";

const BOOKS_KEY = "shutterlog-books-v1";
const QA_KEY = "shutterlog-qa-v1";
const CHAT_KEY = "shutterlog-chat-v1";
const LESSONS_KEY = "shutterlog-lessons-v1";
const PROGRESS_KEY = "shutterlog-progress-v1";

function safeParse<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

// --- Books ---
export function getClientBooks(): Book[] {
  return safeParse<Book[]>(BOOKS_KEY, []);
}

export function getClientBook(id: string): Book | undefined {
  return getClientBooks().find((b) => b.id === id);
}

export function saveClientBook(book: Book): void {
  const list = getClientBooks().filter((b) => b.id !== book.id);
  list.unshift(book);
  safeSave(BOOKS_KEY, list);
}

export function deleteClientBook(id: string): void {
  safeSave(
    BOOKS_KEY,
    getClientBooks().filter((b) => b.id !== id)
  );
  safeSave(
    QA_KEY,
    safeParse<QAEntry[]>(QA_KEY, []).filter((q) => q.bookId !== id)
  );
  safeSave(
    CHAT_KEY,
    safeParse<ChatTurnEntry[]>(CHAT_KEY, []).filter((m) => m.bookId !== id)
  );
  safeSave(
    LESSONS_KEY,
    safeParse<DailyLesson[]>(LESSONS_KEY, []).filter((l) => l.bookId !== id)
  );
}

// --- Q&A ---
export function getClientQA(bookId: string): QAEntry[] {
  return safeParse<QAEntry[]>(QA_KEY, []).filter((q) => q.bookId === bookId);
}

export function saveClientQA(bookId: string, entries: QAEntry[]): void {
  const others = safeParse<QAEntry[]>(QA_KEY, []).filter((q) => q.bookId !== bookId);
  safeSave(QA_KEY, [...entries.slice(0, 30), ...others].slice(0, 80));
}

// --- Buddy Chat ---
export function getClientChat(bookId: string): ChatTurnEntry[] {
  return safeParse<ChatTurnEntry[]>(CHAT_KEY, []).filter((m) => m.bookId === bookId);
}

export function saveClientChat(bookId: string, messages: ChatTurnEntry[]): void {
  const others = safeParse<ChatTurnEntry[]>(CHAT_KEY, []).filter((m) => m.bookId !== bookId);
  safeSave(CHAT_KEY, [...others, ...messages.slice(-60)]);
}

// --- Daily Lessons ---
export function getClientLessons(bookId: string): DailyLesson[] {
  return safeParse<DailyLesson[]>(LESSONS_KEY, []).filter((l) => l.bookId === bookId);
}

export function saveClientLessons(bookId: string, lessons: DailyLesson[]): void {
  const others = safeParse<DailyLesson[]>(LESSONS_KEY, []).filter((l) => l.bookId !== bookId);
  safeSave(LESSONS_KEY, [...others, ...lessons]);
}

// --- Progress ---
export function getClientProgress(): ProgressState | null {
  return safeParse<ProgressState | null>(PROGRESS_KEY, null);
}

export function saveClientProgress(progress: ProgressState): void {
  safeSave(PROGRESS_KEY, progress);
}

