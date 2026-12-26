import { NextResponse } from "next/server";
import { readDB } from "@/lib/db";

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

