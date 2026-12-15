"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import checkout from "./checkout.jpg";
import { useMotion } from "./Motion";
import { useTranslation } from "@/components/providers/LanguageProvider";
import s from "./landing.module.css";

const stages = ["At the counter", "Sales workflow", "Customer type", "Sales summary"];
const tasks = ["Check branch stock", "Find the customer", "Add items to the bill", "Review GST", "Record payment", "Create the invoice"];
const profiles = [
  ["New shopper", "First visit", "In store", "Sale complete", "Payment recorded. GST invoice ready."],
  ["Regular shopper", "Repeat visit", "In store", "Sale complete", "This sale appears in the customer’s purchase history."],
  ["Online shopper", "Shop order", "Online", "Order received", "Review the order and confirm the items for packing."],
];

function Sequence() {
  const { paused, hidden } = useMotion();
  const flow = useRef(null);
  const [visible, setVisible] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [selection, select] = useState({ stage: 0, profile: 0 });
  const { stage, profile } = selection;
  const [task, setTask] = useState(0);

  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(flow.current);
    setInteractive(true);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || hidden || !visible) return;
    let timer;
    function advance() {
      select(current => ({ ...current, stage: (current.stage + 1) % 4 }));
    }
    if (stage === 1) {
      function run(index) {
        setTask(index);
        timer = setTimeout(() => index < tasks.length ? run(index + 1) : advance(), 460);
      }
      run(0);
    } else if (stage === 2) {
      let count = 0;
      function rotate() {
        if (++count === profiles.length) return advance();
        select(current => ({ ...current, profile: (current.profile + 1) % profiles.length }));
        timer = setTimeout(rotate, 1400);
      }
      timer = setTimeout(rotate, 1400);
    } else {
      timer = setTimeout(advance, stage === 0 ? 2400 : 3200);
    }
    return () => clearTimeout(timer);
  }, [stage, selection.manual, paused, hidden, visible]);

  function choose(next, person = profile) {
    setTask(0);
    select({ stage: next, profile: person, manual: (selection.manual || 0) + 1 });
  }

  const [, , , title, copy] = profiles[profile];
  const running = !paused && stage === 1 ? task : tasks.length;
  const panels = [
    <div key="prompt" className={s.prompt}>Do you have the blue backpack in stock? I’d like to buy one and get a GST invoice.<b>↑</b></div>,
    <div key="tasks" className={s.tasks}>
      {tasks.map((label, i) => (
        <div key={label} className={i < running ? s.done : i === running ? s.running : undefined}>
          <i aria-hidden="true" />{label}
        </div>
      ))}
    </div>,
    <div key="people" className={s.people}>
      {profiles.map(([name, visit, channel], i) => (
        <button key={name} aria-pressed={profile === i} className={profile === i ? s.picked : undefined}
          onClick={() => choose(window.innerWidth <= 991 ? 3 : 2, i)}>
          <svg viewBox="0 0 16 20" aria-hidden="true"><circle cx="8" cy="5" r="4" /><path d="M1 19v-4a7 6 0 0114 0v4z" /></svg>
          <span>{name}<br />{visit}<br />{channel}</span>
        </button>
      ))}
    </div>,
    <div key="summary" className={s.ad}>
      <Image src={checkout} alt="A cashier helping a customer at a shop checkout"
        className={s.checkout} fill sizes="(max-width: 991px) 244px, (max-width: 1310px) 22vw, 290px"
        placeholder="blur" />
      <div key={title} className={s.caption}><strong>{title}</strong><p>{copy}</p><span>Blue backpack</span></div>
    </div>,
  ];

  return (
    <div ref={flow} className={s.flow} data-interactive={interactive} style={{ "--offset": [.74, .57, .44, 0][stage] }}>
      <svg className={s.wire} viewBox="0 0 1200 85" preserveAspectRatio="none" aria-hidden="true">
        <path id="sale-route" d="M-600 14H237Q262 14 262 39V54Q262 79 287 79H1800" pathLength="1" />
        <use href="#sale-route" />
      </svg>
      {stages.map((label, i) => (
        <article key={label} className={stage === i ? s.current : undefined}>
          <button className={s.chip} aria-label={label} aria-pressed={stage === i} onClick={() => choose(i)}>{label}</button>
          <div className={s.panel}>{panels[i]}</div>
        </article>
      ))}
    </div>
  );
}

export function Workflow() {
  const { paused, setPaused, replay } = useMotion();
  const { t } = useTranslation();
  const label = t(paused ? "landing.intro.play" : "landing.intro.pause");
  return (
    <>
      <Sequence key={replay} />
      <button className={s.motion} aria-label={label} title={label} onClick={() => setPaused(!paused)}>
        {paused ? "▶" : "Ⅱ"}
      </button>
    </>
  );
}
