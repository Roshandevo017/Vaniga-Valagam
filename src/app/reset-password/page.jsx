"use client";

import { Suspense, useState } from "react";
import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell, PasswordToggle } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

function ResetPasswordForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialToken =
    searchParams.get("oobCode") || searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useSyncedFlash(errorMessage, "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");

    if (newPassword !== confirmPassword) {
      setErrorMessage(t("landing.access.mismatch"));
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setErrorMessage(
          result?.error?.code === "INVALID_RESET_TOKEN" ? t("landing.feedback.expired")
            : result?.error?.code === "VALIDATION_ERROR" ? t(token.trim() ? "landing.access.rule" : "validation.requiredField")
            : result?.error?.message || t("landing.feedback.network")
        );
        return;
      }

      router.push("/login?reset=success");
    } catch {
      setErrorMessage(t("landing.feedback.network"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      error={errorMessage}
      title={t("authentication.resetPasswordTitle")}
      subtitle={t("landing.access.rule")}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {!initialToken ? (
          <div>
            <label
              htmlFor="reset-token"
              className="block text-sm font-medium text-ink"
            >
              {t("landing.access.resetCode")}
            </label>
            <input
              id="reset-token"
              name="token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="new-password"
            className="block text-sm font-medium text-ink"
          >
            {t("landing.access.newPassword")}
          </label>
          <div className="relative mt-1.5">
            <input
              id="new-password" data-toggle=""
              name="newPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 pr-12 text-sm"
            />
            <PasswordToggle visible={showPassword} onToggle={() => setShowPassword(value => !value)} />
          </div>
        </div>

        <div>
          <label
            htmlFor="confirm-password"
            className="block text-sm font-medium text-ink"
          >
            {t("landing.access.confirm")}
          </label>
          <input
            id="confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1.5 w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          loadingText={t("common.saving")}
          className="w-full"
        >
          {t("landing.access.update")}
        </Button>

        <p className="pt-2 text-center text-sm text-ink-muted">
          <Link href="/login" className="font-semibold text-primary hover:underline">
            {t("authentication.backToLogin")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface-muted" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
