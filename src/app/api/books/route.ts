import crypto from "crypto";
import { NextResponse } from "next/server";
import { addBook, getProgress, listBooks, recordActivity } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import type { Book, BookChunk } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMPTY_PROGRESS = {
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  pagesReadToday: 0,
  dailyGoalPages: 5,
  completedLessonsTotal: 0,
  audioPlayedCount: 0,
};

export async function GET() {
  const userId = await getCurrentUserId();
  if (userId === "guest") {
    return NextResponse.json({ books: [], progress: EMPTY_PROGRESS, isGuest: true });
  }
  const [books, progress] = await Promise.all([listBooks(userId), getProgress(userId)]);
  return NextResponse.json({ books, progress, isGuest: false });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      title?: string;
      filename?: string;
      mimeType?: string;
      language?: "ta-IN" | "en-IN";
      chunks?: BookChunk[];
      jobId?: string;
    };

    const chunks = Array.isArray(body.chunks) ? body.chunks : [];
    if (chunks.length === 0) {
      return NextResponse.json({ error: "No extracted pages provided." }, { status: 400 });
    }

    const renumbered: BookChunk[] = chunks.map((c, idx) => ({
      id: c.id || crypto.randomUUID(),
      pageNumber: idx + 1,
      text: String(c.text || "").trim(),
      lines: Array.isArray(c.lines) ? c.lines : [],
    }));

    const book: Book = {
      id: crypto.randomUUID(),
      title: String(body.title || "My Book").trim() || "My Book",
      filename: String(body.filename || "multiple-pages"),
      mimeType: String(body.mimeType || "image/png"),
      language: body.language === "en-IN" ? "en-IN" : "ta-IN",
      pageCount: renumbered.length,
      chunks: renumbered,
      createdAt: new Date().toISOString(),
      jobId: body.jobId,
    };

    const userId = await getCurrentUserId();
    // Never write anonymous guest books into the shared database — client stores them in sessionStorage
    if (userId === "guest") {
      return NextResponse.json({ book, persisted: false }, { status: 201 });
    }

    await addBook(book, userId);
    await recordActivity({ xpDelta: Math.min(30, 10 + (renumbered.length - 1) * 5) }, userId);

    return NextResponse.json({ book, persisted: true }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save book.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
