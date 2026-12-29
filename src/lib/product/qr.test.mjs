import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildPublicProductQrPath,
  buildPublicProductQrUrl,
  DEFAULT_BRAND_COLOR,
  extractQrRefFromInput,
  generateSecureQrRef,
  getQrPermissionsForSession,
  normalizeLabelSettings,
  sanitizeBrandColor,
  validateQrRef,
} from "./qrService.js";
import { ROLE_DEFAULT_PERMISSIONS, USER_ROLES } from "../auth/rbac.js";

function readRepoFile(relPath) {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
}

test("generateSecureQrRef produces unique opaque URL-safe tokens with strong entropy", () => {
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const ref = generateSecureQrRef();
    assert.match(ref, /^vv_[A-Za-z0-9_-]{22}$/);
    assert.equal(seen.has(ref), false, `Duplicate QR reference generated: ${ref}`);
    seen.add(ref);
  }
});

test("validateQrRef and extractQrRefFromInput accept valid refs/URLs and reject invalid or malicious inputs", () => {
  const validRef = generateSecureQrRef();
  assert.equal(validateQrRef(validRef).valid, true);
  assert.equal(validateQrRef(validRef).qrRef, validRef);

  assert.equal(extractQrRefFromInput(`/p/${validRef}`), validRef);
  assert.equal(
    extractQrRefFromInput(`https://vanigavalagam.example/p/${validRef}?src=label`),
    validRef
  );
  assert.equal(validateQrRef(`https://vanigavalagam.example/p/${validRef}`).qrRef, validRef);

  // Reject short, empty, whitespace, HTML/script injection, path traversal
  for (const bad of ["", "   ", "abc", "<script>alert(1)</script>", "../../etc/passwd", "a b c d e f", null, 123]) {
    assert.equal(validateQrRef(bad).valid, false, `Expected invalid for ${String(bad)}`);
  }
});

test("sanitizeBrandColor and normalizeLabelSettings enforce safe defaults", () => {
  assert.equal(sanitizeBrandColor("#1e40af"), "#1e40af");
  assert.equal(sanitizeBrandColor("javascript:alert(1)"), DEFAULT_BRAND_COLOR);
  assert.equal(sanitizeBrandColor("red"), DEFAULT_BRAND_COLOR);

  const settings = normalizeLabelSettings({
    showSku: true,
    showStock: true,
    brandColor: "#invalid",
    showPriceOnLabel: false,
  });
  assert.equal(settings.showSku, true);
  assert.equal(settings.showStock, true);
  assert.equal(settings.showPriceOnLabel, false);
  assert.equal(settings.brandColor, DEFAULT_BRAND_COLOR);
  assert.equal(settings.showContact, true);
});

test("buildPublicProductQrPath and URL encode safely", () => {
  const ref = "vv_test-Ref_123456";
  assert.equal(buildPublicProductQrPath(ref), `/p/${ref}`);
  assert.equal(
    buildPublicProductQrUrl(ref, "https://store.example.com/"),
    `https://store.example.com/p/${ref}`
  );
});

test("RBAC grants QR management only to authorized roles and preserves read/print for staff", () => {
  assert.ok(ROLE_DEFAULT_PERMISSIONS.BUSINESS_OWNER.includes("product:qr:manage"));
  assert.ok(ROLE_DEFAULT_PERMISSIONS.BUSINESS_ADMIN.includes("product:qr:manage"));
  assert.ok(ROLE_DEFAULT_PERMISSIONS.BRANCH_MANAGER.includes("product:qr:manage"));
  assert.equal(ROLE_DEFAULT_PERMISSIONS.CASHIER.includes("product:qr:manage"), false);
  assert.ok(ROLE_DEFAULT_PERMISSIONS.CASHIER.includes("product:qr:read"));
  assert.ok(ROLE_DEFAULT_PERMISSIONS.CASHIER.includes("product:qr:print"));

  const ownerPerms = getQrPermissionsForSession({
    user: { role: USER_ROLES.BUSINESS_OWNER, permissions: ROLE_DEFAULT_PERMISSIONS.BUSINESS_OWNER },
  });
  assert.equal(ownerPerms.canRead, true);
  assert.equal(ownerPerms.canManage, true);
  assert.equal(ownerPerms.canPrint, true);
  assert.equal(ownerPerms.isBusinessWide, true);

  const cashierPerms = getQrPermissionsForSession({
    user: { role: USER_ROLES.CASHIER, permissions: ROLE_DEFAULT_PERMISSIONS.CASHIER },
  });
  assert.equal(cashierPerms.canRead, true);
  assert.equal(cashierPerms.canManage, false);
  assert.equal(cashierPerms.canPrint, true);
  assert.equal(cashierPerms.isBusinessWide, false);
});

