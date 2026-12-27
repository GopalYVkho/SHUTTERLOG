"use client";

import React, { useEffect, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { LogOut } from "lucide-react";
import { useToast } from "./ToastContext";
import { useLanguage } from "./LanguageContext";
import { purgeLegacyUnscopedKeys, setClientScope } from "@/lib/clientStore";

function GoogleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GoogleSignInButton({
  compact = false,
  label,
}: {
  compact?: boolean;
  label?: string;
}) {
  const { data: session, status } = useSession();
  const { ui } = useLanguage();
  const toast = useToast();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const fullLabel = label ?? ui.home.signInWithGoogle;

  useEffect(() => {
    fetch("/api/auth/status")
      .then((res) => res.json())
      .then((d: { configured?: boolean }) => setConfigured(Boolean(d.configured)))
      .catch(() => setConfigured(false));
  }, []);

  if (status === "loading") {
    return null;
  }

  const handleSignOut = () => {
    purgeLegacyUnscopedKeys();
    setClientScope("guest");
    signOut({ callbackUrl: "/" });
  };

  if (session?.user) {
    if (compact) {
      return (
        <div className="inline-flex h-8 items-center gap-1 rounded-full border-2 border-[#121212] bg-[#f4f4ee] px-1 sm:h-auto sm:gap-2 sm:py-1 sm:pl-1 sm:pr-2.5">
          {session.user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={session.user.image}
              alt={session.user.name || "User"}
              className="h-6 w-6 rounded-full border border-[#121212] object-cover"
            />
          ) : (
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#121212] bg-[#121212] text-[10px] font-bold text-white">
              {(session.user.name || "U").slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="hidden max-w-[110px] truncate text-[12px] font-bold text-[#121212] sm:inline">
            {session.user.name?.split(" ")[0] || "Reader"}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            title={ui.nav.signOut}
            aria-label={ui.nav.signOut}
            className="rounded-full p-0.5 text-[#555550] hover:bg-[#121212] hover:text-white transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    return (
      <div className="inline-flex items-center gap-2.5 rounded-full border-[2.5px] border-[#121212] bg-white px-4 py-2 text-[13px] font-bold text-[#121212]">
        <GoogleIcon className="h-4 w-4" />
        <span>{ui.home.signedInAs} {session.user.name || session.user.email}</span>
        <button
          type="button"
          onClick={handleSignOut}
          className="ml-1 rounded-full border border-[#121212] px-2.5 py-0.5 text-[11px] hover:bg-[#121212] hover:text-white transition cursor-pointer"
        >
          {ui.nav.signOut}
        </button>
      </div>
    );
  }

  const handleSignIn = () => {
    if (configured === false) {
      toast.info(ui.home.googleNotConfigured);
      return;
    }
    signIn("google", { callbackUrl: "/" });
  };

  return (
    <button
      type="button"
      onClick={handleSignIn}
      aria-label={compact ? ui.nav.signIn : undefined}
      className={`toem-btn inline-flex items-center justify-center gap-2 font-bold cursor-pointer ${
        compact
          ? "h-8 w-8 p-0 text-[12px] sm:h-auto sm:w-auto sm:px-3 sm:py-1.5"
          : "px-5 py-2.5 text-[13.5px]"
      }`}
    >
      <GoogleIcon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      <span className={compact ? "hidden sm:inline" : ""}>{compact ? ui.nav.signIn : fullLabel}</span>
    </button>
  );
}

