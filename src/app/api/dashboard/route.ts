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
  try {
    const today = getTodayIST();
    const userId = await getCurrentUserId();

    // Anonymous guests keep their books & progress strictly in browser sessionStorage
    // so one visitor's uploads are NEVER visible to another visitor.
    if (userId === "guest") {
      return NextResponse.json({
        apiConfigured: Boolean(getSarvamApiKey()),
        storageMode: getStorageMode(),
        isGuest: true,
        today,
        progress: EMPTY_PROGRESS,
        books: [],
        todayLessons: [],
        recentQA: [],
        reminder: null,
      });
    }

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
      isGuest: false,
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
