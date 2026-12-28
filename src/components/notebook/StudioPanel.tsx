"use client";

import React from "react";
import { CheckSquare, Headphones, Sparkles } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

export type StudioView = "chat" | "quests" | "radio" | "album";

export function StudioPanel({
  activeView,
  onSelectView,
}: {
  activeView: StudioView;
  onSelectView: (view: StudioView) => void;
}) {
  const { ui } = useLanguage();

  const tools: {
    id: StudioView;
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "radio",
      label: ui.book.tabs.radio,
      sub: "Bulbul v3",
      icon: Headphones,
    },
    {
      id: "quests",
      label: ui.book.tabs.quests,
      sub: "Prism · XP",
      icon: CheckSquare,
    },
  ];

  return (
    <aside className="toem-card flex flex-col p-3.5 sm:p-4 space-y-3.5 lg:sticky lg:top-[84px]">
      {/* Header */}
      <div className="pb-2 border-b-2 border-dashed border-[#d4d4cc]">
        <p className="font-toem-mono text-[10px] font-bold uppercase tracking-widest text-[#6b6b66]">
          {ui.book.studio}
        </p>
      </div>

      {/* Studio Tool Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const active = activeView === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectView(active ? "chat" : tool.id)}
              className={`flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                active
                  ? "border-[#121212] bg-[#121212] text-white shadow-[3px_3px_0_rgba(18,18,18,0.25)]"
                  : "border-[#121212] bg-white text-[#121212] shadow-[2px_2px_0_#121212] hover:-translate-y-0.5 hover:bg-[#f4f4ee]"
              }`}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  active
                    ? "border-white/40 bg-white text-[#121212]"
                    : "border-[#121212] bg-[#f4f4ee] text-[#121212]"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold leading-tight">{tool.label}</p>
                <p
                  className={`font-toem-mono mt-0.5 text-[9.5px] ${
                    active ? "text-neutral-300" : "text-[#6b6b66]"
                  }`}
                >
                  {tool.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Studio Empty / Active Hint Stage */}
      <div className="toem-halftone rounded-xl border-2 border-dashed border-[#c9c9c0] p-4 text-center">
        <div className="inline-flex flex-col items-center gap-1.5 rounded-xl border-2 border-[#121212] bg-white px-3.5 py-3">
          <Sparkles className="h-5 w-5 text-[#121212]" />
          <p className="text-[12px] font-bold text-[#121212]">{ui.book.studioReady}</p>
          <p className="text-[11px] leading-snug text-[#6b6b66]">{ui.book.studioHint}</p>
        </div>
      </div>
    </aside>
  );
}
