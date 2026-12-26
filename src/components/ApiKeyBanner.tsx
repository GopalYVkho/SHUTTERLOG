"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useLanguage } from "./LanguageContext";
import { t } from "@/lib/i18n";

export function ApiKeyBanner() {
  const { lang } = useLanguage();
  const copy = t(lang);
  const [configured, setConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/sarvam/status")
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (active) setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (configured !== false) return null;

  return (
    <div className="mx-auto mt-3 max-w-[1100px] px-4">
      <div
        role="alert"
        className="flex items-start gap-3 rounded-xl border-[2.5px] border-[#dc2626] bg-[#fff5f5] px-4 py-3 text-[13px] font-bold text-[#7f1d1d] shadow-[3px_3px_0_#dc2626]"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <span>{copy.apiKeyMissingTitle}: </span>
          <span className="font-normal">{copy.apiKeyMissingBody}</span>
        </div>
      </div>
    </div>
  );
}
