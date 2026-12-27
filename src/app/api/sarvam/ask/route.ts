import crypto from "crypto";
import { NextResponse } from "next/server";
import { addQAEntry, getBookById, recordActivity } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import { selectRelevantChunks } from "@/lib/chunker";
import { callSarvamChat, extractJsonFromText, handleRouteError } from "@/lib/sarvam";
import { MODEL_LIMITS, validateTextLength } from "@/lib/validation";
import type { Book, Citation, QAEntry } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

interface GroundedModelResponse {
  foundInSource: boolean;
  answer: string;
  citations?: { pageNumber: number; snippet: string }[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bookId?: string;
      question?: string;
      responseLang?: "ta" | "en";
      bookSnapshot?: Book;
    };

    const bookId = String(body.bookId || "").trim();
    const qCheck = validateTextLength(
      String(body.question || ""),
      "Question",
      MODEL_LIMITS.chat.maxQuestionChars
    );
    const responseLang = body.responseLang === "ta" ? "ta" : "en";

    if (!bookId) {
      return NextResponse.json({ error: "bookId is required." }, { status: 400 });
    }
    if (!qCheck.ok) {
      return NextResponse.json({ error: qCheck.error }, { status: 400 });
    }
    const question = qCheck.value;

    const book =
      (await getBookById(bookId)) ??
      (body.bookSnapshot && Array.isArray(body.bookSnapshot.chunks)
        ? body.bookSnapshot
        : undefined);
    if (!book) {
      return NextResponse.json(
        { error: "Indha book kidaikkala (Book not found)." },
        { status: 404 }
      );
    }

    const relevantChunks = selectRelevantChunks(book.chunks, question);
    const contextText = relevantChunks
      .map((c) => `--- PAGE ${c.pageNumber} ---\n${c.text}`)
      .join("\n\n");

    const systemPrompt = `You are SHUTTERLOG, a strictly source-grounded reading companion.
RULES (MUST FOLLOW WITHOUT EXCEPTION):
1. Answer ONLY using facts explicitly stated in the provided book pages below.
2. NEVER guess, assume, extrapolate, or bring outside knowledge.
3. If the answer is NOT directly present in the provided pages:
   - Set "foundInSource": false
   - Set "answer" to: ${
     responseLang === "en"
       ? '"This is not in the uploaded source pages."'
       : '"இது நீங்கள் பதிவேற்றிய புத்தகப் பக்கங்களில் (source-la) இல்லை."'
   }
   - Set "citations": []
4. If the answer IS in the provided pages:
   - Set "foundInSource": true
   - Write a clear, concise answer in ${responseLang === "en" ? "simple English" : "natural, easy-to-read Tamil"}.
   - Provide 1 to 3 exact citations. Each citation MUST have:
     - "pageNumber": the exact integer page number shown in "--- PAGE N ---"
     - "snippet": an EXACT verbatim quote (1 short line or sentence copied word-for-word from that page, same script/language as the page) so the UI can highlight it.
5. Output ONLY valid JSON matching this schema, with no extra text:
{
  "foundInSource": boolean,
  "answer": "string",
  "citations": [{ "pageNumber": number, "snippet": "exact verbatim quote" }]
}`;

    const rawOutput = await callSarvamChat({
      temperature: 0.1,
      maxTokens: 3000,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `BOOK TITLE: ${book.title}\n\nSOURCE PAGES:\n${contextText}\n\nUSER QUESTION:\n${question}`,
        },
      ],
    });

    let parsed: GroundedModelResponse;
    try {
      parsed = extractJsonFromText<GroundedModelResponse>(rawOutput);
    } catch {
      parsed = {
        foundInSource: false,
        answer:
          responseLang === "en"
            ? "Could not verify this strictly from the source pages. Please rephrase your question."
            : "இதற்கு source பக்கங்களில் இருந்து உறுதியான பதில் எடுக்க முடியவில்லை. கேள்வியை மீண்டும் கேளுங்கள்.",
        citations: [],
      };
    }

    const validPages = new Set(book.chunks.map((c) => c.pageNumber));
    const safeCitations: Citation[] = Array.isArray(parsed.citations)
      ? parsed.citations
          .filter(
            (c) =>
              c &&
              typeof c.pageNumber === "number" &&
              validPages.has(c.pageNumber) &&
              typeof c.snippet === "string" &&
              c.snippet.trim().length > 0
          )
          .slice(0, 3)
          .map((c) => ({
            pageNumber: c.pageNumber,
            snippet: c.snippet.trim(),
          }))
      : [];

    // Strict guardrail: never claim grounded if citations are empty
    const foundInSource = Boolean(parsed.foundInSource && safeCitations.length > 0);
    const finalAnswer = foundInSource
      ? String(parsed.answer || "").trim()
      : responseLang === "en"
        ? "This is not in the uploaded source pages."
        : "இது நீங்கள் பதிவேற்றிய புத்தகப் பக்கங்களில் (source-la) இல்லை.";

    const entry: QAEntry = {
      id: crypto.randomUUID(),
      bookId: book.id,
      question,
      answer: finalAnswer,
      foundInSource,
      citations: foundInSource ? safeCitations : [],
      createdAt: new Date().toISOString(),
    };

    await addQAEntry(entry);

    if (foundInSource) {
      const userId = await getCurrentUserId();
      await recordActivity({ pagesDelta: 1, xpDelta: 5 }, userId);
    }

    return NextResponse.json({ entry });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}
