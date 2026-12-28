import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  appendBookChatTurns,
  clearBookChat,
  getBookById,
  getBookChat,
  recordActivity,
} from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import { selectRelevantChunks } from "@/lib/chunker";
import { callSarvamChat, handleRouteError } from "@/lib/sarvam";
import { getLanguageMeta, normalizeVoiceLang } from "@/lib/languages";
import { MODEL_LIMITS, validateTextLength } from "@/lib/validation";
import type { Book, ChatTurnEntry } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get("bookId") || "";
  if (!bookId) {
    return NextResponse.json({ error: "bookId thevai." }, { status: 400 });
  }
  const userId = await getCurrentUserId();
  if (userId === "guest") {
    return NextResponse.json({ messages: [] });
  }
  return NextResponse.json({ messages: await getBookChat(bookId) });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get("bookId") || "";
  if (!bookId) {
    return NextResponse.json({ error: "bookId thevai." }, { status: 400 });
  }
  const userId = await getCurrentUserId();
  if (userId === "guest") {
    return NextResponse.json({ cleared: true });
  }
  await clearBookChat(bookId);
  return NextResponse.json({ cleared: true });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bookId?: string;
      message?: string;
      responseLang?: string;
      bookSnapshot?: Book;
      historySnapshot?: ChatTurnEntry[];
    };

    const bookId = String(body.bookId || "").trim();
    const mCheck = validateTextLength(
      String(body.message || ""),
      "Message",
      MODEL_LIMITS.chat.maxMessageChars
    );
    const voiceLang = normalizeVoiceLang(body.responseLang);
    const langMeta = getLanguageMeta(voiceLang);

    if (!bookId) {
      return NextResponse.json({ error: "bookId is required." }, { status: 400 });
    }
    if (!mCheck.ok) {
      return NextResponse.json({ error: mCheck.error }, { status: 400 });
    }
    const message = mCheck.value;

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

    const serverExisting = !isGuest ? await getBookChat(bookId) : [];
    const existing =
      serverExisting.length > 0
        ? serverExisting
        : Array.isArray(body.historySnapshot)
          ? body.historySnapshot
          : [];
    const recentTurns = existing.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const relevantChunks = selectRelevantChunks(book.chunks, message, 14000);
    const bookContext = relevantChunks
      .map((c) => `--- PAGE ${c.pageNumber} ---\n${c.text}`)
      .join("\n\n");

    const systemPrompt = `You are SHUTTERLOG Buddy, a warm, encouraging co-reader & study partner discussing the book "${book.title}" with the user.
STYLE:
- Talk naturally like a smart reading friend over coffee — concise (2-5 short sentences), engaging, conversational.
- Reply in ${langMeta.promptName} (${langMeta.label}, native script).
- Mention the page number naturally in ${langMeta.label} (e.g., "Page 1" translated to ${langMeta.label}) when referring to specific facts from the book. Never mix Tamil words when replying in another language.
- Strictly stick to facts inside the uploaded pages below. If the user asks something NOT in the book, warmly say it's not in these pages and don't invent facts.
- Occasionally ask a playful short follow-up question to keep the reading discussion lively.

UPLOADED BOOK PAGES:
${bookContext}`;

    const reply = await callSarvamChat({
      model: process.env.SARVAM_CONVERSATIONS_MODEL || "sarvam-105b-conversations",
      temperature: 0.5,
      maxTokens: 1200,
      reasoningEffort: "none",
      messages: [
        { role: "system", content: systemPrompt },
        ...recentTurns,
        { role: "user", content: message },
      ],
    });

    const now = new Date().toISOString();
    const userTurn: ChatTurnEntry = {
      id: crypto.randomUUID(),
      bookId,
      role: "user",
      content: message,
      createdAt: now,
    };
    const assistantTurn: ChatTurnEntry = {
      id: crypto.randomUUID(),
      bookId,
      role: "assistant",
      content: reply.trim(),
      createdAt: new Date().toISOString(),
    };

    const messages = !isGuest
      ? await appendBookChatTurns(bookId, [userTurn, assistantTurn])
      : [...existing, userTurn, assistantTurn].slice(-60);
    const progress = !isGuest ? await recordActivity({ xpDelta: 5 }, userId) : undefined;

    return NextResponse.json({
      userTurn,
      assistantTurn,
      messages,
      progress,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

