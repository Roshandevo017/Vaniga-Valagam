"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 480);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!show) return null;

  return (
    <button
      type="button"
      onClick={() => {
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
      }}
      aria-label="Back to top"
      title="Back to top"
      className="print:hidden vv-glass-porcelain fixed right-5 bottom-5 z-40 grid size-10 place-items-center rounded-full text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:text-primary active:scale-95"
    >
      <ArrowUp className="size-4" aria-hidden="true" />
    </button>
  );
}
