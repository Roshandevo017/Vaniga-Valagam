"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { DURATION, EASE, VIEWPORT_ONCE } from "@/lib/motion/tokens";

export function SpatialReveal({
  children,
  className = "",
  delay = 0,
  y = 18,
  duration = DURATION.reveal,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration, delay, ease: EASE.entrance }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function TextMaskReveal({
  text,
  className = "",
  delay = 0,
  stagger = 0.045,
}) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  return (
    <span className={`inline-flex flex-wrap gap-x-[0.26em] ${className}`}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden py-[0.04em]">
          <motion.span
            className="inline-block"
            initial={{ y: "105%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{
              duration: DURATION.hero,
              delay: delay + idx * stagger,
              ease: EASE.entrance,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export function SpotlightTile({ children, className = "", dark = false }) {
  const ref = useRef(null);
  const [coords, setCoords] = useState({ x: 50, y: 50, active: false });

  const handleMove = useCallback((e) => {
    if (e.pointerType === "touch" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
    setCoords({ x, y, active: true });
  }, []);

  const handleLeave = useCallback(() => {
    setCoords((prev) => ({ ...prev, active: false }));
  }, []);

  const glow = dark
    ? `radial-gradient(420px circle at ${coords.x}% ${coords.y}%, rgba(203, 232, 139, 0.14), transparent 65%)`
    : `radial-gradient(420px circle at ${coords.x}% ${coords.y}%, rgba(35, 107, 80, 0.09), transparent 65%)`;

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: glow,
        }}
      />
      <div className="relative h-full">{children}</div>
    </div>
  );
}

export function AnimatedCounter({ value, prefix = "", suffix = "", className = "" }) {
  const numeric = Number(value);
  const [display, setDisplay] = useState(Number.isFinite(numeric) ? numeric : 0);
  const hasAnimatedRef = useRef(false);
  const hostRef = useRef(null);

  useEffect(() => {
    if (!Number.isFinite(numeric)) return;
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(numeric);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        const start = performance.now();
        const durationMs = 700;
        const tick = (now) => {
          const progress = Math.min(1, (now - start) / durationMs);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(Math.round(numeric * eased));
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.25 }
    );

    if (hostRef.current) observer.observe(hostRef.current);
    return () => observer.disconnect();
  }, [numeric]);

  return (
    <span ref={hostRef} className={`tabular-nums ${className}`}>
      {prefix}
      {Number.isFinite(numeric) ? display.toLocaleString("en-IN") : value}
      {suffix}
    </span>
  );
}
