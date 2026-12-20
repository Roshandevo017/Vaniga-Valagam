"use client";

export function formatMoney(val, currency = "INR") {
  const num = Number(val || 0);
  const code = String(currency || "INR").toUpperCase();
  const prefix = code === "INR" ? "₹" : `${code} `;
  return `${prefix}${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateShort(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeShort(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function exportCsvFile(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminKpiCard({ label, value, subtitle, tone = "default", icon: Icon }) {
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "danger"
      ? "text-danger"
      : tone === "warning"
      ? "text-warning"
      : tone === "primary"
      ? "text-primary"
      : "text-ink";

  return (
    <div className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
          {label}
        </span>
        {Icon ? <Icon className={`size-4 shrink-0 ${toneClass}`} aria-hidden="true" /> : null}
      </div>
      <p className={`font-display mt-2 truncate text-2xl font-bold tabular-nums ${toneClass}`}>
        {value}
      </p>
      {subtitle ? <p className="mt-1 truncate text-[11px] text-ink-muted">{subtitle}</p> : null}
    </div>
  );
}

export function AdminTableShell({ children }) {
  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div className="w-full overflow-x-auto">{children}</div>
    </div>
  );
}

export function AdminPageFrame({ children }) {
  return <div className="min-w-0 max-w-full space-y-6">{children}</div>;
}
