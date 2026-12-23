"use client";

import { useEffect, useRef } from "react";

export function isChristmasPeriod(date = new Date()) {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();
  return (month === 11 && day >= 15) || (month === 0 && day <= 2);
}

export function ChristmasSnowfall() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!isChristmasPeriod()) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let pointer = null;
    let frameId = 0;
    let last = performance.now();
    let flakes = [];
    let width = window.innerWidth;
    let height = window.innerHeight;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const count = Math.ceil((width * height) / 2600);
      flakes = Array.from({ length: count }, () => ({
        vx: 0,
        vy: 0,
        x: Math.random() * width,
        y: Math.random() * height,
        phase: Math.random() * Math.PI * 2,
        z: Math.random(),
      }));
    }

    function draw(dt) {
      ctx.clearRect(0, 0, width, height);
      const damping = Math.exp(-5 * dt);
      const splitX = width >= 1024 ? width * 0.46 : 0;

      for (const f of flakes) {
        f.phase += dt * (0.6 + f.z);
        f.vx *= damping;
        f.vy *= damping;

        if (pointer) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < 125) {
            const force = 460 * (1 - d / 125) ** 2 * (1 - damping);
            f.vx += force * (d ? dx / d : 1);
            f.vy += force * (d ? dy / d : 0);
          }
        }

        f.y += dt * (14 + 29 * f.z + f.vy);
        f.x += dt * (2 + Math.sin(f.phase) * (4 + 7 * f.z) + f.vx);

        if (f.y < -4) {
          f.y = -4;
          f.vy = 0;
        }
        if (f.y > height + 4) {
          f.y = -4;
          f.x = Math.random() * width;
        }
        if (f.x > width + 4) f.x = -4;
        if (f.x < -4) f.x = width + 4;

        // White snow on the dark forest panel (left on lg+), slate snow on light panel
        ctx.fillStyle = f.x < splitX ? "#ffffff" : "#8594a8";
        ctx.globalAlpha = 0.32 + 0.48 * f.z;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 0.45 + 0.65 * f.z, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function frame(t) {
      draw(Math.min((t - last) / 1000, 0.05));
      last = t;
      frameId = requestAnimationFrame(frame);
    }

    function onPointerMove(e) {
      pointer = { x: e.clientX, y: e.clientY };
    }
    function clearPointer() {
      pointer = null;
    }
    function onPointerUp(e) {
      if (e.pointerType !== "mouse") pointer = null;
    }

    resize();
    last = performance.now();
    frameId = requestAnimationFrame(frame);

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", clearPointer, { passive: true });
    window.addEventListener("blur", clearPointer);
    document.addEventListener("mouseleave", clearPointer);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", clearPointer);
      window.removeEventListener("blur", clearPointer);
      document.removeEventListener("mouseleave", clearPointer);
    };
  }, []);

  if (!isChristmasPeriod()) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-dvh w-screen"
    />
  );
}
