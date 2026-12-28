import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers" || specifier === "next/server") {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(root, "src", specifier.slice(2));
      const resolved = fs.existsSync(`${target}.js`)
        ? `${target}.js`
        : fs.existsSync(path.join(target, "index.js"))
        ? path.join(target, "index.js")
        : target;
      return nextResolve(pathToFileURL(resolved).href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file://") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const base = path.resolve(parentDir, specifier);
      const candidate = fs.existsSync(`${base}.js`)
        ? `${base}.js`
        : fs.existsSync(path.join(base, "index.js"))
        ? path.join(base, "index.js")
        : null;
      if (candidate) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(root, ".env.local"));
loadEnvFile(path.join(root, ".env"));

// Enforce cloud Data Connect: never silently fall back to local emulator.
if (process.env.DATA_CONNECT_EMULATOR_HOST) {
  console.error(
    JSON.stringify({
      ok: false,
      error: "DATA_CONNECT_EMULATOR_HOST is set. Phase 2B CLI requires cloud Data Connect.",
    })
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const listMode = args.includes("--list");
const allMode = args.includes("--all");
const dryRun = args.includes("--dry-run");
const jobArg = args.find((a) => a.startsWith("--job="))?.slice(6) || null;
const batchArg = args.find((a) => a.startsWith("--batch-size="))?.slice(13) || null;
const batchSize = batchArg ? Math.min(100, Math.max(1, Number(batchArg))) : null;

try {
  const { ensureJobsRegistered, getRegisteredCronJobs } = await import(
    pathToFileURL(path.join(root, "src/lib/cron/jobs/index.js")).href
  );
  const { getJob } = await import(
    pathToFileURL(path.join(root, "src/lib/cron/registry.js")).href
  );
  const { executeCronJob } = await import(
    pathToFileURL(path.join(root, "src/lib/cron/runner.js")).href
  );
  const { executeAdminGraphql } = await import(
    pathToFileURL(path.join(root, "src/lib/firebase/dataconnectAdmin.js")).href
  );

  ensureJobsRegistered();

  if (listMode) {
    console.log(JSON.stringify({ ok: true, jobs: getRegisteredCronJobs() }, null, 2));
    process.exit(0);
  }

  // Verify cloud Data Connect connectivity before running jobs
  await executeAdminGraphql("query VerifyCloudCronConnection { cronJobLocks(limit: 1) { id } }");

  if (!jobArg && !allMode) {
    console.error(
      JSON.stringify({
        ok: false,
        error: "Specify --list, --job=<jobKey>, or --all (optionally with --dry-run).",
      })
    );
    process.exit(1);
  }

  const targets = jobArg ? [getJob(jobArg)] : getRegisteredCronJobs().filter((j) => j.enabled);
  if (jobArg && !targets[0]) {
    console.error(JSON.stringify({ ok: false, error: `Unknown cron job: ${jobArg}` }));
    process.exit(1);
  }

  const results = [];
  for (const job of targets) {
    const outcome = await executeCronJob(job.key, {
      dryRun,
      batchSize,
      triggeredBy: "CLI_LOCAL",
    });
    results.push(outcome);
  }

  const hasFailure = results.some((r) => !r.ok);
  console.log(JSON.stringify({ ok: !hasFailure, dryRun, results }, null, 2));
  process.exit(hasFailure ? 1 : 0);
} catch (err) {
  console.error(
    JSON.stringify({
      ok: false,
      error: err?.message || "Cron CLI execution failed.",
    })
  );
  process.exit(1);
}
