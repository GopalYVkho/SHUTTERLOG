import { NextResponse } from "next/server";
import { deleteBook, getBookById, getBookQA, upsertBookChunks } from "@/lib/storage";
import { getCurrentUserId } from "@/lib/auth";
import type { Book, BookChunk } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = await getCurrentUserId();
    // Guest books live purely in browser sessionStorage — never read from shared DB
    if (userId === "guest") {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    const book = await getBookById(id, userId);
    if (!book) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    const qaHistory = await getBookQA(id);
    return NextResponse.json({ book, qaHistory });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database error";
    console.error("[GET /api/books/[id]] error:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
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

    const userId = await getCurrentUserId();
    if (userId === "guest") {
      const renumbered = body.chunks.map((c, idx) => ({ ...c, pageNumber: idx + 1 }));
      const base = body.bookSnapshot;
      if (!base) {
        return NextResponse.json({ error: "Book not found" }, { status: 404 });
      }
      return NextResponse.json({
        book: { ...base, id, chunks: renumbered, pageCount: renumbered.length },
      });
    }

    const owned = await getBookById(id, userId);
    if (!owned) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    const updated = await upsertBookChunks(id, body.chunks, owned);
    if (!updated) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    return NextResponse.json({ book: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update book pages.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = await getCurrentUserId();
    if (userId === "guest") {
      return NextResponse.json({ deleted: true });
    }
    const deleted = await deleteBook(id, userId);
    if (!deleted) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Database error";
    console.error("[DELETE /api/books/[id]] error:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
