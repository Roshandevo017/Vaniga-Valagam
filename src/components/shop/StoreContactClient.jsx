"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "./RetailContext";

export default function StoreContactClient() {
  const { shop, url } = useStore();
  const c = shop.contact || {};
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "General Enquiry",
    message: "",
  });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.error || "Unable to submit enquiry.");
      }
      setSent(true);
      setForm({
        name: "",
        email: "",
        phone: "",
        subject: "General Enquiry",
        message: "",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--ink)]">
        Contact &amp; Support — {shop.shopName}
      </h1>
      <p className="mt-1 text-sm text-[var(--body)]">
        Have a question about a product or an existing order? Reach out to us below.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--color-surface)] p-6">
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            Store Contact Details
          </h2>
          {c.phone && (
            <p className="text-sm">
              <strong>Phone:</strong>{" "}
              <a href={`tel:${c.phone}`} className="text-[var(--brand)] underline">
                {c.phone}
              </a>
            </p>
          )}
          {c.email && (
            <p className="text-sm">
              <strong>Email:</strong>{" "}
              <a href={`mailto:${c.email}`} className="text-[var(--brand)] underline">
                {c.email}
              </a>
            </p>
          )}
          {c.whatsapp && (
            <p className="text-sm">
              <strong>WhatsApp:</strong>{" "}
              <a
                href={`https://wa.me/${c.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--brand)] underline"
              >
                Chat on WhatsApp
              </a>
            </p>
          )}
          {c.address && (
            <p className="text-sm">
              <strong>Address:</strong> {c.address}
            </p>
          )}
          {c.hours && (
            <p className="text-sm">
              <strong>Hours:</strong> {c.hours}
            </p>
          )}
          <div className="pt-2">
            <Link href={url("/pages/faq")} className="text-xs font-semibold text-[var(--brand)] underline">
              View Frequently Asked Questions (FAQ) →
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--color-surface)] p-6"
        >
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            Send an Enquiry
          </h2>
          <label className="block text-xs font-semibold text-[var(--ink)]">
            Your Name
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-[var(--ink)]">
            Email
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-[var(--ink)]">
            Phone (optional)
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-[var(--ink)]">
            Topic
            <select
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
            >
              <option>General Enquiry</option>
              <option>Product Enquiry</option>
              <option>Order Support</option>
              <option>Returns &amp; Refunds</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-[var(--ink)]">
            Message
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
            />
          </label>
          {sent && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              Thank you! Your enquiry has been submitted.
            </p>
          )}
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="action w-full justify-center">
            {busy ? "Sending..." : "Submit Enquiry"}
          </button>
        </form>
      </div>
    </div>
  );
}
