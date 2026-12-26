import { NextResponse } from "next/server";
import { readDB } from "@/lib/db";
import { getTodayIST } from "@/lib/date";
import { getSarvamApiKey } from "@/lib/sarvam";

export async function GET() {
  const db = readDB();
  const today = getTodayIST();
  const todayLessons = db.lessons
    .filter((l) => l.date === today)
    .sort((a, b) => a.index - b.index);

  const books = db.books.map((b) => ({
    id: b.id,
    title: b.title,
    pageCount: b.pageCount,
    language: b.language,
    createdAt: b.createdAt,
  }));

  return NextResponse.json({
    apiConfigured: Boolean(getSarvamApiKey()),
    storageMode: process.env.VERCEL ? "vercel-tmp" : "local-json",
    today,
    progress: db.progress,
    books,
    todayLessons,
    recentQA: db.qaHistory.slice(0, 4),
    reminder: db.reminderCache?.date === today ? db.reminderCache : null,
  });
}

