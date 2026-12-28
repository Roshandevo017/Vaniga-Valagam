/**
 * Firebase Cloud Functions v2 Scheduled Dispatcher for Vaniga Valagam.
 *
 * NOTE: Deployment is intentionally on hold until Firebase Blaze billing is enabled
 * and deployment is explicitly authorized.
 *
 * Architecture:
 *   Cloud Scheduler (every 5 minutes, Asia/Kolkata)
 *     -> centralCronDispatcher (onSchedule)
 *     -> POST ${APP_URL}/api/v1/cron/run { dueOnly: true }
 *     -> Central Dispatcher -> Registry -> Runner -> Cloud PostgreSQL (Data Connect)
 */

const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret, defineString } = require("firebase-functions/params");

const CRON_SECRET = defineSecret("CRON_SECRET");
const APP_URL = defineString("VANIGA_APP_URL");
const FUNCTIONS_REGION = "us-east4";
const BASE_SCHEDULE = "every 5 minutes";
const DEFAULT_TIMEZONE = "Asia/Kolkata";

exports.centralCronDispatcher = onSchedule(
  {
    schedule: BASE_SCHEDULE,
    timeZone: DEFAULT_TIMEZONE,
    region: FUNCTIONS_REGION,
    timeoutSeconds: 300,
    memory: "256MiB",
    retryCount: 0,
    secrets: [CRON_SECRET],
  },
  async (event) => {
    const baseUrl = String(APP_URL.value() || "").replace(/\/+$/, "");
    const secret = String(CRON_SECRET.value() || "").trim();

    if (!baseUrl || !secret) {
      throw new Error("Missing VANIGA_APP_URL or CRON_SECRET configuration.");
    }

    const response = await fetch(`${baseUrl}/api/v1/cron/run`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        dueOnly: true,
        dryRun: false,
        referenceDate: event?.scheduleTime || new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Central cron dispatch failed (${response.status}): ${text.slice(0, 300)}`);
    }

    const payload = await response.json();
    console.log(
      JSON.stringify({
        component: "firebase-functions-cron",
        event: "DISPATCH_COMPLETED",
        scheduleTime: event?.scheduleTime || null,
        executedCount: payload?.data?.executedCount ?? 0,
        failedCount: payload?.data?.failedCount ?? 0,
      })
    );
  }
);
