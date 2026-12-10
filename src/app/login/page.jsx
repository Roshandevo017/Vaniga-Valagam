"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { useFlash } from "@/components/providers/FlashNotificationProvider";
import { useTranslation } from "@/components/providers/LanguageProvider";
import {
  focusFirstInvalidField,
  getInvalidFieldClass,
  InlineFieldError,
} from "@/components/ui/InlineFieldError";

function getSafeNextPath(nextParam) {
  if (!nextParam || typeof nextParam !== "string") return null;
  if (!nextParam.startsWith("/") || nextParam.startsWith("//")) return null;
  return nextParam;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const flash = useFlash();
  const { t } = useTranslation();
  const formRef = useRef(null);
  const reason = searchParams.get("reason");
  const resetSuccess = searchParams.get("reset") === "success";
  const nextPath = getSafeNextPath(searchParams.get("next"));

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (reason === "session_expired") {
      flash.warning("Your session expired. Please sign in again to continue.", {
        title: "Session Expired",
        dedupeKey: "login-session-expired",
      });
    } else if (reason === "unauthenticated") {
      flash.info("Please sign in to access your protected workspace.", {
        title: "Authentication Required",
        dedupeKey: "login-unauthenticated",
      });
    } else if (resetSuccess) {
      flash.success("Password updated successfully. Sign in with your new password.", {
        title: "Password Updated",
        dedupeKey: "login-reset-success",
      });
    }
  }, [reason, resetSuccess, flash]);

  const validateFields = () => {
    const errs = {};
    if (!identifier.trim()) {
      errs.identifier = t("validation.requiredField", "Email or phone number is required.");
    }
    if (!password) {
      errs.password = t("validation.requiredField", "Password is required.");
    }
    return errs;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    const errs = validateFields();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      requestAnimationFrame(() => focusFirstInvalidField(formRef.current));
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        const msg =
          result?.error?.message || "Unable to sign in. Please verify your credentials.";
        setErrorMessage(msg);
        flash.error(msg, { title: "Sign-in Failed" });
        return;
      }

      flash.success("Signed in successfully.", { title: "Welcome back" });
      const target = nextPath || result.data?.redirectTo || "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      const netMsg = "Network error while signing in. Please try again.";
      setErrorMessage(netMsg);
      flash.error(netMsg, {
        title: "Connection Error",
        action: { label: "Retry", onClick: () => formRef.current?.requestSubmit() },
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to your workspace"
      subtitle="Use your registered email address or phone number."
    >
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-identifier"
            className="block text-xs font-bold tracking-wide text-ink uppercase"
          >
            {t("authentication.emailOrPhone", "Email or Phone Number")}
          </label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            aria-invalid={Boolean(fieldErrors.identifier)}
            aria-describedby={fieldErrors.identifier ? "login-identifier-error" : undefined}
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({ ...prev, identifier: "" }));
              }
            }}
            placeholder="name@company.example or +919000000000"
            className={`mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-2 focus:outline-offset-0 focus:outline-brand-600/25 ${getInvalidFieldClass(Boolean(fieldErrors.identifier))}`}
          />
          <InlineFieldError id="login-identifier-error" error={fieldErrors.identifier} />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-xs font-bold tracking-wide text-ink uppercase"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <div className="relative mt-1.5">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              placeholder="Enter your password"
              className={`w-full rounded-xl border border-border-strong bg-surface py-2.5 pr-16 pl-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-600 focus:outline-2 focus:outline-offset-0 focus:outline-brand-600/25 ${getInvalidFieldClass(Boolean(fieldErrors.password))}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <InlineFieldError id="login-password-error" error={fieldErrors.password} />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className={`mt-2 w-full ${submitting ? "opacity-75 pointer-events-none" : ""}`}
        >
          {submitting ? "Signing in..." : "Sign In"}
        </Button>

        <p className="pt-2 text-center text-xs text-ink-muted">
          New to Vaniga Valagam?{" "}
          <Link href="/register" className="font-semibold text-brand-700 hover:underline">
            Create a business account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface-muted" />}>
      <LoginForm />
    </Suspense>
  );
}
