import { NextResponse } from "next/server";
import { deleteBook, readDB, upsertBookChunks } from "@/lib/db";
import type { Book, BookChunk } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = readDB();
  const book = db.books.find((b) => b.id === id);
  if (!book) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }
  const qaHistory = db.qaHistory.filter((q) => q.bookId === id);
  return NextResponse.json({ book, qaHistory });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      chunks?: BookChunk[];
      bookSnapshot?: Book;
    };
    if (!Array.isArray(body.chunks)) {
      return NextResponse.json({ error: "chunks array required" }, { status: 400 });
    }
    const updated = upsertBookChunks(id, body.chunks, body.bookSnapshot);
    if (!updated) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    return NextResponse.json({ book: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update notebook pages." }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const deleted = deleteBook(id);
  if (!deleted) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
