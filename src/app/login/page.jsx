"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, PasswordToggle } from "@/components/auth/AuthShell";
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
  const { t, mounted } = useTranslation();
  const shownNotice = useRef(null);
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
    const notice = reason || (resetSuccess ? "reset" : "");
    if (!mounted || shownNotice.current === notice) return;
    shownNotice.current = notice;
    if (reason === "session_expired") {
      flash.warning(t("landing.feedback.session"), {
        dedupeKey: "login-session-expired",
      });
    } else if (reason === "unauthenticated") {
      flash.info(t("authentication.unauthenticated"), {
        dedupeKey: "login-unauthenticated",
      });
    } else if (resetSuccess) {
      flash.success(t("landing.feedback.updated"), {
        dedupeKey: "login-reset-success",
      });
    }
  }, [reason, resetSuccess, flash, mounted, t]);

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
        const feedback = {
          UNAUTHORIZED: "landing.feedback.invalid",
          ACCOUNT_DISABLED: "landing.feedback.disabled",
          RATE_LIMITED: "landing.feedback.limited",
          VALIDATION_ERROR: "landing.feedback.identifier",
        }[result?.error?.code];
        const msg = feedback ? t(feedback) : result?.error?.message || t("landing.feedback.invalid");
        setErrorMessage(msg);
        flash.error(msg);
        return;
      }

      flash.success(t("landing.feedback.signed"));
      const target = nextPath || result.data?.redirectTo || "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      const netMsg = t("landing.feedback.network");
      setErrorMessage(netMsg);
      flash.error(netMsg, {
        action: { label: t("landing.feedback.retry"), onClick: () => formRef.current?.requestSubmit() },
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      error={errorMessage}
      title={t("authentication.loginTitle")}
      subtitle={t("authentication.loginSubtitle")}
    >
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-identifier"
            className="block text-sm font-medium text-ink"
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
            className={`mt-1.5 w-full px-3.5 py-2.5 text-sm ${getInvalidFieldClass(Boolean(fieldErrors.identifier))}`}
          />
          <InlineFieldError id="login-identifier-error" error={fieldErrors.identifier} />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-ink"
            >
              {t("authentication.password")}
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-primary hover:underline"
            >
              {t("authentication.forgotPassword")}
            </Link>
          </div>

          <div className="relative mt-1.5">
            <input
              id="login-password" data-toggle=""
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
              className={`w-full px-3.5 py-2.5 pr-12 text-sm ${getInvalidFieldClass(Boolean(fieldErrors.password))}`}
            />
            <PasswordToggle visible={showPassword} onToggle={() => setShowPassword(value => !value)} />
          </div>
          <InlineFieldError id="login-password-error" error={fieldErrors.password} />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          loadingText={t("authentication.signingIn")}
          className="w-full"
        >
          {t("authentication.signIn")}
        </Button>

        <p className="pt-2 text-center text-sm text-ink-muted">
          {t("authentication.noAccount")}{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            {t("authentication.createAccount")}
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
