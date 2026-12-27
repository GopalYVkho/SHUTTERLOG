import crypto from "crypto";
import { NextResponse } from "next/server";
import { addBook, recordActivity } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import { handleRouteError, parseDocumentWithSarvamVision } from "@/lib/sarvam";
import { MODEL_LIMITS, validateBookTitle, validateDocFile } from "@/lib/validation";
import type { Book } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawTitle = validateBookTitle(String(formData.get("title") || ""));
    const rawLang = String(formData.get("language") || "ta-IN");
    const extractOnly = String(formData.get("extractOnly") || "") === "true";
    const language: "ta-IN" | "en-IN" = rawLang === "en-IN" ? "en-IN" : "ta-IN";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF, JPG, PNG, or TIFF file." },
        { status: 400 }
      );
    }

    const maxBytes = process.env.VERCEL
      ? MODEL_LIMITS.docAi.vercelMaxFileBytes
      : MODEL_LIMITS.docAi.appMaxFileBytes;
    const check = validateDocFile(file, { maxBytes });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { jobId, chunks } = await parseDocumentWithSarvamVision({
      buffer,
      filename: file.name,
      mimeType: check.mimeType,
      language,
    });

    if (extractOnly) {
      return NextResponse.json({
        jobId,
        filename: file.name,
        mimeType: check.mimeType,
        chunks,
      });
    }

    const title = rawTitle || validateBookTitle(file.name.replace(/\.[^/.]+$/, "")) || "My Book";
    const book: Book = {
      id: crypto.randomUUID(),
      title,
      filename: file.name,
      mimeType: check.mimeType,
      language,
      pageCount: chunks.length,
      chunks,
      createdAt: new Date().toISOString(),
      jobId,
    };

    const userId = await getCurrentUserId();
    await addBook(book, userId);
    await recordActivity({ xpDelta: 10 }, userId);

    return NextResponse.json({ book }, { status: 201 });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}
