"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, PasswordToggle } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { useStore } from "./RetailContext";

function getSafeNextPath(nextParam, fallback = "/") {
  if (!nextParam || typeof nextParam !== "string") return fallback;
  if (!nextParam.startsWith("/") || nextParam.startsWith("//")) return fallback;
  return nextParam;
}

export function CustomerAuthCard({ mode, basePath = "/customer" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  let shopUrl = null;
  try {
    // When rendered inside StoreFrame/RetailShell, use store-scoped url()
    const store = useStore();
    shopUrl = store?.url;
  } catch {
    shopUrl = null;
  }

  const buildHref = (sub, params) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : "";
    return `/customer${sub}${qs}`;
  };

  const defaultNext = shopUrl ? shopUrl() : "/customer/account";
  const nextUrl = getSafeNextPath(searchParams.get("next"), defaultNext);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data.error?.message || data.error || "Invalid email or password."
          );
        }
        router.push(nextUrl);
        router.refresh();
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
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data.error?.message || data.error || "Registration failed. Please try again."
          );
        }
        router.push(nextUrl);
        router.refresh();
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

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      badge="Customer Account"
      footer={
        <div className="flex flex-col gap-2 text-center text-xs text-ink-muted">
          {mode === "login" && (
            <>
              <Link
                href={buildHref("/forgot-password")}
                className="font-medium text-brand-600 hover:underline"
              >
                Forgot password?
              </Link>
              <span>
                New to Vaniga Valagam?{" "}
                <Link
                  href={buildHref("/register", { next: nextUrl })}
                  className="font-semibold text-brand-600 hover:underline"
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
                className="font-semibold text-brand-600 hover:underline"
              >
                Sign In
              </Link>
            </span>
          )}
          {mode === "forgot-password" && (
            <Link
              href={buildHref("/login", { next: nextUrl })}
              className="font-semibold text-brand-600 hover:underline"
            >
              Back to Sign In
            </Link>
          )}
        </div>
      }
    >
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
              className="mt-1.5 w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none"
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
            className="mt-1.5 w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none"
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
              className="mt-1.5 w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none"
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
                className="w-full rounded-lg border border-control-border bg-surface px-3 py-2 pr-12 text-sm text-ink focus:border-brand-600 focus:outline-none"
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
                className="mt-1.5 w-full rounded-lg border border-control-border bg-surface px-3 py-2 text-sm text-ink focus:border-brand-600 focus:outline-none"
              />
            </label>
            <label className="flex items-start gap-2 text-xs text-ink-muted">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" className="text-brand-600 underline">
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link href="/privacy-policy" className="text-brand-600 underline">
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
            className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
          >
            {message}
          </p>
        )}

        <Button type="submit" disabled={busy} className="w-full justify-center">
          {busy
            ? "Please wait..."
            : mode === "login"
              ? "Sign In"
              : mode === "register"
                ? "Create Account"
                : "Send Reset Link"}
        </Button>
      </form>
    </AuthShell>
  );
}
