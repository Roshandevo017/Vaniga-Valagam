import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server" || specifier === "next/headers") {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(root, "src", specifier.slice(2));
      const resolved =
        fs.existsSync(target) && fs.statSync(target).isFile()
          ? target
          : fs.existsSync(target + ".js")
          ? target + ".js"
          : path.join(target, "index.js");
      return nextResolve(pathToFileURL(resolved).href, context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file:") &&
      !context.parentURL.includes("node_modules")
    ) {
      const base = path.resolve(
        path.dirname(fileURLToPath(context.parentURL)),
        specifier
      );
      if (fs.existsSync(base + ".js")) {
        return nextResolve(pathToFileURL(base + ".js").href, context);
      }
      if (fs.existsSync(path.join(base, "index.js"))) {
        return nextResolve(pathToFileURL(path.join(base, "index.js")).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
