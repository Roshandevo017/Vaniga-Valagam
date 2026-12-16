"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { getCustomerFirebaseAuth } from "@/lib/firebase/auth";
import { LogoutConfirmationDialog } from "@/components/ui/LogoutConfirmationDialog";
import { useStore } from "./RetailContext";

export function CustomerAccountView({ section = "overview" }) {
  const { shop, account, url, money } = useStore();
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [returnsData, setReturnsData] = useState(null);
  const [returnOrderId, setReturnOrderId] = useState("");
  const [returnReason, setReturnReason] = useState("Damaged or defective item");
  const [returnNotes, setReturnNotes] = useState("");
  const [notifications, setNotifications] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!account.signedIn) {
      router.replace("/customer/login?next=" + encodeURIComponent(url("/account")));
      return;
    }
    if (section === "overview" || section === "addresses") {
      setBusy(true);
      fetch(`/api/v1/public/shop/${shop.slug}/account`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.customer) setProfile(data.customer);
        })
        .finally(() => setBusy(false));
    } else if (section === "returns") {
      setBusy(true);
      fetch(`/api/v1/public/shop/${shop.slug}/returns`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.ok) {
            setReturnsData(data);
            if (data.eligibleOrders?.[0]) setReturnOrderId(data.eligibleOrders[0].id);
          }
        })
        .finally(() => setBusy(false));
    } else if (section === "notifications") {
      setBusy(true);
      fetch(`/api/v1/public/shop/${shop.slug}/notifications`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.ok) setNotifications(data.notifications || []);
        })
        .finally(() => setBusy(false));
    }
  }, [account.signedIn, section, shop.slug, router, url]);

  async function submitReturn(e) {
    e.preventDefault();
    const order = returnsData?.eligibleOrders?.find((o) => o.id === returnOrderId);
    if (!order || !order.items?.length) {
      setError("No eligible items found for this order.");
      return;
    }
    const items = order.items
      .filter((i) => i.quantity - i.quantityReturned > 0)
      .map((i) => ({ id: i.id, quantity: i.quantity - i.quantityReturned }));
    if (!items.length) {
      setError("All items in this order have already been returned.");
      return;
    }
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/returns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saleId: order.id,
          reason: `${returnReason}${returnNotes ? ` - ${returnNotes}` : ""}`.slice(0, 255),
          items,
          idempotencyKey: `ret-${order.id.slice(0, 8)}-${Date.now()}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to submit return.");
      setMessage("Return request submitted.");
      setReturnNotes("");
      const refreshed = await fetch(`/api/v1/public/shop/${shop.slug}/returns`).then((r) => r.json());
      if (refreshed?.ok) setReturnsData(refreshed);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function markNotificationRead(id) {
    await fetch(`/api/v1/public/shop/${shop.slug}/notifications`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setNotifications((prev) =>
      (prev || []).map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  }

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/account`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to save changes.");
      setProfile(data.customer);
      setMessage("Saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const [logoutOpen, setLogoutOpen] = useState(false);

  async function handleLogout() {
    try {
      await signOut(getCustomerFirebaseAuth()).catch(() => null);
      const res = await fetch("/api/v1/customer-auth/logout", { method: "POST" });
      if (!res.ok) {
        return { ok: false, error: "Unable to sign out right now. Please try again." };
      }
      setLogoutOpen(false);
      window.location.assign(url());
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while signing out. Please try again." };
    }
  }

  if (!account.signedIn) return null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--ink)]">My Account</h1>
          <p className="text-sm text-[var(--body)]">{shop.shopName}</p>
        </div>
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--tint)]"
        >
          Sign out
        </button>
        <LogoutConfirmationDialog
          open={logoutOpen}
          onCancel={() => setLogoutOpen(false)}
          onConfirm={handleLogout}
        />
      </div>

      <nav className="mt-4 flex flex-wrap gap-2">
        <Link
          href={url("/account")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            section === "overview"
              ? "bg-[var(--brand)] text-white"
              : "border border-[var(--line)] text-[var(--ink)]"
          }`}
        >
          Profile
        </Link>
        <Link
          href={url("/account/orders")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            section === "orders"
              ? "bg-[var(--brand)] text-white"
              : "border border-[var(--line)] text-[var(--ink)]"
          }`}
        >
          My Orders ({account.orders?.length || 0})
        </Link>
        <Link
          href={url("/account/addresses")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            section === "addresses"
              ? "bg-[var(--brand)] text-white"
              : "border border-[var(--line)] text-[var(--ink)]"
          }`}
        >
          Addresses
        </Link>
        <Link
          href={url("/account/returns")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            section === "returns"
              ? "bg-[var(--brand)] text-white"
              : "border border-[var(--line)] text-[var(--ink)]"
          }`}
        >
          Returns &amp; Refunds
        </Link>
        <Link
          href={url("/account/notifications")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            section === "notifications"
              ? "bg-[var(--brand)] text-white"
              : "border border-[var(--line)] text-[var(--ink)]"
          }`}
        >
          Notifications
        </Link>
        <Link
          href="/customer/forgot-password"
          className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]"
        >
          Security
        </Link>
      </nav>

      <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--color-surface)] p-6">
        {section === "returns" ? (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                Request a Return
              </h2>
              {busy && !returnsData ? (
                <p className="mt-2 text-sm text-[var(--body)]">Loading...</p>
              ) : !returnsData?.eligibleOrders?.length ? (
                <p className="mt-2 text-sm text-[var(--body)]">
                  No delivered orders are currently within the {returnsData?.returnWindowDays || 7}-day return window.
                </p>
              ) : (
                <form onSubmit={submitReturn} className="mt-3 space-y-3">
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Select Eligible Order
                    <select
                      value={returnOrderId}
                      onChange={(e) => setReturnOrderId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                    >
                      {returnsData.eligibleOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          Order #{o.invoiceNumber} · {money(o.totalAmount)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Return Reason
                    <select
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                    >
                      <option>Damaged or defective item</option>
                      <option>Wrong item received</option>
                      <option>Item not as described</option>
                      <option>No longer needed</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Additional Details
                    <textarea
                      value={returnNotes}
                      onChange={(e) => setReturnNotes(e.target.value)}
                      maxLength={200}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                    />
                  </label>
                  {message && <p className="text-xs font-medium text-emerald-700">{message}</p>}
                  {error && <p className="text-xs font-medium text-red-700">{error}</p>}
                  <button type="submit" disabled={busy} className="action">
                    {busy ? "Submitting..." : "Submit Return Request"}
                  </button>
                </form>
              )}
            </div>
            <div className="border-t border-[var(--line)] pt-4">
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Return History
              </h3>
              {!returnsData?.returns?.length ? (
                <p className="mt-2 text-sm text-[var(--body)]">No return requests yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {returnsData.returns.map((r) => (
                    <article
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] p-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink)]">
                          Order #{r.saleOrder?.invoiceNumber} · {r.refundStatus}
                        </p>
                        <p className="text-xs text-[var(--body)]">{r.reason}</p>
                      </div>
                      <p className="font-bold text-[var(--ink)]">
                        {money(r.refundAmount)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : section === "notifications" ? (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              Notifications
            </h2>
            {busy && !notifications ? (
              <p className="text-sm text-[var(--body)]">Loading...</p>
            ) : !notifications?.length ? (
              <p className="text-sm text-[var(--body)]">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <article
                  key={n.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] p-3 ${
                    n.isRead ? "opacity-70" : ""
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      {n.title}
                    </p>
                    <p className="text-xs text-[var(--body)]">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="rounded border border-[var(--line)] px-2 py-1 text-xs font-semibold"
                    >
                      Mark read
                    </button>
                  )}
                </article>
              ))
            )}
          </div>
        ) : section === "orders" ? (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[var(--ink)]">My Orders</h2>
            {!account.orders?.length ? (
              <p className="text-sm text-[var(--body)]">
                You have not placed any orders yet.{" "}
                <Link href={url()} className="text-[var(--brand)] underline">
                  Start shopping
                </Link>
              </p>
            ) : (
              account.orders.map((o) => (
                <article
                  key={o.invoiceNumber}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] p-4"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink)]">
                      Order #{o.invoiceNumber}
                    </p>
                    <p className="text-xs text-[var(--body)]">
                      Status: {o.fulfillmentStatus || o.status}
                    </p>
                  </div>
                  <p className="font-bold text-[var(--ink)]">
                    {money(o.totalAmount)}
                  </p>
                </article>
              ))
            )}
          </div>
        ) : (
          <form onSubmit={saveProfile} className="space-y-4">
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              {section === "addresses" ? "Delivery Address" : "Profile Details"}
            </h2>
            {busy && !profile ? (
              <p className="text-sm text-[var(--body)]">Loading...</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {section === "overview" && (
                  <>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Full Name
                      <input
                        required
                        value={profile?.fullName || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, fullName: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Email
                      <input
                        disabled
                        value={profile?.email || ""}
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm opacity-70"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Phone
                      <input
                        value={profile?.phone || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, phone: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                  </>
                )}
                {section === "addresses" && (
                  <>
                    <label className="block text-xs font-semibold text-[var(--ink)] sm:col-span-2">
                      Address Line 1
                      <input
                        value={profile?.addressLine1 || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, addressLine1: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)] sm:col-span-2">
                      Address Line 2
                      <input
                        value={profile?.addressLine2 || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, addressLine2: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      City
                      <input
                        value={profile?.city || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, city: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      State
                      <input
                        value={profile?.state || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, state: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Postal Code
                      <input
                        value={profile?.postalCode || ""}
                        onChange={(e) =>
                          setProfile({ ...profile, postalCode: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--ink)]">
                      Country
                      <input
                        value={profile?.country || "India"}
                        onChange={(e) =>
                          setProfile({ ...profile, country: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] px-3 py-2 text-sm"
                      />
                    </label>
                  </>
                )}
              </div>
            )}
            {message && (
              <p className="text-xs font-medium text-emerald-700">{message}</p>
            )}
            {error && (
              <p className="text-xs font-medium text-red-700">{error}</p>
            )}
            <button type="submit" disabled={busy} className="action">
              {busy ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
