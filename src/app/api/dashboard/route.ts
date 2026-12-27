import { NextResponse } from "next/server";
import {
  getProgress,
  getRecentQA,
  getReminderCache,
  getStorageMode,
  getTodayLessons,
  listBooks,
} from "@/lib/storage";
import { getTodayIST } from "@/lib/date";
import { getCurrentUserId } from "@/lib/auth";
import { getSarvamApiKey } from "@/lib/sarvam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const today = getTodayIST();
    const userId = await getCurrentUserId();
    const [progress, books, todayLessons, recentQA, reminder] = await Promise.all([
      getProgress(userId),
      listBooks(userId),
      getTodayLessons(),
      getRecentQA(4),
      getReminderCache(today),
    ]);

    return NextResponse.json({
      apiConfigured: Boolean(getSarvamApiKey()),
      storageMode: getStorageMode(),
      today,
      progress,
      books: books.map((b) => ({
        id: b.id,
        title: b.title,
        pageCount: b.pageCount,
        language: b.language,
        createdAt: b.createdAt,
      })),
      todayLessons,
      recentQA,
      reminder,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database error";
    console.error("[/api/dashboard] error:", err);
    return NextResponse.json(
      { error: msg },
      { status: 500 }
    );
  }
}
