"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { AuthShell, PasswordToggle } from "@/components/auth/AuthShell";
import {
  EmailVerificationPendingPanel,
  GoogleSignInButton,
} from "@/components/auth/SocialAndVerification";
import { BrandWordmark } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { getCustomerFirebaseAuth } from "@/lib/firebase/auth";
import { useStore } from "./RetailContext";

function getSafeNextPath(nextParam, fallback = "/") {
  if (!nextParam || typeof nextParam !== "string") return fallback;
  if (!nextParam.startsWith("/") || /^\/[\/\\]/.test(nextParam) || /[\x00-\x1f]/.test(nextParam)) return fallback;
  return nextParam;
}

export function CustomerAuthCard({ mode, basePath = "/customer" }) {
  const searchParams = useSearchParams();
  let shopUrl = null;
  let storeMeta = null;
  let activeBranchId = null;
  try {
    // When rendered inside StoreFrame/RetailShell, use store-scoped url()
    const store = useStore();
    shopUrl = store?.url;
    storeMeta = store?.shop;
    activeBranchId = store?.activeBranchId || null;
  } catch {
    shopUrl = null;
    storeMeta = null;
    activeBranchId = null;
  }

  const businessSlug = storeMeta?.slug || searchParams.get("shop") || "";
  const buildHref = (sub, params) => {
    const merged = new URLSearchParams(params || {});
    if (!shopUrl && businessSlug && !merged.has("shop")) {
      merged.set("shop", businessSlug);
    }
    const qs = merged.toString() ? `?${merged.toString()}` : "";
    if (shopUrl) return shopUrl("/account" + sub, params);
    return `${basePath}${sub}${qs}`;
  };

  const defaultNext = shopUrl
    ? shopUrl()
    : businessSlug
      ? `/shop/${encodeURIComponent(businessSlug)}`
      : "/customer/account";
  const nextUrl = getSafeNextPath(searchParams.get("next"), defaultNext);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pendingVerification, setPendingVerification] = useState(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyStatusMessage, setVerifyStatusMessage] = useState("");
  const [verifyErrorMessage, setVerifyErrorMessage] = useState("");

  async function handleGoogleSignIn() {
    setError("");
    setMessage("");
    setGoogleBusy(true);
    try {
      const auth = getCustomerFirebaseAuth();
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken(true);

      const res = await fetch("/api/v1/customer-auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          businessSlug: businessSlug || undefined,
          branchId: activeBranchId || undefined,
          next: nextUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        await signOut(auth).catch(() => null);
        if (data?.error?.code === "EMAIL_NOT_VERIFIED") {
          setPendingVerification({
            email: data?.error?.details?.email || cred.user.email || "",
            idToken,
          });
          return;
        }
        throw new Error(
          data.error?.message || data.error || "Unable to continue with Google."
        );
      }

      window.location.assign(data?.data?.redirectTo || nextUrl);
    } catch (err) {
      if (
        err?.code === "auth/popup-closed-by-user" ||
        err?.code === "auth/cancelled-popup-request"
      ) {
        return;
      }
      setError(err.message || "Google sign-in could not be completed.");
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleVerificationAction(action) {
    if (!pendingVerification) return;
    setVerifyBusy(true);
    setVerifyStatusMessage("");
    setVerifyErrorMessage("");
    try {
      const res = await fetch("/api/v1/customer-auth/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          email: pendingVerification.email,
          password: pendingVerification.password,
          idToken: pendingVerification.idToken,
          businessSlug: businessSlug || undefined,
          branchId: activeBranchId || undefined,
          next: nextUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        setVerifyErrorMessage(
          data.error?.message || "Unable to verify email status."
        );
        return;
      }
      if (data?.data?.verified && action === "refresh") {
        window.location.assign(data?.data?.redirectTo || nextUrl);
        return;
      }
      setVerifyStatusMessage(
        data?.data?.message || "Verification status updated."
      );
    } catch {
      setVerifyErrorMessage("Network error while checking verification status.");
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (mode === "register") {
      if (!fullName.trim() || fullName.trim().length < 2) {
        setError("Please enter your full name.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      if (!acceptTerms) {
        setError("Please accept the Terms and Privacy Policy.");
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "login") {
        const res = await fetch("/api/v1/customer-auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
            businessSlug: businessSlug || undefined,
            branchId: activeBranchId || undefined,
            next: nextUrl,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          if (data?.error?.code === "EMAIL_NOT_VERIFIED") {
            setPendingVerification({
              email: data?.error?.details?.email || email.trim(),
              password,
            });
            setVerifyStatusMessage("");
            setVerifyErrorMessage("");
            return;
          }
          throw new Error(
            data.error?.message || data.error || "Invalid email or password."
          );
        }
        window.location.assign(data?.data?.redirectTo || nextUrl);
      } else if (mode === "register") {
        const res = await fetch("/api/v1/customer-auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim() || undefined,
            password,
            confirmPassword,
            acceptTerms,
            businessSlug: businessSlug || undefined,
            branchId: activeBranchId || undefined,
            next: nextUrl,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          throw new Error(
            data.error?.message || data.error || "Registration failed. Please try again."
          );
        }
        if (data?.data?.requiresEmailVerification) {
          setPendingVerification({
            email: data.data.email || email.trim(),
            password,
          });
          setVerifyStatusMessage(
            data.data.verificationEmailSent
              ? `Verification link dispatched to ${data.data.email || email.trim()}.`
              : "Verification pending. Click Resend Verification Email if you did not receive it."
          );
          setVerifyErrorMessage("");
          return;
        }
        window.location.assign(data?.data?.redirectTo || nextUrl);
      } else if (mode === "forgot-password") {
        const res = await fetch("/api/v1/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data.error?.message || data.error || "Unable to send reset link."
          );
        }
        setMessage(
          "If an account exists for that email, a password reset link has been sent."
        );
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "login"
      ? "Welcome to Vaniga Valagam"
      : mode === "register"
        ? "Create Your Vaniga Valagam Account"
        : "Reset Your Password";

  const subtitle =
    mode === "login"
      ? "Sign in to your account to continue shopping."
      : mode === "register"
        ? "Create your account and enjoy shopping across Vaniga Valagam stores."
        : "Enter your email address and we will send you a password reset link.";

  const formBody = pendingVerification ? (
    <EmailVerificationPendingPanel
      email={pendingVerification.email}
      title="Verify your email to continue"
      subtitle="Open the Firebase verification link sent to your inbox, then click Refresh Verification Status to finish signing in."
      busy={verifyBusy}
      statusMessage={verifyStatusMessage}
      errorMessage={verifyErrorMessage}
      onResend={() => handleVerificationAction("resend")}
      onRefresh={() => handleVerificationAction("refresh")}
      onBack={() => {
        setPendingVerification(null);
        setVerifyStatusMessage("");
        setVerifyErrorMessage("");
      }}
      backLabel="Use another account"
    />
  ) : (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" && (
          <label className="block text-sm font-medium text-ink">
            Full Name
            <input
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Doe"
              className="mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
            />
          </label>
        )}

        <label className="block text-sm font-medium text-ink">
          Email Address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
          />
        </label>

        {mode === "register" && (
          <label className="block text-sm font-medium text-ink">
            Mobile Number (optional)
            <input
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
            />
          </label>
        )}

        {mode !== "forgot-password" && (
          <label className="block text-sm font-medium text-ink">
            Password
            <div className="relative mt-1.5">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 pr-12 text-sm text-ink"
              />
              <PasswordToggle
                visible={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
              />
            </div>
          </label>
        )}

        {mode === "register" && (
          <>
            <label className="block text-sm font-medium text-ink">
              Confirm Password
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
            </label>
            <label className="flex items-start gap-2.5 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 size-4"
              />
              <span>
                I agree to the{" "}
                <Link
                  href={
                    shopUrl && storeMeta?.pages?.some((p) => p.slug === "terms-and-conditions")
                      ? shopUrl("/pages/terms-and-conditions")
                      : "/terms"
                  }
                  className="font-semibold text-primary underline"
                >
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link
                  href={
                    shopUrl && storeMeta?.pages?.some((p) => p.slug === "privacy-policy")
                      ? shopUrl("/pages/privacy-policy")
                      : "/privacy-policy"
                  }
                  className="font-semibold text-primary underline"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          </>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="rounded-xl border border-success-300/60 bg-success-50 px-3.5 py-2.5 text-xs font-medium text-success-700"
          >
            {message}
          </p>
        )}

        <Button type="submit" disabled={busy || googleBusy} loading={busy} size="lg" className="w-full">
          {busy
            ? "Please wait..."
            : mode === "login"
              ? "Sign In"
              : mode === "register"
                ? "Create Account"
                : "Send Reset Link"}
        </Button>
      </form>
      {mode !== "forgot-password" && (
        <>
          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Or continue with
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleSignInButton
            onClick={handleGoogleSignIn}
            loading={googleBusy}
            disabled={busy}
          />
        </>
      )}
    </>
  );

  const footerLinks = (
        <div className="flex flex-col gap-2 text-center text-xs text-ink-muted">
          {mode === "login" && (
            <>
              <Link
                href={buildHref("/forgot-password", { next: nextUrl })}
                className="font-semibold text-primary hover:underline"
              >
                Forgot password?
              </Link>
              <span>
                New to <BrandWordmark className="font-semibold text-ink" />?{" "}
                <Link
                  href={buildHref("/register", { next: nextUrl })}
                  className="font-semibold text-primary hover:underline"
                >
                  Create Account
                </Link>
              </span>
            </>
          )}
          {mode === "register" && (
            <span>
              Already have an account?{" "}
              <Link
                href={buildHref("/login", { next: nextUrl })}
                className="font-semibold text-primary hover:underline"
              >
                Sign In
              </Link>
            </span>
          )}
          {mode === "forgot-password" && (
            <Link
              href={buildHref("/login", { next: nextUrl })}
              className="font-semibold text-primary hover:underline"
            >
              Back to Sign In
            </Link>
          )}
        </div>
  );

  if (shopUrl) {
    return (
      <div className="vv-shop-auth mx-auto max-w-md px-4 py-12">
        <div className="rounded-[24px] border border-border bg-surface p-6 shadow-elevated sm:p-8">
          <div className="flex items-center gap-3">
            {storeMeta?.logoUrl ? (
              <img src={storeMeta.logoUrl} alt="" className="size-10 rounded-xl object-cover" />
            ) : null}
            <span className="inline-block rounded-full border border-brand-200/80 bg-brand-50 px-3 py-1 text-[11px] font-semibold text-brand-700">
              {storeMeta?.shopName || "Store Account"}
            </span>
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-ink">
            {mode === "login" ? (
              <>Welcome to <BrandWordmark /></>
            ) : mode === "register" ? (
              <>Create Your <BrandWordmark /> Account</>
            ) : (
              title
            )}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
          <div className="mt-6">{formBody}</div>
          <div className="mt-6 border-t border-border pt-4">{footerLinks}</div>
        </div>
      </div>
    );
  }

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      badge="Customer Account"
      footer={footerLinks}
    >
      {formBody}
    </AuthShell>
  );
}
