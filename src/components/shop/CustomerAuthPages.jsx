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
import { PhoneVerificationPanel } from "@/components/auth/PhoneVerificationPanel";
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
  const [showPhoneLogin, setShowPhoneLogin] = useState(false);
  const [pendingRegistrationToken, setPendingRegistrationToken] = useState("");

  async function handlePhoneLoginVerified(result) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch("/api/v1/customer-auth/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          idToken: result.idToken,
          businessSlug: businessSlug || undefined,
          next: nextUrl,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        setError(json?.error?.message || "Unable to sign in with phone number.");
        return;
      }
      window.location.href = json?.data?.redirectTo || nextUrl;
    } catch {
      setError("Network error during phone sign-in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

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
            pendingRegistrationToken: pendingRegistrationToken || undefined,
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
            pendingRegistrationToken: pendingRegistrationToken || undefined,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          throw new Error(
            data.error?.message || data.error || "Registration failed. Please try again."
          );
        }
        if (data?.data?.requiresEmailVerification) {
          if (data?.data?.pendingRegistrationToken) {
            setPendingRegistrationToken(data.data.pendingRegistrationToken);
          }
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
      <form onSubmit={handleSubmit} className={shopUrl ? "vv-shop-auth-form" : "space-y-4"}>
        {mode === "register" && (
          <label className={shopUrl ? "vv-shop-auth-label" : "block text-sm font-medium text-ink"}>
            Full Name
            <input
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Doe"
              className={
                shopUrl
                  ? "vv-shop-auth-input"
                  : "mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
              }
            />
          </label>
        )}

        <label className={shopUrl ? "vv-shop-auth-label" : "block text-sm font-medium text-ink"}>
          Email Address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={
              shopUrl
                ? "vv-shop-auth-input"
                : "mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
            }
          />
        </label>

        {mode === "register" && (
          <label className={shopUrl ? "vv-shop-auth-label" : "block text-sm font-medium text-ink"}>
            Mobile Number (optional)
            <input
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className={
                shopUrl
                  ? "vv-shop-auth-input"
                  : "mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
              }
            />
          </label>
        )}

        {mode !== "forgot-password" && (
          <label className={shopUrl ? "vv-shop-auth-label" : "block text-sm font-medium text-ink"}>
            Password
            <div className={shopUrl ? "vv-shop-auth-password" : "relative mt-1.5"}>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={
                  shopUrl
                    ? "vv-shop-auth-input vv-shop-auth-input--pw"
                    : "w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 pr-12 text-sm text-ink"
                }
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
            <label className={shopUrl ? "vv-shop-auth-label" : "block text-sm font-medium text-ink"}>
              Confirm Password
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className={
                  shopUrl
                    ? "vv-shop-auth-input"
                    : "mt-1.5 w-full rounded-control border border-control-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                }
              />
            </label>
            <label className={shopUrl ? "vv-shop-auth-terms" : "flex items-start gap-2.5 text-xs text-ink-muted"}>
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className={shopUrl ? "vv-shop-auth-checkbox" : "mt-0.5 size-4"}
              />
              <span>
                I agree to the{" "}
                <Link
                  href={
                    shopUrl && storeMeta?.pages?.some((p) => p.slug === "terms-and-conditions")
                      ? shopUrl("/pages/terms-and-conditions")
                      : "/terms"
                  }
                  className={shopUrl ? "vv-shop-auth-link" : "font-semibold text-primary underline"}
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
                  className={shopUrl ? "vv-shop-auth-link" : "font-semibold text-primary underline"}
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
            className={
              shopUrl
                ? "vv-shop-auth-alert vv-shop-auth-alert--error"
                : "rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-xs font-medium text-danger"
            }
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className={
              shopUrl
                ? "vv-shop-auth-alert vv-shop-auth-alert--success"
                : "rounded-xl border border-success-300/60 bg-success-50 px-3.5 py-2.5 text-xs font-medium text-success-700"
            }
          >
            {message}
          </p>
        )}

        <Button
          type="submit"
          disabled={busy || googleBusy}
          loading={busy}
          size="lg"
          className={shopUrl ? "vv-shop-auth-submit" : "w-full"}
        >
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
          <div className={shopUrl ? "vv-shop-auth-divider" : "my-4 flex items-center gap-3"}>
            <span className={shopUrl ? "vv-shop-auth-divider-line" : "h-px flex-1 bg-border"} />
            <span
              className={
                shopUrl
                  ? "vv-shop-auth-divider-text"
                  : "text-[11px] font-semibold uppercase tracking-wider text-ink-subtle"
              }
            >
              Or continue with
            </span>
            <span className={shopUrl ? "vv-shop-auth-divider-line" : "h-px flex-1 bg-border"} />
          </div>
          <div className={shopUrl ? "vv-shop-auth-google" : ""}>
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={googleBusy}
              disabled={busy}
            />
          </div>
          {mode === "login" && !showPhoneLogin && (
            <div className="mt-2.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={busy || googleBusy}
                onClick={() => {
                  setError("");
                  setMessage("");
                  setShowPhoneLogin(true);
                }}
                className="w-full"
              >
                Continue with Phone
              </Button>
            </div>
          )}
          {mode === "login" && showPhoneLogin && (
            <div className="mt-4 space-y-3 rounded-2xl border border-border bg-surface-muted/40 p-4">
              <PhoneVerificationPanel
                auth={getCustomerFirebaseAuth()}
                mode="login"
                initialPhone={phone}
                title="Sign in with Phone OTP"
                subtitle="Enter your mobile number (+91 default) to receive a 6-digit verification code."
                onVerified={handlePhoneLoginVerified}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => setShowPhoneLogin(false)}
                className="w-full"
              >
                Back to email login
              </Button>
            </div>
          )}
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
      <div className="vv-shop-auth">
        <div className="vv-shop-auth-glow vv-shop-auth-glow--a" aria-hidden="true" />
        <div className="vv-shop-auth-glow vv-shop-auth-glow--b" aria-hidden="true" />
        <div className="vv-shop-auth-card">
          <div className="vv-shop-auth-head">
            {storeMeta?.logoUrl ? (
              <span className="vv-shop-auth-logo">
                <img src={storeMeta.logoUrl} alt="" />
              </span>
            ) : null}
            <span className="vv-shop-auth-badge">
              {storeMeta?.shopName || "Store Account"}
            </span>
          </div>
          <h1 className="vv-shop-auth-title">
            {mode === "login" ? (
              <>Welcome to <BrandWordmark /></>
            ) : mode === "register" ? (
              <>Create Your <BrandWordmark /> Account</>
            ) : (
              title
            )}
          </h1>
          <p className="vv-shop-auth-subtitle">{subtitle}</p>
          <div className="vv-shop-auth-body">{formBody}</div>
          <div className="vv-shop-auth-footer">{footerLinks}</div>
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
