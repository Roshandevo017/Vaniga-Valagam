"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PublicFrame } from "@/components/storefront/PublicFrame";
import { Activity, ArrowLeft, Database, RefreshCw } from "lucide-react";

export default function DataConnectCheckPage() {
  const [slug, setSlug] = useState("test-retail-alpha");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const runQuery = async (targetSlug) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/v1/health?slug=${encodeURIComponent(targetSlug)}`,
        { cache: "no-store" }
      );
      const json = await res.json();

      if (!res.ok || !json.success) {
        setResult(null);
        setError(json?.error?.message || "Failed to reach Firebase Data Connect.");
        return;
      }

      setResult(json.data);
    } catch {
      setResult(null);
      setError("Network error while querying Next.js Data Connect endpoint.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runQuery("test-retail-alpha");
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    runQuery(slug);
  };

  return (
    <PublicFrame>
      <div className="mx-auto w-full max-w-2xl rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="emerald">
            <Database className="size-3.5" aria-hidden="true" />
            Firebase Data Connect Diagnostics
          </Badge>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>

        <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Data Connect Query Health Check
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Executes the generated <code className="rounded bg-porcelain px-1.5 py-0.5 font-mono text-xs">getBusinessBySlug</code>{" "}
          query via Next.js Route Handler.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            aria-label="Business slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Enter business slug (e.g. test-retail-alpha)"
            className="min-h-11 flex-1 px-3.5 py-2.5 text-sm"
          />
          <Button type="submit" loading={loading} size="md">
            <RefreshCw className="size-4" aria-hidden="true" />
            Run Query
          </Button>
        </form>

        <div className="mt-6 rounded-2xl border border-border bg-porcelain p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
            <Activity className="size-3.5 text-primary" aria-hidden="true" />
            Query Response
          </div>
          {loading ? (
            <p className="mt-3 text-xs text-ink-muted">Executing health query...</p>
          ) : error ? (
            <p role="alert" className="mt-3 rounded-lg bg-danger-50 p-3 text-xs font-medium text-danger">
              {error}
            </p>
          ) : (
            <pre className="mt-3 max-h-80 overflow-auto rounded-lg border border-border bg-surface p-3 font-mono text-xs text-ink">
              {JSON.stringify(result, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </PublicFrame>
  );
}
