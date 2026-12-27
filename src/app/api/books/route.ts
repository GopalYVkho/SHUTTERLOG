import crypto from "crypto";
import { NextResponse } from "next/server";
import { addBook, readDB, recordActivity, writeDB } from "@/lib/db";
import type { Book, BookChunk } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  const db = readDB();
  const books = db.books.map((b) => ({
    id: b.id,
    title: b.title,
    filename: b.filename,
    language: b.language,
    pageCount: b.pageCount,
    createdAt: b.createdAt,
    preview: b.chunks[0]?.text.slice(0, 140) || "",
  }));
  return NextResponse.json({ books, progress: db.progress });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      title?: string;
      filename?: string;
      mimeType?: string;
      language?: "ta-IN" | "en-IN";
      chunks?: BookChunk[];
      jobId?: string;
    };

    const chunks = Array.isArray(body.chunks) ? body.chunks : [];
    if (chunks.length === 0) {
      return NextResponse.json({ error: "No extracted pages provided." }, { status: 400 });
    }

    const renumbered: BookChunk[] = chunks.map((c, idx) => ({
      id: c.id || crypto.randomUUID(),
      pageNumber: idx + 1,
      text: String(c.text || "").trim(),
      lines: Array.isArray(c.lines) ? c.lines : [],
    }));

    const book: Book = {
      id: crypto.randomUUID(),
      title: String(body.title || "Untitled Notebook").trim() || "Untitled Notebook",
      filename: String(body.filename || "multiple-pages"),
      mimeType: String(body.mimeType || "image/png"),
      language: body.language === "en-IN" ? "en-IN" : "ta-IN",
      pageCount: renumbered.length,
      chunks: renumbered,
      createdAt: new Date().toISOString(),
      jobId: body.jobId,
    };

    addBook(book);

    const db = readDB();
    recordActivity(db, { xpDelta: Math.min(30, 10 + (renumbered.length - 1) * 5) });
    writeDB(db);

    return NextResponse.json({ book }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save notebook." }, { status: 400 });
  }
}
