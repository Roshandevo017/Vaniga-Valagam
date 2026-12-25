"use client";

import dynamic from "next/dynamic";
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

function ChartLoadingPlaceholder({ height = 270 }) {
  return <Skeleton className="w-full rounded-xl" style={{ height }} />;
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

export const RevenueAreaChart = dynamic(
  () => import("./ChartsImpl").then((m) => m.RevenueAreaChart),
  { ssr: false, loading: () => <ChartLoadingPlaceholder /> }
);

export const MultiSeriesBarChart = dynamic(
  () => import("./ChartsImpl").then((m) => m.MultiSeriesBarChart),
  { ssr: false, loading: () => <ChartLoadingPlaceholder /> }
);

export const TrendLineChart = dynamic(
  () => import("./ChartsImpl").then((m) => m.TrendLineChart),
  { ssr: false, loading: () => <ChartLoadingPlaceholder /> }
);

export const HorizontalMetricBarChart = dynamic(
  () => import("./ChartsImpl").then((m) => m.HorizontalMetricBarChart),
  { ssr: false, loading: () => <ChartLoadingPlaceholder /> }
);

export const CategoryDonutChart = dynamic(
  () => import("./ChartsImpl").then((m) => m.CategoryDonutChart),
  { ssr: false, loading: () => <ChartLoadingPlaceholder /> }
);
