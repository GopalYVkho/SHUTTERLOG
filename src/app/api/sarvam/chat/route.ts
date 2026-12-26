import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  appendBookChatTurns,
  clearBookChat,
  getBookById,
  getBookChat,
  readDB,
  recordActivity,
  writeDB,
} from "@/lib/db";
import { selectRelevantChunks } from "@/lib/chunker";
import { callSarvamChat, handleRouteError } from "@/lib/sarvam";
import type { Book, ChatTurnEntry } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get("bookId") || "";
  if (!bookId) {
    return NextResponse.json({ error: "bookId thevai." }, { status: 400 });
  }
  return NextResponse.json({ messages: getBookChat(bookId) });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const bookId = searchParams.get("bookId") || "";
  if (!bookId) {
    return NextResponse.json({ error: "bookId thevai." }, { status: 400 });
  }
  clearBookChat(bookId);
  return NextResponse.json({ cleared: true });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bookId?: string;
      message?: string;
      responseLang?: "ta" | "en";
      bookSnapshot?: Book;
      historySnapshot?: ChatTurnEntry[];
    };

    const bookId = String(body.bookId || "").trim();
    const message = String(body.message || "").trim();
    const responseLang = body.responseLang === "ta" ? "ta" : "en";

    if (!bookId || !message) {
      return NextResponse.json(
        { error: "bookId matrum message rendum thevai." },
        { status: 400 }
      );
    }

    const book =
      getBookById(bookId) ??
      (body.bookSnapshot && Array.isArray(body.bookSnapshot.chunks)
        ? body.bookSnapshot
        : undefined);
    if (!book) {
      return NextResponse.json({ error: "Book not found." }, { status: 404 });
    }

    const serverExisting = getBookChat(bookId);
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
- Reply in ${responseLang === "en" ? "simple, friendly English" : "natural, warm spoken Tamil (light English terms OK if helpful)"}.
- Mention the page number (e.g., "பக்கம் 1-ல") when referring to specific facts from the book.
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

    const messages = appendBookChatTurns(bookId, [userTurn, assistantTurn]);

    const db = readDB();
    recordActivity(db, { xpDelta: 5 });
    writeDB(db);

    return NextResponse.json({
      userTurn,
      assistantTurn,
      messages,
      progress: db.progress,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

