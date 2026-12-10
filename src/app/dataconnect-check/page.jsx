"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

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
    <div className="min-h-screen bg-surface-muted py-14">
      <Container>
        <div className="mx-auto max-w-2xl rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="aqua">Firebase Data Connect Check</Badge>
            <Link
              href="/"
              className="text-xs font-semibold text-ink-muted hover:text-brand-700"
            >
              &larr; Home
            </Link>
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
            Local PostgreSQL / Data Connect Query Test
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Executes the generated <code className="font-mono text-xs">getBusinessBySlug</code>{" "}
            query via Next.js Route Handler against the local Data Connect emulator.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              aria-label="Business slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="Enter business slug (e.g. test-retail-alpha)"
              className="flex-1 rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-600 focus:outline-2 focus:outline-brand-600/25"
            />
            <Button type="submit" variant="primary" size="md">
              {loading ? "Querying..." : "Run Query"}
            </Button>
          </form>

          <div className="mt-6">
            {loading ? (
              <div
                role="status"
                className="rounded-2xl border border-border bg-surface-muted p-4 text-sm font-medium text-ink-muted"
              >
                Loading Data Connect query result...
              </div>
            ) : error ? (
              <div
                role="alert"
                className="rounded-2xl border border-coral-100 bg-coral-50 p-4 text-sm font-semibold text-coral-600"
              >
                {error}
              </div>
            ) : result ? (
              <div className="rounded-2xl border border-emerald-200 bg-success-50/70 p-4">
                <p className="text-xs font-bold tracking-wider text-success-600 uppercase">
                  Connected &middot; Query Succeeded
                </p>
                {result.business ? (
                  <pre className="mt-3 overflow-x-auto rounded-xl bg-surface p-3.5 font-mono text-xs text-ink border border-border">
                    {JSON.stringify(result.business, null, 2)}
                  </pre>
                ) : (
                  <p className="mt-2 text-sm text-ink-muted">
                    Query executed cleanly, but no business matched slug &ldquo;{slug}&rdquo;.
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </Container>
    </div>
  );
}
