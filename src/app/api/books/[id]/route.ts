import { NextResponse } from "next/server";
import { deleteBook, readDB } from "@/lib/db";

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

