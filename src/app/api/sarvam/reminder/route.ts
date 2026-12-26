import { NextResponse } from "next/server";
import { readDB, writeDB } from "@/lib/db";
import { getTodayIST } from "@/lib/date";
import {
  callSarvamChat,
  extractJsonFromText,
  handleRouteError,
  synthesizeWithBulbul,
} from "@/lib/sarvam";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      withVoice?: boolean;
      force?: boolean;
      voiceLang?: "en-IN" | "ta-IN";
    };
    const voiceLang: "en-IN" | "ta-IN" = body.voiceLang === "ta-IN" ? "ta-IN" : "en-IN";
    const db = readDB();
    const today = getTodayIST();

    let messageTa = db.reminderCache?.date === today && !body.force ? db.reminderCache.messageTa : "";
    let messageEn = db.reminderCache?.date === today && !body.force ? db.reminderCache.messageEn : "";

    if (!messageEn) {
      const bookTitles = db.books.slice(0, 3).map((b) => b.title).join(", ") || "your book";
      const raw = await callSarvamChat({
        temperature: 0.7,
        maxTokens: 1500,
        messages: [
          {
            role: "system",
            content:
              "You write warm, motivating 1-sentence daily reading reminders in English and Tamil. Output valid JSON only.",
          },
          {
            role: "user",
            content: `Reader stats: streak=${db.progress.streak} days, XP=${db.progress.xp}, pagesReadToday=${db.progress.pagesReadToday}/${db.progress.dailyGoalPages}, books=${bookTitles}.
Write ONE friendly, short, encouraging daily reading reminder (max 20 words each).
Output JSON only:
{ "messageEn": "...", "messageTa": "..." }`,
          },
        ],
      });

      const parsed = extractJsonFromText<{ messageTa?: string; messageEn?: string }>(raw);
      messageEn = String(
        parsed.messageEn || "Let's read for 5 minutes today and keep your streak alive!"
      );
      messageTa = String(
        parsed.messageTa || "இன்று 5 நிமிடம் படிப்போம்! உங்கள் தொடர்ச்சியைத் தொடருங்கள்."
      );

      db.reminderCache = { date: today, messageTa, messageEn };
      writeDB(db);
    }

    let audioBase64: string | undefined;
    if (body.withVoice) {
      // Match the spoken audio directly to the displayed language
      const textToSpeak = voiceLang === "ta-IN" ? messageTa : messageEn;
      const audio = await synthesizeWithBulbul({
        text: textToSpeak,
        languageCode: voiceLang,
        speaker: "ritu",
        pace: 1.0,
      });
      audioBase64 = audio.audioBase64;
    }

    return NextResponse.json({
      messageEn,
      messageTa,
      voiceLang,
      audioBase64,
      mimeType: audioBase64 ? "audio/wav" : undefined,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}
