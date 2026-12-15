"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "./Motion";
import s from "./landing.module.css";

export function Trail({ children }) {
  const canvas = useRef(null);
  const { paused, hidden } = useMotion();

  useEffect(() => {
    if (paused || hidden || !window.ResizeObserver) return;
    const surface = canvas.current;
    const section = surface.parentElement;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    let points = [];
    let frame;
    function paint(time) {
      ctx.clearRect(0, 0, surface.width, surface.height);
      points = points.filter(p => time - p.time < 800);
      for (let i = 1; i < points.length; i++) {
        const point = points[i];
        ctx.beginPath();
        ctx.moveTo(points[i - 1].x, points[i - 1].y);
        ctx.lineTo(point.x, point.y);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(255,255,255," + (1 - (time - point.time) / 800) + ")";
        ctx.stroke();
      }
      frame = points.length ? requestAnimationFrame(paint) : null;
    }
    function trace(event) {
      const bounds = surface.getBoundingClientRect();
      const x = Math.round((event.clientX - bounds.left) / 42) * 42;
      const y = Math.round((event.clientY - bounds.top) / 42) * 42;
      if (points.at(-1)?.x === x && points.at(-1)?.y === y) return;
      points.push({ x, y, time: performance.now() });
      if (points.length > 14) points.shift();
      if (frame == null) frame = requestAnimationFrame(paint);
    }
    const resize = new ResizeObserver(() => {
      surface.width = surface.clientWidth;
      surface.height = surface.clientHeight;
      points = [];
    });
    resize.observe(surface);
    section.addEventListener("pointermove", trace);
    return () => {
      resize.disconnect();
      section.removeEventListener("pointermove", trace);
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, surface.width, surface.height);
    };
  }, [paused, hidden]);

  return <section id="cta" className={s.cta}><canvas ref={canvas} aria-hidden="true" />{children}</section>;
}
