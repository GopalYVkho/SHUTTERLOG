import { NextResponse } from "next/server";
import { getProgress, getReminderCache, listBooks, saveReminderCache } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import { getTodayIST } from "@/lib/date";
import { getLanguageMeta, normalizeVoiceLang } from "@/lib/languages";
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
      voiceLang?: string;
    };

    const voiceLang = normalizeVoiceLang(body.voiceLang);
    const meta = getLanguageMeta(voiceLang);
    const today = getTodayIST();
    const cacheKey = `${today}:${voiceLang}`;

    const cached = !body.force ? await getReminderCache(cacheKey) : null;
    let message = cached?.messageEn || "";

    if (!message) {
      let progress = { streak: 0, xp: 0, pagesReadToday: 0, dailyGoalPages: 5 };
      let bookTitles = "your story book";

      try {
        const userId = await getCurrentUserId();
        if (userId !== "guest") {
          const [p, books] = await Promise.all([getProgress(userId), listBooks(userId)]);
          progress = p;
          if (books.length > 0) {
            bookTitles = books.slice(0, 3).map((b) => b.title).join(", ");
          }
        }
      } catch {
        // Do not block reminder playback if DB migration/query is temporarily unavailable
      }

      const raw = await callSarvamChat({
        temperature: 0.7,
        maxTokens: 1200,
        messages: [
          {
            role: "system",
            content:
              "You write warm, joyful 1-sentence daily reading cheers suitable for a 7-year-old reader. Output valid JSON only.",
          },
          {
            role: "user",
            content: `Reader stats: streak=${progress.streak} days, XP=${progress.xp}, pagesReadToday=${progress.pagesReadToday}/${progress.dailyGoalPages}, books=${bookTitles}.
Write ONE short, cheerful reading message (max 16 words) in ${meta.promptName} (${meta.label}, native script).
Output JSON only:
{ "message": "..." }`,
          },
        ],
      });

      const parsed = extractJsonFromText<{ message?: string }>(raw);
      message = String(parsed.message || meta.fallbackReminder).trim() || meta.fallbackReminder;

      try {
        await saveReminderCache(cacheKey, message, message);
      } catch {
        // non-fatal cache write
      }
    }

    let audioBase64: string | undefined;
    if (body.withVoice) {
      const audio = await synthesizeWithBulbul({
        text: message,
        languageCode: voiceLang,
        speaker: "ritu",
        pace: 1.0,
      });
      audioBase64 = audio.audioBase64;
    }

    return NextResponse.json({
      message,
      messageEn: message,
      messageTa: message,
      voiceLang,
      audioBase64,
      mimeType: audioBase64 ? "audio/wav" : undefined,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}
