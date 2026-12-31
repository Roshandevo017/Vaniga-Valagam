"use client";

import { useEffect, useState } from "react";
import { signInWithCustomToken } from "firebase/auth";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { PhoneVerificationPanel } from "@/components/auth/PhoneVerificationPanel";
import { getCustomerFirebaseAuth, getFirebaseAuth } from "@/lib/firebase/auth";

/**
 * Reusable wrapper connecting PhoneVerificationPanel to the backend verification routes.
 * - accountType="internal" (Business Owner, Staff, Super Admin) -> POST /api/v1/auth/phone-verification
 * - accountType="customer" (Customer linking) -> POST /api/v1/customer-auth/phone { action: "verify" }
 */
export function AccountPhoneVerificationCard({
  accountType = "internal",
  initialPhone = "",
  title = "Phone Number Verification",
  subtitle = "Verify your own mobile number using Firebase Phone Authentication. Uses test phone numbers on the Spark plan.",
}) {
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  const auth = accountType === "customer" ? getCustomerFirebaseAuth() : getFirebaseAuth();
  const endpoint =
    accountType === "customer" ? "/api/v1/customer-auth/phone" : "/api/v1/auth/phone-verification";

  // Server-side cookie login does not populate the Firebase client SDK's currentUser.
  // Sync it securely using a server-issued Custom Token bound to the active session's authUid.
  useEffect(() => {
    if (accountType !== "internal" || auth.currentUser) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/v1/auth/phone-verification", { method: "GET" });
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || json?.success === false || !json?.data?.customToken) {
          setSaveError(
            json?.error?.message || "Your session has expired. Please sign in again."
          );
          return;
        }
        await signInWithCustomToken(auth, json.data.customToken);
        if (typeof auth.authStateReady === "function") {
          await auth.authStateReady();
        }
        setSaveError("");
      } catch {
        if (!cancelled) {
          setSaveError("Unable to initialize phone verification session. Please refresh.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accountType, auth]);

  async function handleVerified(result) {
    setSaveError("");
    setSaving(true);
    try {
      const payload =
        accountType === "customer"
          ? { action: "verify", idToken: result.idToken }
          : { idToken: result.idToken };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        setSaveError(json?.error?.message || "Unable to complete phone verification on the server.");
        return;
      }
      setVerifiedPhone(json?.data?.phoneNumber || result.phoneNumber || "");
    } catch {
      setSaveError("Network error while verifying phone number with the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-[24px] border border-border bg-surface p-6 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
          <p className="text-xs text-ink-muted">{subtitle}</p>
        </div>
        {verifiedPhone ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-success-300/60 bg-success-50 px-3 py-1 text-xs font-semibold text-success-700">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Verified ({verifiedPhone})
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warning-300/60 bg-warning-50 px-3 py-1 text-xs font-semibold text-warning-700">
            <ShieldAlert className="size-3.5" aria-hidden="true" />
            Not Verified
          </span>
        )}
      </div>

      {saveError ? (
        <p role="alert" className="mb-3 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger">
          {saveError}
        </p>
      ) : null}

      {saving ? (
        <p role="status" className="mb-3 text-xs font-medium text-ink-muted">
          Confirming verification with server...
        </p>
      ) : null}

      <PhoneVerificationPanel
        auth={auth}
        mode="link"
        initialPhone={initialPhone}
        title={title}
        subtitle={subtitle}
        onVerified={handleVerified}
      />
    </section>
  );
}
