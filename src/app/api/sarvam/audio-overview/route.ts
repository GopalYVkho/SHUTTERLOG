import { NextResponse } from "next/server";
import { getBookById, recordActivity } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import {
  callSarvamChat,
  extractJsonFromText,
  handleRouteError,
  synthesizeWithBulbul,
} from "@/lib/sarvam";
import type { AudioSegment, Book } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ScriptTurn {
  host: "kavin" | "ananya";
  text: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bookId?: string;
      pageNumber?: number | null;
      voiceLang?: "en-IN" | "ta-IN";
      bookSnapshot?: Book;
    };
    const voiceLang: "en-IN" | "ta-IN" = body.voiceLang === "ta-IN" ? "ta-IN" : "en-IN";
    const isTamil = voiceLang === "ta-IN";
    const bookId = String(body.bookId || "").trim();
    if (!bookId) {
      return NextResponse.json({ error: "bookId thevai." }, { status: 400 });
    }

    const book =
      (await getBookById(bookId)) ??
      (body.bookSnapshot && Array.isArray(body.bookSnapshot.chunks)
        ? body.bookSnapshot
        : undefined);
    if (!book) {
      return NextResponse.json({ error: "Book not found." }, { status: 404 });
    }

    const selectedChunks = body.pageNumber
      ? book.chunks.filter((c) => c.pageNumber === Number(body.pageNumber))
      : book.chunks.slice(0, 6);

    const sourceText = (selectedChunks.length > 0 ? selectedChunks : book.chunks.slice(0, 4))
      .map((c) => `Page ${c.pageNumber}:\n${c.text.slice(0, 1400)}`)
      .join("\n\n")
      .slice(0, 8000);

    const rawScript = await callSarvamChat({
      temperature: 0.5,
      maxTokens: 3200,
      messages: [
        {
          role: "system",
          content: isTamil
            ? "You write lively, natural two-host Tamil mini-podcast dialogues strictly based on the provided book text. Output valid JSON only."
            : "You write lively, natural two-host English mini-podcast dialogues strictly based on the provided book text. Output valid JSON only.",
        },
        {
          role: "user",
          content: `Create a warm, engaging 4 to 6 turn ${isTamil ? "Tamil" : "English"} podcast conversation between two hosts:
- "kavin" (male host, curious & energetic)
- "ananya" (female co-host, insightful & clear)
${
  isTamil
    ? "Use natural spoken Tamil (light English terms only if they appear in the book)."
    : "Use natural conversational Indian English."
} Every fact MUST come ONLY from the source text below. Keep each turn concise (1-2 short sentences, under 220 characters) so audio plays smoothly.
Output ONLY valid JSON:
{
  "titleTa": "short episode title",
  "turns": [
    { "host": "kavin", "text": "..." },
    { "host": "ananya", "text": "..." }
  ]
}

BOOK: ${book.title}
SOURCE:
${sourceText}`,
        },
      ],
    });

    const parsed = extractJsonFromText<{ titleTa?: string; turns?: ScriptTurn[] }>(rawScript);
    const turns = Array.isArray(parsed.turns)
      ? parsed.turns
          .filter((t) => t && typeof t.text === "string" && t.text.trim().length > 0)
          .slice(0, 6)
      : [];

    if (turns.length === 0) {
      return NextResponse.json(
        { error: "Audio script generate panna mudiyala. Thirumba try pannunga." },
        { status: 502 }
      );
    }

    // Synthesize all dialogue turns using two distinct Tamil-recommended Bulbul v3 voices
    const segments: AudioSegment[] = await Promise.all(
      turns.map(async (turn, idx) => {
        const isKavin = turn.host === "kavin" || (turn.host !== "ananya" && idx % 2 === 0);
        const speaker: "rohan" | "ritu" = isKavin ? "rohan" : "ritu";
        const audio = await synthesizeWithBulbul({
          text: turn.text.trim(),
          languageCode: voiceLang,
          speaker,
          pace: 1.0,
        });
        return {
          speaker,
          nameTa: isKavin ? "கவின்" : "அனன்யா",
          nameEn: isKavin ? "Kavin" : "Ananya",
          text: turn.text.trim(),
          audioBase64: audio.audioBase64,
          mimeType: audio.mimeType,
        };
      })
    );

    const userId = await getCurrentUserId();
    const progress = await recordActivity({ playedAudio: true, xpDelta: 10 }, userId);

    return NextResponse.json({
      titleTa: parsed.titleTa || book.title,
      segments,
      progress,
    });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

