import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function loadEnvMap(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq <= 0) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    map[k] = v;
  }
  return map;
}

const env = {
  ...loadEnvMap(path.join(root, ".env")),
  ...loadEnvMap(path.join(root, ".env.local")),
};

const BASE_URL = process.env.CRON_TEST_BASE_URL || "http://127.0.0.1:8091";
const CRON_SECRET = env.CRON_SECRET || process.env.CRON_SECRET;
assert.ok(CRON_SECRET && CRON_SECRET.length >= 8, "CRON_SECRET must be configured in .env.local");

const SECRET_VALUES_TO_CHECK = [
  CRON_SECRET,
  env.MAILTRAP_API_TOKEN,
  env.GEMINI_API_KEY,
].filter((v) => v && v.length >= 6);

function assertNoSecretsInText(text, label) {
  for (const secret of SECRET_VALUES_TO_CHECK) {
    assert.equal(text.includes(secret), false, `Secret leaked in ${label}`);
  }
}

async function req(method, urlPath, { headers = {}, body = undefined } = {}) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  assertNoSecretsInText(text, `${method} ${urlPath}`);
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, text, json };
}

const authHeaders = { Authorization: `Bearer ${CRON_SECRET}` };

// 1. Missing CRON_SECRET -> 401
for (const [method, p] of [
  ["GET", "/api/v1/cron/jobs"],
  ["GET", "/api/v1/cron/jobs/subscription_reminders"],
  ["POST", "/api/v1/cron/run"],
  ["POST", "/api/v1/cron/jobs/subscription_reminders"],
  ["POST", "/api/v1/cron/subscription-reminders"],
]) {
  const r = await req(method, p, { body: method === "POST" ? { dryRun: true } : undefined });
  assert.equal(r.status, 401, `Expected 401 for missing secret on ${method} ${p}, got ${r.status}`);
}

// 2. Invalid secret -> 401
for (const [method, p] of [
  ["GET", "/api/v1/cron/jobs"],
  ["POST", "/api/v1/cron/run"],
  ["POST", "/api/v1/cron/jobs/subscription_reminders"],
]) {
  const r = await req(method, p, {
    headers: { "x-cron-secret": "invalid-secret-xyz" },
    body: method === "POST" ? { dryRun: true } : undefined,
  });
  assert.equal(r.status, 401, `Expected 401 for invalid secret on ${method} ${p}, got ${r.status}`);
}

// 3. Valid authentication -> 200 on GET /api/v1/cron/jobs
const listRes = await req("GET", "/api/v1/cron/jobs", { headers: authHeaders });
assert.equal(listRes.status, 200);
assert.equal(listRes.json?.success, true);
assert.ok(listRes.json?.data?.count >= 5, "Should list at least 5 registered jobs");

// 4. Unknown job -> 404
const unknownRun = await req("POST", "/api/v1/cron/run", {
  headers: authHeaders,
  body: { jobKey: "nonexistent_qa_job", dryRun: true },
});
assert.equal(unknownRun.status, 404);

const unknownJobPost = await req("POST", "/api/v1/cron/jobs/nonexistent_qa_job", {
  headers: authHeaders,
  body: { dryRun: true },
});
assert.equal(unknownJobPost.status, 404);

const unknownJobGet = await req("GET", "/api/v1/cron/jobs/nonexistent_qa_job", {
  headers: authHeaders,
});
assert.equal(unknownJobGet.status, 404);

// 5. Unsupported HTTP method -> 405
const legacyGet = await req("GET", "/api/v1/cron/subscription-reminders", { headers: authHeaders });
assert.equal(legacyGet.status, 405, `Expected 405 on GET /api/v1/cron/subscription-reminders, got ${legacyGet.status}`);

const runGet = await req("GET", "/api/v1/cron/run", { headers: authHeaders });
assert.equal(runGet.status, 405, `Expected 405 on GET /api/v1/cron/run, got ${runGet.status}`);

// 6. Invalid batch size -> 422 validation error
for (const badBatch of [0, -5, 101, "abc", 1.5]) {
  const bad1 = await req("POST", "/api/v1/cron/run", {
    headers: authHeaders,
    body: { jobKey: "subscription_reminders", dryRun: true, batchSize: badBatch },
  });
  assert.equal(bad1.status, 422, `Expected 422 for batchSize=${badBatch} on /run, got ${bad1.status}`);

  const bad2 = await req("POST", "/api/v1/cron/jobs/subscription_reminders", {
    headers: authHeaders,
    body: { dryRun: true, batchSize: badBatch },
  });
  assert.equal(bad2.status, 422, `Expected 422 for batchSize=${badBatch} on /jobs/[key], got ${bad2.status}`);
}

// 7. Dry-run execution -> success without real side effects
const dryRun = await req("POST", "/api/v1/cron/run", {
  headers: authHeaders,
  body: { jobKey: "subscription_reminders", dryRun: true, batchSize: 10 },
});
assert.equal(dryRun.status, 200);
assert.equal(dryRun.json?.success, true);
assert.equal(dryRun.json?.data?.results?.[0]?.status, "SUCCEEDED");
assert.equal(dryRun.json?.data?.results?.[0]?.dryRun, true);
const recordedRunId = dryRun.json?.data?.results?.[0]?.runId;
assert.ok(recordedRunId, "Cloud CronJobRun ID must be returned");

// 8. Job history -> correct cloud database records
const histRes = await req("GET", "/api/v1/cron/jobs/subscription_reminders?limit=5&offset=0", {
  headers: authHeaders,
});
assert.equal(histRes.status, 200);
assert.equal(histRes.json?.success, true);
const foundInCloud = (histRes.json?.data?.runs || []).some((r) => r.id === recordedRunId);
assert.equal(foundInCloud, true, "Dry-run execution must appear in cloud CronJobRun history");

// 9. Concurrent API execution -> duplicate prevention (SKIPPED_LOCKED)
const [conc1, conc2] = await Promise.all([
  req("POST", "/api/v1/cron/jobs/daily_sales_summary", {
    headers: authHeaders,
    body: { dryRun: true, batchSize: 10 },
  }),
  req("POST", "/api/v1/cron/jobs/daily_sales_summary", {
    headers: authHeaders,
    body: { dryRun: true, batchSize: 10 },
  }),
]);
assert.equal(conc1.status, 200);
assert.equal(conc2.status, 200);
const statuses = [conc1.json?.data?.status, conc2.json?.data?.status];
assert.ok(statuses.includes("SUCCEEDED"), `One concurrent call must succeed, got ${JSON.stringify(statuses)}`);
assert.ok(statuses.includes("SKIPPED_LOCKED"), `Second concurrent call must be SKIPPED_LOCKED, got ${JSON.stringify(statuses)}`);

// Also verify POST /api/v1/cron/subscription-reminders with dryRun: true
const legacyPost = await req("POST", "/api/v1/cron/subscription-reminders", {
  headers: authHeaders,
  body: { dryRun: true, batchSize: 5 },
});
assert.equal(legacyPost.status, 200);
assert.equal(legacyPost.json?.success, true);

console.log("ALL 10 LIVE HTTP API SECURITY & CLOUD DB INTEGRATION TESTS PASSED.");
