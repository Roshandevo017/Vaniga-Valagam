"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import s from "./landing.module.css";

const MotionContext = createContext(null);
export const useMotion = () => useContext(MotionContext);

export function Motion({ children }) {
  const root = useRef(null);
  const [motionPaused, setPaused] = useState(null);
  const paused = motionPaused ?? true;
  const [hidden, setHidden] = useState(false);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    const page = root.current;
    const header = page.querySelector("header");
    function measure() {
      page.style.setProperty("--header-height", header.offsetHeight + "px");
    }
    measure();
    if (!window.ResizeObserver) {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(preference.matches);
    const visibility = () => setHidden(document.hidden);
    sync();
    visibility();
    preference.addEventListener?.("change", sync);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      preference.removeEventListener?.("change", sync);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    if (paused || !window.IntersectionObserver) return;
    const page = root.current;
    const targets = page.querySelectorAll([
      "main h2", "." + s.brands, "." + s.split + " > p", "." + s.badges, "." + s.noise,
      "[data-step] h3", "[data-step] p",
      "." + s.products + " article", "." + s.plans + " article",
      "." + s.sticky + " p", "." + s.story, "." + s.faq + " details",
      "." + s.cta + " ." + s.actions, "footer",
    ].join(","));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        entry.target.classList.add(s.revealed);
      }
    });
    targets.forEach(target => {
      if (!target.classList.contains(s.revealed)) observer.observe(target);
    });
    return () => observer.disconnect();
  }, [paused]);

  useEffect(() => {
    const page = root.current;
    const header = page.querySelector("header");
    const steps = [...page.querySelectorAll("[data-step]")];
    const links = page.querySelectorAll("[data-marker]");
    const signals = page.querySelector("[data-signals]");
    const pin = signals.firstElementChild;
    const layers = paused ? [] : [...page.querySelectorAll(
      [s.flow, s.diagram, s.sample, s.poster].map(name => "." + name).join(",")
    )];
    let previous = scrollY;
    let active = -1;
    let frame;

    function update() {
      frame = null;
      const y = scrollY;
      const bounds = layers.map(layer => layer.getBoundingClientRect());
      if (Math.abs(y - previous) > 6) {
        header.classList.toggle(s.away, y > previous && y > 140);
        previous = y;
      }
      // Keep the sticky bar visible when an anchor scroll lands in either direction.
      const target = location.hash && document.getElementById(location.hash.slice(1));
      if (target && Math.abs(target.getBoundingClientRect().top - header.offsetHeight) < 8) {
        header.classList.remove(s.away);
      }
      const distances = steps.map(step => Math.abs(step.getBoundingClientRect().top - innerHeight * .2));
      const next = distances.indexOf(Math.min(...distances));
      if (next !== active) {
        active = next;
        steps.forEach((step, i) => {
          step.classList.toggle(s.active, i === active);
          links[i].setAttribute("aria-current", i === active ? "step" : "false");
        });
      }
      const rect = signals.getBoundingClientRect();
      if (!paused && rect.top < innerHeight && rect.bottom > 0) {
        const t = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - pin.offsetHeight)));
        pin.style.setProperty("--alpha", .46 - t * .34);
        pin.style.setProperty("--scale", .82 + t * .36);
        pin.style.setProperty("--dy", 100 - t * 200 + "px");
      }
      bounds.forEach(({ top, bottom, height }, i) => {
        if (bottom <= 0 || top >= innerHeight) return;
        const progress = (innerHeight - top) / (innerHeight + height);
        layers[i].style.setProperty("--travel", (1 - 2 * progress).toFixed(3));
      });
    }
    function schedule() {
      if (frame == null) frame = requestAnimationFrame(update);
    }
    const resize = window.ResizeObserver ? new ResizeObserver(schedule) : null;
    resize?.observe(page);
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      resize?.disconnect();
      layers.forEach(layer => layer.style.removeProperty("--travel"));
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [paused, replay]);

  function restart() {
    setReplay(n => n + 1);
    setPaused(false);
    root.current.querySelector("." + s.flow).scrollIntoView({ behavior: "instant", block: "center" });
  }

  return (
    <MotionContext.Provider value={{ paused, hidden, setPaused, replay, restart }}>
      <div id="home" ref={root} className={s.page} data-still={paused} data-motion-ready={motionPaused !== null}>
        {children}
      </div>
    </MotionContext.Provider>
  );
}
