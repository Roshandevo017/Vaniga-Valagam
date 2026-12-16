"use client";

import { useEffect, useId, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { Skeleton } from "@/components/ui/LoadingState";
import { EmptyState } from "@/components/ui/EmptyState";

export const CHART_PALETTE = [
  "#236B50", // Primary Emerald
  "#A7BDAA", // Muted Sage
  "#E5A64B", // Amber
  "#78866B", // Muted Olive
  "#B96B4D", // Terracotta
  "#18231E", // Charcoal Forest
  "#707A72", // Neutral Grey
];

function useChartMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

function formatCompactAxis(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return String(val ?? "");
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n * 100) / 100);
}

function CustomTooltip({ active, payload, label, valueFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="vv-glass-porcelain rounded-xl px-3.5 py-2.5 text-xs">
      {label !== undefined && label !== null && label !== "" ? (
        <div className="mb-1.5 font-display font-bold text-ink">{label}</div>
      ) : null}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.dataKey || entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-muted">
              <span
                className="inline-block size-2.5 rounded-sm"
                style={{ backgroundColor: entry.color || CHART_PALETTE[idx % CHART_PALETTE.length] }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-ink tabular-nums">
              {valueFormatter ? valueFormatter(entry.value, entry.name) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  action,
  loading = false,
  empty = false,
  emptyTitle = "No analytics data yet",
  emptyDescription = "Data will appear here once transactions are recorded for the selected filters.",
  height = 270,
  className = "",
  children,
}) {
  return (
    <div className={`min-w-0 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold tracking-tight text-ink">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      {loading ? (
        <Skeleton className="w-full rounded-xl" style={{ height }} />
      ) : empty ? (
        <EmptyState
          icon={BarChart3}
          title={emptyTitle}
          description={emptyDescription}
          className="py-8"
        />
      ) : (
        <div className="min-w-0 w-full" style={{ height }}>
          {children}
        </div>
      )}
    </div>
  );
}

export function RevenueAreaChart({
  data = [],
  xKey = "label",
  series = [{ key: "value", name: "Revenue", color: "#236B50" }],
  valueFormatter,
  height = 270,
}) {
  const mounted = useChartMounted();
  const uid = useId().replace(/:/g, "");

  if (!mounted) {
    return <Skeleton className="w-full rounded-xl" style={{ height }} />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
        <defs>
          {series.map((s, idx) => {
            const color = s.color || CHART_PALETTE[idx % CHART_PALETTE.length];
            return (
              <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.26} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            );
          })}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatCompactAxis}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip valueFormatter={valueFormatter} />} />
        {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 12 }} /> : null}
        {series.map((s, idx) => {
          const color = s.color || CHART_PALETTE[idx % CHART_PALETTE.length];
          return (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={color}
              strokeWidth={2.4}
              animationDuration={600}
              fill={`url(#${uid}-${s.key})`}
              activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--color-surface)" }}
            />
          );
        })}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function MultiSeriesBarChart({
  data = [],
  xKey = "label",
  series = [{ key: "value", name: "Total", color: "#236B50" }],
  stacked = false,
  valueFormatter,
  height = 270,
}) {
  const mounted = useChartMounted();
  if (!mounted) {
    return <Skeleton className="w-full rounded-xl" style={{ height }} />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatCompactAxis}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip valueFormatter={valueFormatter} />} />
        {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 12 }} /> : null}
        {series.map((s, idx) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.name}
            stackId={stacked ? "stack" : undefined}
            fill={s.color || CHART_PALETTE[idx % CHART_PALETTE.length]}
            radius={stacked ? [0, 0, 0, 0] : [6, 6, 0, 0]}
            animationDuration={600}
            maxBarSize={38}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendLineChart({
  data = [],
  xKey = "label",
  series = [{ key: "value", name: "Trend", color: "#236B50" }],
  valueFormatter,
  height = 270,
}) {
  const mounted = useChartMounted();
  if (!mounted) {
    return <Skeleton className="w-full rounded-xl" style={{ height }} />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={formatCompactAxis}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip valueFormatter={valueFormatter} />} />
        {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 12 }} /> : null}
        {series.map((s, idx) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color || CHART_PALETTE[idx % CHART_PALETTE.length]}
            strokeWidth={2.5}
            animationDuration={600}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function HorizontalMetricBarChart({
  data = [],
  nameKey = "name",
  valueKey = "value",
  seriesName = "Amount",
  color = "#236B50",
  valueFormatter,
  height = 270,
}) {
  const mounted = useChartMounted();
  if (!mounted) {
    return <Skeleton className="w-full rounded-xl" style={{ height }} />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={formatCompactAxis}
          tick={{ fontSize: 11, fill: "var(--color-ink-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey={nameKey}
          width={110}
          tick={{ fontSize: 11, fill: "var(--color-ink)" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip valueFormatter={valueFormatter} />} />
        <Bar
          dataKey={valueKey}
          name={seriesName}
          fill={color}
          radius={[0, 6, 6, 0]}
          animationDuration={600}
          maxBarSize={24}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryDonutChart({
  data = [],
  nameKey = "name",
  valueKey = "value",
  valueFormatter,
  height = 270,
}) {
  const mounted = useChartMounted();
  if (!mounted) {
    return <Skeleton className="w-full rounded-xl" style={{ height }} />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey={valueKey}
          nameKey={nameKey}
          cx="50%"
          cy="46%"
          innerRadius={56}
          outerRadius={88}
          paddingAngle={3}
          animationDuration={600}
          stroke="var(--color-surface)"
          strokeWidth={2}
        >
          {data.map((_, idx) => (
            <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip valueFormatter={valueFormatter} />} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
