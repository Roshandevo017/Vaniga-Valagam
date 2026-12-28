const RESERVED_SHOP_SLUGS = new Set([
  "api",
  "admin",
  "dashboard",
  "login",
  "register",
  "forgot-password",
  "reset-password",
  "shop",
  "cart",
  "checkout",
  "contact",
  "privacy-policy",
  "terms",
  "dataconnect-check",
]);

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HOSTNAME_REGEX = /^[a-z0-9.-]+$/;

export function getPlatformRootDomain() {
  const raw =
    process.env.PLATFORM_ROOT_DOMAIN ||
    process.env.NEXT_PUBLIC_PLATFORM_DOMAIN ||
    "vanigavalagam.com";
  return String(raw).trim().toLowerCase().replace(/:\d+$/, "");
}

export function normalizeRequestHost(rawHost) {
  if (!rawHost) return "";
  const first = String(rawHost).split(",")[0].trim().toLowerCase();
  const withoutPort = first.replace(/:\d+$/, "");
  if (!withoutPort || !HOSTNAME_REGEX.test(withoutPort) || withoutPort.includes("..")) {
    return "";
  }
  return withoutPort;
}

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateLanIp(host) {
  const m = IPV4_REGEX.exec(host);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const c = Number(m[3]);
  const d = Number(m[4]);
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return false;
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * Resolves a request hostname into:
 * - { type: "platform" } for root domain / www / localhost / dev LAN IPs
 * - { type: "business", businessSlug } for <businessSlug>.<rootDomain>
 * - { type: "branch", businessSlug, branchSlug } for <branchSlug>.<businessSlug>.<rootDomain>
 * - { type: "custom", host } for any other valid external hostname
 */
export function resolveStorefrontHost(rawHost) {
  const host = normalizeRequestHost(rawHost);
  if (!host) return { type: "invalid", host: "" };

  const rootDomain = getPlatformRootDomain();
  if (
    host === rootDomain ||
    host === `www.${rootDomain}` ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    (process.env.NODE_ENV !== "production" && isPrivateLanIp(host))
  ) {
    return { type: "platform", host };
  }

  const suffix = `.${rootDomain}`;
  if (host.endsWith(suffix)) {
    const sub = host.slice(0, -suffix.length);
    const parts = sub.split(".").filter(Boolean);

    if (parts.length === 1) {
      const [businessSlug] = parts;
      if (!SLUG_REGEX.test(businessSlug) || RESERVED_SHOP_SLUGS.has(businessSlug)) {
        return { type: "invalid", host };
      }
      return { type: "business", host, businessSlug };
    }

    if (parts.length === 2) {
      const [branchSlug, businessSlug] = parts;
      if (
        !SLUG_REGEX.test(businessSlug) ||
        !SLUG_REGEX.test(branchSlug) ||
        RESERVED_SHOP_SLUGS.has(businessSlug)
      ) {
        return { type: "invalid", host };
      }
      return { type: "branch", host, businessSlug, branchSlug };
    }

    return { type: "invalid", host };
  }

  return { type: "custom", host };
}
