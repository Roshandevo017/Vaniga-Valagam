"use client";

import { useState } from "react";
import { useTranslation } from "@/components/providers/LanguageProvider";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { useSyncedFlash } from "@/components/providers/FlashNotificationProvider";

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [identifier, setIdentifier] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successData, setSuccessData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  useSyncedFlash(errorMessage, successData ? t("landing.access.sent") : "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setErrorMessage(
          result?.error?.code === "VALIDATION_ERROR"
            ? t("landing.feedback.identifier")
            : result?.error?.message || t("landing.feedback.network")
        );
        return;
      }

      setSuccessData(result.data);
    } catch {
      setErrorMessage(t("landing.feedback.network"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      error={errorMessage}
      title={t("authentication.forgotPasswordTitle")}
      subtitle={t("landing.intro.reset")}
    >
      {successData ? (
        <div className="space-y-4">

          <p role="status">{t("landing.access.sent")}</p>
          {successData.devPreviewResetToken ? (
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs">
              <p className="font-bold text-brand-900">
                Development Mode Reset Link:
              </p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(
                  successData.devPreviewResetToken
                )}`}
                className="mt-1.5 inline-block font-semibold text-primary underline"
              >
                Continue to Reset Password &rarr;
              </Link>
            </div>
          ) : null}

          <div className="pt-2 text-center">
            <Link
              href="/login"
              className="text-xs font-semibold text-primary hover:underline"
            >
              {t("authentication.backToLogin")}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="forgot-identifier"
              className="block text-sm font-medium text-ink"
            >
              {t("authentication.emailOrPhone")}
            </label>
            <input
              id="forgot-identifier"
              name="identifier"
              autoComplete="username"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="mt-1.5 min-h-11 w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            loadingText={t("common.submitting")}
            className="w-full"
          >
            {t("landing.access.send")}
          </Button>

          <p className="pt-2 text-center text-sm text-ink-muted">
            <Link href="/login" className="font-semibold text-primary hover:underline">
              {t("authentication.signIn")}
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
