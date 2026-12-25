"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useStore } from "./RetailContext";

const LogoutConfirmationDialog = dynamic(
  () => import("@/components/ui/LogoutConfirmationDialog").then((m) => m.LogoutConfirmationDialog),
  { ssr: false }
);
const PickupQrCode = dynamic(
  () => import("./PickupQrCode").then((m) => m.PickupQrCode),
  { ssr: false }
);

const RESERVATION_POLL_INTERVAL_MS = 15_000;
const ACTIVE_RESERVATION_STATUSES = ["PENDING", "CONFIRMED", "READY_FOR_VISIT"];
const RESERVATION_STATUS_LABELS = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  READY_FOR_VISIT: "Ready for Visit",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};
const RESERVATION_STATUS_TONES = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  CONFIRMED: "border-sky-200 bg-sky-50 text-sky-800",
  READY_FOR_VISIT: "border-emerald-200 bg-emerald-50 text-emerald-800",
  COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-700",
  EXPIRED: "border-rose-200 bg-rose-50 text-rose-700",
};

export function CustomerAccountView({ section = "overview" }) {
  const { shop, account, url, money } = useStore();
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [editingAddress, setEditingAddress] = useState(null);
  const [addressForm, setAddressForm] = useState({
    label: "Home",
    addressType: "HOME",
    fullName: "",
    phone: "",
    alternatePhone: "",
    houseNumber: "",
    street: "",
    area: "",
    landmark: "",
    line1: "",
    line2: "",
    city: "",
    district: "",
    state: "",
    postalCode: "",
    country: "India",
    isDefault: false,
  });
  const [returnsData, setReturnsData] = useState(null);
  const [returnOrderId, setReturnOrderId] = useState("");
  const [returnReason, setReturnReason] = useState("Damaged or defective item");
  const [returnNotes, setReturnNotes] = useState("");
  const [notifications, setNotifications] = useState(null);
  const [reservationsData, setReservationsData] = useState(null);
  const [reservationsRefreshing, setReservationsRefreshing] = useState(false);
  const [reservationsLastUpdated, setReservationsLastUpdated] = useState(null);
  const reservationsInFlightRef = useRef(false);
  const reservationsMountedRef = useRef(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    reservationsMountedRef.current = true;
    return () => {
      reservationsMountedRef.current = false;
    };
  }, []);

  const fetchReservations = useCallback(
    async ({ silent = false } = {}) => {
      if (!account.signedIn || reservationsInFlightRef.current) return;
      reservationsInFlightRef.current = true;
      if (silent) {
        setReservationsRefreshing(true);
      } else {
        setBusy(true);
        setError("");
      }
      try {
        const res = await fetch(`/api/v1/public/shop/${shop.slug}/reservations`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (!silent && reservationsMountedRef.current) {
            setError("Unable to refresh reservations right now. Please try again.");
          }
          return;
        }
        const json = await res.json().catch(() => null);
        if (json?.success && reservationsMountedRef.current) {
          setReservationsData(json.data);
          setReservationsLastUpdated(new Date());
        }
      } catch {
        // Handle network errors gracefully; background polling will retry on next tick
        if (!silent && reservationsMountedRef.current) {
          setError("Network error while loading reservations. Please try again.");
        }
      } finally {
        reservationsInFlightRef.current = false;
        if (reservationsMountedRef.current) {
          if (silent) setReservationsRefreshing(false);
          else setBusy(false);
        }
      }
    },
    [account.signedIn, shop.slug]
  );

  const hasActiveReservations = useMemo(
    () =>
      Boolean(
        reservationsData?.reservations?.some((r) =>
          ACTIVE_RESERVATION_STATUSES.includes(r.status)
        )
      ),
    [reservationsData?.reservations]
  );

  useEffect(() => {
    if (section !== "reservations" || !account.signedIn || !hasActiveReservations) {
      return;
    }

    let timerId = null;

    const stopPolling = () => {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
    };

    const startPolling = () => {
      stopPolling();
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      timerId = setInterval(() => {
        if (typeof document !== "undefined" && document.visibilityState === "hidden") {
          stopPolling();
          return;
        }
        fetchReservations({ silent: true });
      }, RESERVATION_POLL_INTERVAL_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        stopPolling();
      } else {
        fetchReservations({ silent: true });
        startPolling();
      }
    };

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [section, account.signedIn, hasActiveReservations, fetchReservations]);

  useEffect(() => {
    if (!account.signedIn) {
      router.replace("/customer/login?next=" + encodeURIComponent(url("/account")));
      return;
    }

    // Re-validate session when restored via browser Back button (bfcache)
    const verifySession = () => {
      fetch("/api/v1/customer-auth/session", { cache: "no-store" })
        .then((r) => {
          if (!r.ok) {
            router.replace("/customer/login?next=" + encodeURIComponent(url("/account")));
          }
        })
        .catch(() => null);
    };
    const handlePageShow = (event) => {
      if (event.persisted) verifySession();
    };
    window.addEventListener("pageshow", handlePageShow);

    if (section === "overview") {
      setBusy(true);
      fetch(`/api/v1/public/shop/${shop.slug}/account`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.customer) setProfile(data.customer);
        })
        .finally(() => setBusy(false));
    } else if (section === "addresses") {
      setBusy(true);
      Promise.all([
        fetch(`/api/v1/public/shop/${shop.slug}/addresses`).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/v1/public/shop/${shop.slug}/account`).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([addrData, acctData]) => {
          if (Array.isArray(addrData?.addresses)) setAddresses(addrData.addresses);
          if (acctData?.customer) setProfile(acctData.customer);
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
    } else if (section === "reservations") {
      fetchReservations({ silent: false });
    }
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [account.signedIn, section, shop.slug, router, url, fetchReservations]);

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

  function openNewAddress() {
    setMessage("");
    setError("");
    setEditingAddress({ isNew: true });
    setAddressForm({
      label: "Home",
      addressType: "HOME",
      fullName: profile?.fullName || "",
      phone: profile?.phone || "",
      alternatePhone: "",
      houseNumber: "",
      street: "",
      area: "",
      landmark: "",
      line1: "",
      line2: "",
      city: "",
      district: "",
      state: "",
      postalCode: "",
      country: "India",
      isDefault: addresses.length === 0,
    });
  }

  function openEditAddress(addr) {
    setMessage("");
    setError("");
    setEditingAddress(addr);
    setAddressForm({
      id: addr.id,
      label: addr.label || "Home",
      addressType: addr.addressType || "HOME",
      fullName: addr.fullName || "",
      phone: addr.phone || "",
      alternatePhone: addr.alternatePhone || "",
      houseNumber: addr.houseNumber || "",
      street: addr.street || "",
      area: addr.area || "",
      landmark: addr.landmark || "",
      line1: addr.line1 || "",
      line2: addr.line2 || "",
      city: addr.city || "",
      district: addr.district || "",
      state: addr.state || "",
      postalCode: addr.postalCode || "",
      country: addr.country || "India",
      isDefault: Boolean(addr.isDefault),
    });
  }

  async function saveAddress(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const isNew = !editingAddress || editingAddress.isNew;
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/addresses`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addressForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to save address.");
      setAddresses(data.addresses || []);
      setEditingAddress(null);
      setMessage(isNew ? "Address added." : "Address updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function setDefaultAddress(id) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/addresses`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SET_DEFAULT", id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to update default address.");
      setAddresses(data.addresses || []);
      setMessage("Default delivery address updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAddress(id) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/addresses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to delete address.");
      setAddresses(data.addresses || []);
      setMessage("Address removed.");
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

  async function cancelReservation(id) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(
        `/api/v1/public/shop/${encodeURIComponent(shop.slug)}/reservations/${encodeURIComponent(id)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Cancelled by customer" }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Unable to cancel reservation.");
      }
      setMessage("Reservation cancelled and branch stock released.");
      await fetchReservations({ silent: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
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

  function openNewAddress() {
    setMessage("");
    setError("");
    setEditingAddress({ isNew: true });
    setAddressForm({
      label: "Home",
      addressType: "HOME",
      fullName: profile?.fullName || "",
      phone: profile?.phone || "",
      alternatePhone: "",
      houseNumber: "",
      street: "",
      area: "",
      landmark: "",
      line1: "",
      line2: "",
      city: "",
      district: "",
      state: "",
      postalCode: "",
      country: "India",
      isDefault: addresses.length === 0,
    });
  }

  function openEditAddress(addr) {
    setMessage("");
    setError("");
    setEditingAddress(addr);
    setAddressForm({
      id: addr.id,
      label: addr.label || "Home",
      addressType: addr.addressType || "HOME",
      fullName: addr.fullName || "",
      phone: addr.phone || "",
      alternatePhone: addr.alternatePhone || "",
      houseNumber: addr.houseNumber || "",
      street: addr.street || "",
      area: addr.area || "",
      landmark: addr.landmark || "",
      line1: addr.line1 || "",
      line2: addr.line2 || "",
      city: addr.city || "",
      district: addr.district || "",
      state: addr.state || "",
      postalCode: addr.postalCode || "",
      country: addr.country || "India",
      isDefault: Boolean(addr.isDefault),
    });
  }

  async function saveAddress(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const isNew = !editingAddress || editingAddress.isNew;
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/addresses`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addressForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to save address.");
      setAddresses(data.addresses || []);
      setEditingAddress(null);
      setMessage(isNew ? "Address added." : "Address updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function setDefaultAddress(id) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/addresses`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SET_DEFAULT", id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to update default address.");
      setAddresses(data.addresses || []);
      setMessage("Default delivery address updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAddress(id) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/v1/public/shop/${shop.slug}/addresses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to delete address.");
      setAddresses(data.addresses || []);
      setMessage("Address removed.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const [logoutOpen, setLogoutOpen] = useState(false);

  async function handleLogout() {
    try {
      const [{ signOut }, { getCustomerFirebaseAuth }] = await Promise.all([
        import("firebase/auth"),
        import("@/lib/firebase/auth"),
      ]);
      await signOut(getCustomerFirebaseAuth()).catch(() => null);
      const res = await fetch("/api/v1/customer-auth/logout", { method: "POST" });
      if (!res.ok) {
        return { ok: false, error: "Unable to sign out right now. Please try again." };
      }
      setLogoutOpen(false);
      window.location.replace(url());
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while signing out. Please try again." };
    }
  }

  if (!account.signedIn) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand)]">
            {shop.shopName}
          </span>
          <h1 className="font-display mt-0.5 text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
            My Account
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--tint)]"
        >
          Sign out
        </button>
        {logoutOpen ? (
          <LogoutConfirmationDialog
            open={logoutOpen}
            confirmLabel="Yes, Logout"
            onCancel={() => setLogoutOpen(false)}
            onConfirm={handleLogout}
          />
        ) : null}
      </div>

      <nav aria-label="Account sections" className="mt-5 flex flex-wrap gap-2">
        <Link
          href={url("/account")}
          className={`rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-semibold transition ${
            section === "overview"
              ? "bg-[var(--brand)] text-white shadow-card"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--tint)]"
          }`}
        >
          Profile
        </Link>
        <Link
          href={url("/account/orders")}
          className={`rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-semibold transition ${
            section === "orders"
              ? "bg-[var(--brand)] text-white shadow-card"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--tint)]"
          }`}
        >
          My Orders ({account.orders?.length || 0})
        </Link>
        <Link
          href={url("/account/reservations")}
          className={`rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-semibold transition ${
            section === "reservations"
              ? "bg-[var(--brand)] text-white shadow-card"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--tint)]"
          }`}
        >
          Store Reservations
        </Link>
        <Link
          href={url("/account/addresses")}
          className={`rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-semibold transition ${
            section === "addresses"
              ? "bg-[var(--brand)] text-white shadow-card"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--tint)]"
          }`}
        >
          Delivery Address
        </Link>
        <Link
          href={url("/account/returns")}
          className={`rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-semibold transition ${
            section === "returns"
              ? "bg-[var(--brand)] text-white shadow-card"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--tint)]"
          }`}
        >
          Returns &amp; Refunds
        </Link>
        <Link
          href={url("/account/notifications")}
          className={`rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-semibold transition ${
            section === "notifications"
              ? "bg-[var(--brand)] text-white shadow-card"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--tint)]"
          }`}
        >
          Notifications
        </Link>
        <Link
          href="/customer/forgot-password"
          className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--tint)]"
        >
          Security
        </Link>
      </nav>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-card sm:p-6">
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
        ) : section === "reservations" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[var(--ink)]">
                  My Store Pickup Reservations
                </h2>
                <p className="mt-0.5 text-xs text-[var(--body)]">
                  In-store pickup only — visit the selected physical branch with your Reservation ID &amp; OTP to complete payment and collect.
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--body)]">
                  {reservationsLastUpdated && (
                    <span>
                      Last updated:{" "}
                      <strong>{reservationsLastUpdated.toLocaleTimeString("en-IN")}</strong>
                    </span>
                  )}
                  {hasActiveReservations && (
                    <span>Auto-refreshing every 15s while visible</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={reservationsRefreshing || busy}
                onClick={() => fetchReservations({ silent: true })}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--tint)] disabled:opacity-60"
              >
                <RefreshCw
                  className={`size-3.5 ${reservationsRefreshing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>{reservationsRefreshing ? "Refreshing..." : "Refresh"}</span>
              </button>
            </div>
            {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{message}</p>}
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
            {busy && !reservationsData ? (
              <p className="text-sm text-[var(--body)]">Loading reservations...</p>
            ) : !reservationsData?.reservations?.length ? (
              <p className="text-sm text-[var(--body)]">
                You have no store pickup reservations yet.{" "}
                <Link href={url()} className="text-[var(--brand)] underline">
                  Browse products
                </Link>
              </p>
            ) : (
              <div className="space-y-3">
                {reservationsData.reservations.map((r) => {
                  const isActive = ACTIVE_RESERVATION_STATUSES.includes(r.status);
                  const canCancel = isActive && reservationsData?.settings?.allowCustomerCancellation !== false;
                  const statusLabel = RESERVATION_STATUS_LABELS[r.status] || r.status;
                  const statusTone =
                    RESERVATION_STATUS_TONES[r.status] ||
                    "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]";
                  return (
                    <article
                      key={r.id}
                      className="rounded-xl border border-[var(--line)] bg-[var(--wash)] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-bold text-[var(--ink)]">
                            {r.reservationCode}
                          </p>
                          <p className="text-xs text-[var(--body)]">
                            Branch: <strong className="text-[var(--ink)]">{r.branchName}</strong>
                            {r.branchAddress ? ` — ${r.branchAddress}` : ""}
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusTone}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 items-start">
                        {isActive && r.qrPayload ? (
                          <PickupQrCode
                            value={r.qrPayload}
                            label={`Pickup QR code for ${r.reservationCode}`}
                            className="h-24 w-24"
                          />
                        ) : null}
                        <div className="text-xs text-[var(--body)] space-y-1 flex-1">
                          {r.items?.map((item, idx) => (
                            <div key={idx}>
                              {item.productName} × {item.quantity}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2 text-xs">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--body)]">
                          {isActive && r.otp ? (
                            <span>
                              Pickup OTP: <strong className="font-mono text-[var(--ink)]">{r.otp}</strong>
                            </span>
                          ) : null}
                          {r.expiresAt ? (
                            <span>
                              Expires: <strong>{new Date(r.expiresAt).toLocaleString("en-IN")}</strong>
                            </span>
                          ) : null}
                          {r.updatedAt ? (
                            <span>
                              Updated: <strong>{new Date(r.updatedAt).toLocaleString("en-IN")}</strong>
                            </span>
                          ) : null}
                          <span>
                            Est. Total: <strong className="text-[var(--ink)]">{money(r.totalEstimatedAmount)}</strong>
                          </span>
                        </div>
                        {canCancel ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => cancelReservation(r.id)}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                          >
                            Cancel Reservation
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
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
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--wash)] p-4 transition hover:border-[var(--line-strong)]"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-[var(--ink)]">
                      Order #{o.invoiceNumber}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[var(--body)]">
                      Status: <span className="font-semibold text-[var(--ink)]">{o.fulfillmentStatus || o.status}</span>
                    </p>
                  </div>
                  <p className="text-base font-bold text-[var(--ink)] tabular-nums">
                    {money(o.totalAmount)}
                  </p>
                </article>
              ))
            )}
          </div>
        ) : section === "addresses" ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--ink)]">Saved Address Book</h2>
                <p className="text-xs text-[var(--body)]">
                  Manage multiple delivery addresses and choose your default address for checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewAddress}
                className="rounded-[var(--radius-control)] bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white shadow-card hover:opacity-90"
              >
                + Add Address
              </button>
            </div>

            {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">{message}</p>}
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}

            {editingAddress ? (
              <form onSubmit={saveAddress} className="space-y-4 rounded-xl border border-[var(--line-strong)] bg-[var(--wash)] p-4 sm:p-5">
                <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
                  <h3 className="text-sm font-bold text-[var(--ink)]">
                    {editingAddress.isNew ? "Add New Delivery Address" : "Edit Delivery Address"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingAddress(null)}
                    className="text-xs font-semibold text-[var(--body)] hover:text-[var(--ink)]"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Address Type
                    <select
                      value={addressForm.addressType || "HOME"}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        const labelMap = { HOME: "Home", WORK: "Work", OTHER: "Other" };
                        setAddressForm((p) => ({
                          ...p,
                          addressType: nextType,
                          label: labelMap[nextType] || p.label,
                        }));
                      }}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    >
                      <option value="HOME">Home</option>
                      <option value="WORK">Work</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Address Label
                    <input
                      value={addressForm.label}
                      placeholder="Home, Office, Parents"
                      onChange={(e) => setAddressForm((p) => ({ ...p, label: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Recipient Full Name *
                    <input
                      required
                      value={addressForm.fullName}
                      onChange={(e) => setAddressForm((p) => ({ ...p, fullName: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Mobile Number *
                    <input
                      required
                      value={addressForm.phone}
                      onChange={(e) => setAddressForm((p) => ({ ...p, phone: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Alternate Mobile (Optional)
                    <input
                      value={addressForm.alternatePhone || ""}
                      onChange={(e) => setAddressForm((p) => ({ ...p, alternatePhone: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    PIN / Postal Code
                    <input
                      value={addressForm.postalCode}
                      onChange={(e) => setAddressForm((p) => ({ ...p, postalCode: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    House / Flat Number
                    <input
                      value={addressForm.houseNumber || ""}
                      onChange={(e) => setAddressForm((p) => ({ ...p, houseNumber: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Street / Road
                    <input
                      value={addressForm.street || ""}
                      onChange={(e) => setAddressForm((p) => ({ ...p, street: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Area / Locality
                    <input
                      value={addressForm.area || ""}
                      onChange={(e) => setAddressForm((p) => ({ ...p, area: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    Landmark (Optional)
                    <input
                      value={addressForm.landmark || ""}
                      onChange={(e) => setAddressForm((p) => ({ ...p, landmark: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)] sm:col-span-2">
                    Address Line 1 *
                    <input
                      required
                      value={addressForm.line1}
                      onChange={(e) => setAddressForm((p) => ({ ...p, line1: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)] sm:col-span-2">
                    Address Line 2 (Optional)
                    <input
                      value={addressForm.line2}
                      onChange={(e) => setAddressForm((p) => ({ ...p, line2: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    City *
                    <input
                      required
                      value={addressForm.city}
                      onChange={(e) => setAddressForm((p) => ({ ...p, city: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    District
                    <input
                      value={addressForm.district || ""}
                      onChange={(e) => setAddressForm((p) => ({ ...p, district: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--ink)]">
                    State *
                    <input
                      required
                      value={addressForm.state}
                      onChange={(e) => setAddressForm((p) => ({ ...p, state: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-[var(--color-control-border)] bg-[var(--surface)] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-[var(--ink)] sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={addressForm.isDefault}
                      onChange={(e) => setAddressForm((p) => ({ ...p, isDefault: e.target.checked }))}
                      className="size-4 accent-[var(--brand)]"
                    />
                    <span>Set as default delivery address</span>
                  </label>
                </div>
                <button type="submit" disabled={busy} className="action max-w-52">
                  {busy ? "Saving..." : "Save Address"}
                </button>
              </form>
            ) : null}

            {busy && addresses.length === 0 ? (
              <p className="text-sm text-[var(--body)]">Loading addresses...</p>
            ) : addresses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--wash)] p-8 text-center">
                <p className="text-sm font-semibold text-[var(--ink)]">No saved addresses yet</p>
                <p className="mt-1 text-xs text-[var(--body)]">Add a delivery address to speed up checkout.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <article
                    key={addr.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                      addr.isDefault
                        ? "border-[var(--brand)] bg-[var(--tint)]"
                        : "border-[var(--line)] bg-[var(--wash)]"
                    }`}
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[var(--ink)]">{addr.fullName}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--body)]">
                            {addr.label || "Home"}
                          </span>
                          {addr.isDefault ? (
                            <span className="rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-semibold text-white">
                              Default
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <p className="font-medium text-[var(--ink)]">{addr.phone}</p>
                      <p className="leading-relaxed text-[var(--body)]">
                        {[addr.line1, addr.line2, addr.city, addr.state, addr.postalCode, addr.country]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-2.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => openEditAddress(addr)}
                        className="text-[var(--brand)] hover:underline"
                      >
                        Edit
                      </button>
                      {!addr.isDefault ? (
                        <>
                          <span className="text-[var(--line-strong)]">·</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDefaultAddress(addr.id)}
                            className="text-[var(--ink)] hover:underline"
                          >
                            Set Default
                          </button>
                        </>
                      ) : null}
                      <span className="text-[var(--line-strong)]">·</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteAddress(addr.id)}
                        className="text-danger hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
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
