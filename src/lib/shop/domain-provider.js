import { Resolver } from "node:dns/promises";
import { request } from "node:https";
import { getPlatformRootDomain } from "./domain";

// Connect only to the configured platform. SNI and Host select the tenant.
function checkRoute(hostname, root) {
  return new Promise(resolve => {
    const req = request({
      hostname: root, servername: hostname, headers: { Host: hostname },
      method: "HEAD", path: "/api/v1/public/storefront-health",
      agent: false, rejectUnauthorized: true, signal: AbortSignal.timeout(6000),
    }, response => {
      response.resume();
      resolve({ sslStatus: "ACTIVE", routingReady: response.statusCode === 204 &&
        response.headers["x-storefront-host"] === hostname });
    });
    req.on("error", () => resolve({ sslStatus: "PENDING", routingReady: false }));
    req.end();
  });
}

export const domainProvider = {
  async verify({ hostname, verificationToken }) {
    const dns = new Resolver({ timeout: 2500, tries: 2 });
    const root = getPlatformRootDomain();
    const [records, aliases] = await Promise.all([
      dns.resolveTxt("_vaniga-verification." + hostname).catch(() => []),
      dns.resolveCname(hostname).catch(() => []),
    ]);
    const owned = records.some(parts => parts.join("") === verificationToken);
    const routed = aliases.some(name => name.toLowerCase().replace(/\.$/, "") === root);
    const status = owned && routed ? await checkRoute(hostname, root)
      : { sslStatus: "PENDING", routingReady: false };
    return { verificationStatus: owned ? "VERIFIED" : "PENDING", ...status };
  },
};