test("Automatic QR generation runs only after product creation and updates preserve QR identity", () => {
  const createRoute = readRepoFile("src/app/api/v1/products/route.js");
  const updateRoute = readRepoFile("src/app/api/v1/products/[productId]/route.js");

  const createIdx = createRoute.indexOf("createProductForBusiness(");
  const qrIdx = createRoute.indexOf("createOrReplaceProductQr(");
  assert.ok(createIdx > -1 && qrIdx > createIdx, "Auto QR must run strictly AFTER product is created");
  assert.match(createRoute, /source:\s*"AUTO"/);
  assert.match(createRoute, /allowReplace:\s*false/);

  // Product PATCH must never regenerate or replace QR
  assert.equal(updateRoute.includes("createOrReplaceProductQr"), false);
});

test("QR service prevents duplicate/reused refs, cross-business leakage, and logs audit events", () => {
  const svc = readRepoFile("src/lib/product/qrService.js");

  // Uniqueness checks ALL records (not just ACTIVE), preventing reuse of old/deactivated refs
  assert.match(svc, /isQrRefAlreadyUsed/);
  assert.match(svc, /QR_ALREADY_EXISTS/);
  assert.match(svc, /result:\s*"REPLACED"/);
  assert.match(svc, /result:\s*"DEACTIVATED"/);

  // Public resolver checks both product and business active state & businessId match
  assert.match(svc, /!product\.isActive/);
  assert.match(svc, /!business\.isActive/);
  assert.match(svc, /product\.businessId !== business\.id/);
  assert.match(svc, /product\.businessId !== activeMapping\.businessId/);

  // Never exposes costPrice or internal IDs in public response
  const publicBlock = svc.slice(svc.indexOf("export async function resolvePublicProductByQrRef"));
  const returnBlock = publicBlock.slice(publicBlock.indexOf("return {\n    ok: true"), publicBlock.indexOf("export async function resolvePosProductByQrRef"));
  assert.equal(returnBlock.includes("costPrice"), false);
  assert.equal(returnBlock.includes("productId"), false);
  assert.equal(returnBlock.includes("businessId"), false);
  assert.equal(returnBlock.includes("quantityOnHand"), false);

  // POS resolver enforces tenant isolation, branch authorization, active product, and branch-scoped inventory
  assert.match(svc, /CROSS_BUSINESS_QR/);
  assert.match(svc, /PRODUCT_ARCHIVED/);
  assert.match(svc, /WRONG_BRANCH_PRODUCT/);
  assert.match(svc, /Q_GET_INVENTORY_FOR_POS_QR/);

  // Audit actions recorded
  assert.match(svc, /QR_GENERATED/);
  assert.match(svc, /QR_MANUALLY_ASSIGNED/);
  assert.match(svc, /QR_REPLACED/);
  assert.match(svc, /QR_DEACTIVATED/);
});

test("Public QR endpoint and page enforce rate limiting, dynamic rendering, and middleware bypass", () => {
  const api = readRepoFile("src/app/api/v1/public/qr/[qrRef]/route.js");
  const page = readRepoFile("src/app/p/[qrRef]/page.jsx");
  const mw = readRepoFile("src/middleware.js");

  assert.match(api, /checkRateLimit\(/);
  assert.match(api, /no-store/);
  assert.match(api, /X-Content-Type-Options/);

  assert.match(page, /dynamic\s*=\s*"force-dynamic"/);
  assert.match(page, /revalidate\s*=\s*0/);
  assert.match(page, /resolvePublicProductByQrRef/);

  assert.match(mw, /"\/p"/);
});

test("POS QR resolve route and terminal reuse existing POS cart and auth controls", () => {
  const posRoute = readRepoFile("src/app/api/v1/pos/qr/resolve/route.js");
  const posClient = readRepoFile("src/components/pos/PosTerminalClient.jsx");
  const posModal = readRepoFile("src/components/pos/PosQrScannerModal.jsx");

  assert.match(posRoute, /getServerSession\(\)/);
  assert.match(posRoute, /getPosPermissionsForSession/);
  assert.match(posRoute, /resolvePosProductByQrRef/);

  assert.match(posClient, /PosQrScannerModal/);
  assert.match(posClient, /handleQrProductResolved/);
  assert.match(posModal, /\/api\/v1\/pos\/qr\/resolve/);
  assert.match(posModal, /QrScannerEngine/);
});
