import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.cwd();

// Support `@/` alias and extensionless relative imports in Node ESM
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(root, "src", specifier.slice(2));
      const withExt = fs.existsSync(`${target}.js`) ? `${target}.js` : target;
      return nextResolve(pathToFileURL(withExt).href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file://") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, `${specifier}.js`);
      if (fs.existsSync(candidate)) {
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

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run") || args.has("-DryRun");

try {
  const { runSubscriptionReminderJob } = await import(
    pathToFileURL(path.join(root, "src/lib/subscription/reminders.js")).href
  );

  const summary = await runSubscriptionReminderJob({
    dryRun,
    batchSize: 20,
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        dryRun: summary.dryRun,
        scannedBusinesses: summary.scannedBusinesses,
        dueCount: summary.dueCount,
        sentCount: summary.sentCount,
        skippedAlreadySent: summary.skippedAlreadySent,
        skippedMaxRetries: summary.skippedMaxRetries,
        skippedMissingEmail: summary.skippedMissingEmail,
        failedCount: summary.failedCount,
      },
      null,
      2
    )
  );
  process.exit(summary.failedCount > 0 ? 1 : 0);
} catch (err) {
  console.error(
    JSON.stringify({
      ok: false,
      error: err?.message || "Subscription scheduler failed.",
    })
  );
  process.exit(1);
}
