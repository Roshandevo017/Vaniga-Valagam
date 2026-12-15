"use client";

import { useEffect, useId, useRef, useState } from "react";

const primary = ["dashboard", "orders", "catalog"];
const sections = [
  ["Customer & Sales", ["returns", "enquiries", "reviews", "wishlist"]],
  ["Storefront Look", ["design", "banners", "categories", "pages"]],
  ["Setup & Config", ["settings", "payments", "shipping", "domains", "seo", "operations"]],
];

export default function ShopNavigation({ labels, active, onSelect, orders }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const panelId = useId();
  const groups = sections.map(([title, ids]) => [title, ids.filter(id => labels[id])])
    .filter(([, ids]) => ids.length);
  const managed = !primary.includes(active) && labels[active];
  const pending = orders.filter(order => order.status !== "CANCELLED" &&
    !["DELIVERED", "CANCELLED"].includes(order.fulfillmentStatus)).length;

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  useEffect(() => {
    const row = root.current?.firstElementChild;
    const current = row?.querySelector('[aria-current="page"]');
    if (current && row.scrollWidth > row.clientWidth) {
      row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
    }
  }, [active]);

  function choose(id) {
    if (open && !primary.includes(id)) trigger.current?.focus();
    setOpen(false);
    onSelect(id);
  }

  const style = selected => "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400 lg:px-4 " +
    (selected ? "bg-blue-600 text-white shadow-sm hover:bg-blue-700" : "text-ink hover:bg-black/5 dark:hover:bg-white/10");

  return (
    <nav ref={root} aria-label="Online Shop" className="relative min-w-0" onKeyDown={event => {
      if (open && event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <div className="relative flex items-center gap-1 overflow-x-auto rounded-2xl border border-border bg-[#faf9f5] p-1.5 dark:bg-surface">
        {primary.filter(id => labels[id]).map(id => (
          <button key={id} type="button" aria-current={active === id ? "page" : undefined}
            className={style(active === id)} onClick={() => choose(id)}>
            {labels[id]}
            {id === "orders" && pending > 0 && (
              <span className="min-w-5 rounded-full bg-red-600 px-1.5 text-xs leading-5 text-white">
                {pending}<span className="sr-only"> pending orders</span>
              </span>
            )}
          </button>
        ))}
        {groups.length > 0 && (
          <button type="button" ref={trigger} className={style(managed) + " ml-auto"}
            aria-expanded={open} aria-controls={panelId} aria-current={managed ? "page" : undefined}
            onClick={() => setOpen(value => !value)}>
            <span className="max-w-[72vw] sm:max-w-none">Manage Store{managed ? ": " + managed : ""}</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8"
              className={open ? "size-4 rotate-180" : "size-4"}>
              <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      {open && (
        <div id={panelId} className="absolute right-0 top-full z-40 mt-2 grid max-h-[55dvh] w-full max-w-3xl divide-y divide-border overflow-y-auto overscroll-contain rounded-2xl border border-border bg-white p-2 shadow-[0_12px_36px_rgba(47,40,24,0.13)] dark:bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
          {groups.map(([title, ids]) => (
            <section key={title} className="p-2">
              <h3 className="mb-2 px-3 pt-2 text-[11px] font-bold uppercase tracking-widest text-ink-muted">{title}</h3>
              {ids.map(id => (
                <button key={id} type="button" aria-current={active === id ? "page" : undefined}
                  className="block min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-ink hover:bg-background aria-[current=page]:bg-blue-50 aria-[current=page]:text-blue-700 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-200"
                  onClick={() => choose(id)}>{labels[id]}</button>
              ))}
            </section>
          ))}
        </div>
      )}
    </nav>
  );
}
