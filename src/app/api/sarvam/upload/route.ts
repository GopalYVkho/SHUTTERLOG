import crypto from "crypto";
import { NextResponse } from "next/server";
import { addBook, readDB, recordActivity, writeDB } from "@/lib/db";
import { handleRouteError, parseDocumentWithSarvamVision } from "@/lib/sarvam";
import type { Book } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/tiff",
]);

function inferMimeType(file: File): string {
  if (file.type && ALLOWED_TYPES.has(file.type.toLowerCase())) {
    return file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".tif") || lower.endsWith(".tiff")) return "image/tiff";
  return file.type || "application/octet-stream";
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawTitle = String(formData.get("title") || "").trim();
    const rawLang = String(formData.get("language") || "ta-IN");
    const extractOnly = String(formData.get("extractOnly") || "") === "true";
    const language: "ta-IN" | "en-IN" = rawLang === "en-IN" ? "en-IN" : "ta-IN";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "PDF illa page photo file select pannunga (Please upload a PDF or page photo)." },
        { status: 400 }
      );
    }

    const mimeType = inferMimeType(file);
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. PDF, JPG, PNG, WebP, or TIFF mattum upload pannunga.",
        },
        { status: 400 }
      );
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size 15 MB-kku kuraiva irukanum (Max file size is 15 MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { jobId, chunks } = await parseDocumentWithSarvamVision({
      buffer,
      filename: file.name,
      mimeType,
      language,
    });

    // Multi-screenshot mode: return extracted chunks only so client can stitch all pages cleanly
    if (extractOnly) {
      return NextResponse.json({
        jobId,
        filename: file.name,
        mimeType,
        chunks,
      });
    }

    const title = rawTitle || file.name.replace(/\.[^/.]+$/, "");
    const book: Book = {
      id: crypto.randomUUID(),
      title,
      filename: file.name,
      mimeType,
      language,
      pageCount: chunks.length,
      chunks,
      createdAt: new Date().toISOString(),
      jobId,
    };

    addBook(book);

    // Reward uploading/reading a new book gently
    const db = readDB();
    recordActivity(db, { xpDelta: 10 });
    writeDB(db);

    return NextResponse.json({ book }, { status: 201 });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

