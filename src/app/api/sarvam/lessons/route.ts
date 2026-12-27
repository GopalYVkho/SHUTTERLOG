import crypto from "crypto";
import { NextResponse } from "next/server";
import { getBookById, getTodayLessons, saveTodayLessons } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import { getTodayIST } from "@/lib/date";
import { getLanguageMeta, normalizeVoiceLang } from "@/lib/languages";
import { callSarvamChat, extractJsonFromText, handleRouteError } from "@/lib/sarvam";
import type { Book, DailyLesson } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface GeneratedLessonRaw {
  titleTa: string;
  titleEn: string;
  summaryTa: string;
  summaryEn: string;
  pageNumber: number;
  quizQuestionTa: string;
  quizQuestionEn: string;
  expectedAnswerKey: string;
  hintTa: string;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get("bookId") || undefined;
  const userId = await getCurrentUserId();
  if (userId === "guest") {
    return NextResponse.json({ lessons: [], date: getTodayIST() });
  }
  const lessons = await getTodayLessons(bookId);
  return NextResponse.json({ lessons, date: getTodayIST() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bookId?: string;
      force?: boolean;
      voiceLang?: string;
      bookSnapshot?: Book;
    };
    const bookId = String(body.bookId || "").trim();
    const force = Boolean(body.force);
    const voiceLang = normalizeVoiceLang(body.voiceLang);
    const meta = getLanguageMeta(voiceLang);

    if (!bookId) {
      return NextResponse.json({ error: "bookId thevai (bookId is required)." }, { status: 400 });
    }

    const userId = await getCurrentUserId();
    const isGuest = userId === "guest";
    const book =
      (!isGuest ? await getBookById(bookId, userId) : undefined) ??
      (body.bookSnapshot && Array.isArray(body.bookSnapshot.chunks)
        ? body.bookSnapshot
        : undefined);
    if (!book) {
      return NextResponse.json({ error: "Book not found." }, { status: 404 });
    }

    if (!force && !isGuest) {
      const existing = await getTodayLessons(bookId);
      if (existing.length > 0) {
        return NextResponse.json({ lessons: existing, cached: true });
      }
    }

    const sourceExcerpt = book.chunks
      .slice(0, 12)
      .map((c) => `--- PAGE ${c.pageNumber} ---\n${c.text.slice(0, 1500)}`)
      .join("\n\n")
      .slice(0, 14000);

    const prompt = `Create EXACTLY 3 short Duolingo-style micro-lessons based ONLY on the book pages below.
Each lesson must teach ONE clear idea from the book and include ONE short open-ended quiz question whose answer is explicitly stated in the text.
Write ${meta.promptName} (${meta.label}, native script) for ALL *Ta fields (even if the field name ends in Ta, write in ${meta.label}!) and simple English for *En fields.
Output ONLY valid JSON matching this exact shape (no markdown, no explanation):
{
  "lessons": [
    {
      "titleTa": "string (short title in ${meta.label})",
      "titleEn": "string (short title in English)",
      "summaryTa": "string (2 short, easy sentences in ${meta.label})",
      "summaryEn": "string (2 short, easy sentences in English)",
      "pageNumber": number,
      "quizQuestionTa": "string (clear question in ${meta.label})",
      "quizQuestionEn": "string (clear question in English)",
      "expectedAnswerKey": "string (concise factual answer key in English/${meta.label})",
      "hintTa": "string (1 short helpful hint in ${meta.label} without giving the full answer)"
    }
  ]
}`;

    const raw = await callSarvamChat({
      temperature: 0.3,
      maxTokens: 3800,
      messages: [
        { role: "system", content: "You generate strictly grounded micro-lessons in valid JSON only." },
        { role: "user", content: `${prompt}\n\nBOOK: ${book.title}\n\n${sourceExcerpt}` },
      ],
    });

    const parsed = extractJsonFromText<{ lessons?: GeneratedLessonRaw[] }>(raw);
    const items = Array.isArray(parsed.lessons) ? parsed.lessons.slice(0, 3) : [];
    if (items.length === 0) {
      return NextResponse.json(
        { error: "Lessons generate panna mudiyala. Thirumba try pannunga." },
        { status: 502 }
      );
    }

    const today = getTodayIST();
    const validPages = new Set(book.chunks.map((c) => c.pageNumber));
    const fallbackPage = book.chunks[0]?.pageNumber ?? 1;

    const lessons: DailyLesson[] = items.map((item, idx) => ({
      id: crypto.randomUUID(),
      bookId: book.id,
      date: today,
      index: idx + 1,
      titleTa: String(item.titleTa || `பாடம் ${idx + 1}`),
      titleEn: String(item.titleEn || `Lesson ${idx + 1}`),
      summaryTa: String(item.summaryTa || ""),
      summaryEn: String(item.summaryEn || ""),
      pageNumber: validPages.has(Number(item.pageNumber)) ? Number(item.pageNumber) : fallbackPage,
      quizQuestionTa: String(item.quizQuestionTa || ""),
      quizQuestionEn: String(item.quizQuestionEn || ""),
      expectedAnswerKey: String(item.expectedAnswerKey || ""),
      hintTa: String(item.hintTa || ""),
      completed: false,
    }));

    if (!isGuest) {
      await saveTodayLessons(book.id, lessons);
    }
    return NextResponse.json({ lessons, cached: false });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

