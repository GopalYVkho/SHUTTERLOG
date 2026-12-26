"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { deleteClientBook } from "@/lib/clientStore";
import { t } from "@/lib/i18n";
import type { Book } from "@/lib/types";

const TILTS = ["-rotate-1", "rotate-1", "-rotate-1", "rotate-1"];

export function AlbumTab({ book }: { book: Book }) {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = t(lang);

  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleDelete = async () => {
    setConfirmOpen(false);
    deleteClientBook(book.id);
    await fetch(`/api/books/${book.id}`, { method: "DELETE" }).catch(() => {});
    router.push("/");
  };

  return (
    <div className="space-y-6">
      <ConfirmModal
        open={confirmOpen}
        title="Delete Notebook?"
        message={`Remove "${book.title}" along with its pages, Q&A, chat, and lessons?`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
      {/* Notebook metadata strip */}
      <div className="toem-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
            DARKROOM · DOCUMENT AI
          </p>
          <h2 className="font-toem-display text-[22px] font-bold text-[#121212]">
            {book.title}
          </h2>
          <p className="font-toem-mono mt-0.5 text-[11px] font-bold text-[#6b6b66]">
            {book.pageCount} {copy.common.pages.toUpperCase()} · {book.language} · {book.filename}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/upload"
            className="toem-btn inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-bold"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === "ta" ? "புதிய புத்தகம்" : "New Notebook"}</span>
          </Link>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border-[2.5px] border-[#dc2626] bg-[#fff5f5] px-4 py-2 text-[12.5px] font-bold text-[#dc2626] hover:bg-[#dc2626] hover:text-white transition cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span>{copy.common.delete}</span>
          </button>
        </div>
      </div>

      {/* Polaroid Pages Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {book.chunks.map((chunk, idx) => (
          <div
            key={chunk.id}
            className={`toem-polaroid ${TILTS[idx % TILTS.length]}`}
          >
            <div className="rounded-[3px] border-2 border-[#121212] bg-[#fafaf7] p-4">
              <div className="flex items-center justify-between border-b-2 border-dashed border-[#d4d4cc] pb-2">
                <span className="font-toem-mono rounded bg-[#121212] px-2.5 py-0.5 text-[10px] font-bold text-white">
                  PAGE {String(chunk.pageNumber).padStart(2, "0")}
                </span>
                <span className="font-toem-mono text-[10px] font-bold text-[#6b6b66]">
                  {chunk.lines.length} LINES
                </span>
              </div>
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-1 text-[13.5px] leading-relaxed text-[#121212]">
                {chunk.lines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

