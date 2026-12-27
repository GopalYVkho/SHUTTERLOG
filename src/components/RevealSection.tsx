"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Pure React + IntersectionObserver scroll-reveal wrapper (100% CSP-safe).
 */
export function RevealCard({
  children,
  delayClass = "",
  className = "",
}: {
  children: React.ReactNode;
  delayClass?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${visible ? `anim-card-reveal ${delayClass}` : "opacity-0 translate-y-4"} ${className}`}
    >
      {children}
    </div>
  );
}

