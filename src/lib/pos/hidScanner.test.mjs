import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHidScanController } from "./hidScanner.js";

function readRepoFile(relPath) {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
}

function feedBurst(controller, payload, { startTs = 1000, intervalMs = 12, suffix = "Enter", fromDedicatedInput = false } = {}) {
  let ts = startTs;
  for (const ch of payload) {
    const res = controller.handleKey({ key: ch, now: ts, fromDedicatedInput });
    assert.equal(res.emitted, false);
    ts += intervalMs;
  }
  if (!suffix) return { emitted: false, lastTs: ts };
  return controller.handleKey({ key: suffix, now: ts, fromDedicatedInput });
}

test("USB HID fast-burst scan with Enter suffix emits exact QR payload", () => {
  const ctrl = createHidScanController({ duplicateCooldownMs: 1500 });
  const payload = "vv_AbCdEfGhIjKlMnOpQrStUv";
  const result = feedBurst(ctrl, payload, { intervalMs: 10, suffix: "Enter" });
  assert.equal(result.emitted, true);
  assert.equal(result.value, payload);
  assert.equal(result.source, "suffix");
  ctrl.destroy();
});

test("Wireless HID fast-burst scan with Tab suffix emits exact QR payload", () => {
  const ctrl = createHidScanController();
  const payload = "vv_Wireless1234567890abcd";
  const result = feedBurst(ctrl, payload, { intervalMs: 15, suffix: "Tab" });
  assert.equal(result.emitted, true);
  assert.equal(result.value, payload);
  assert.equal(result.source, "suffix");
  ctrl.destroy();
});

test("Bluetooth HID fast-burst scan with full /p/ URL emits intact URL for server extraction", () => {
  const ctrl = createHidScanController();
  const url = "https://store.example.com/p/vv_BtHidTestPayload_12345";
  const result = feedBurst(ctrl, url, { intervalMs: 20, suffix: "Enter" });
  assert.equal(result.emitted, true);
  assert.equal(result.value, url);
  ctrl.destroy();
});

test("Duplicate scan within cooldown is suppressed, then accepted after cooldown", () => {
  const ctrl = createHidScanController({ duplicateCooldownMs: 1000 });
  const payload = "vv_DupCheckPayload_123456";

  const first = feedBurst(ctrl, payload, { startTs: 1000, intervalMs: 10, suffix: "Enter" });
  assert.equal(first.emitted, true);

  const dup = feedBurst(ctrl, payload, { startTs: 1400, intervalMs: 10, suffix: "Enter" });
  assert.equal(dup.emitted, false);
  assert.equal(dup.reason, "duplicate");

  const after = feedBurst(ctrl, payload, { startTs: 2600, intervalMs: 10, suffix: "Enter" });
  assert.equal(after.emitted, true);
  ctrl.destroy();
});

test("Human-paced typing is not treated as a global HID scan", () => {
  const ctrl = createHidScanController({ maxKeyIntervalMs: 80 });
  const result = feedBurst(ctrl, "vv_SlowHumanTyping_123", {
    startTs: 1000,
    intervalMs: 220,
    suffix: "Enter",
    fromDedicatedInput: false,
  });
  assert.equal(result.emitted, false);
  assert.equal(result.reason, "human_typing");
  ctrl.destroy();
});

test("Modifier shortcuts (Ctrl/Alt/Meta) are ignored and never buffered", () => {
  const ctrl = createHidScanController();
  const res1 = ctrl.handleKey({ key: "k", ctrlKey: true, now: 1000 });
  const res2 = ctrl.handleKey({ key: "p", metaKey: true, now: 1010 });
  const res3 = ctrl.handleKey({ key: "s", altKey: true, now: 1020 });
  assert.equal(res1.reason, "modifier");
  assert.equal(res2.reason, "modifier");
  assert.equal(res3.reason, "modifier");
  assert.equal(ctrl.getBuffer(), "");
  ctrl.destroy();
});

test("No-Enter suffix fallback emits after fast burst goes idle", async () => {
  const ctrl = createHidScanController({
    minLength: 6,
    maxKeyIntervalMs: 80,
    idleFallbackMs: 60,
  });
  const payload = "vv_NoEnterBurst_123456";
  const emitted = await new Promise((resolve) => {
    let ts = Date.now();
    for (const ch of payload) {
      ctrl.handleKey({
        key: ch,
        now: ts,
        onIdleEmit: (res) => resolve(res),
      });
      ts += 10;
    }
    setTimeout(() => resolve({ emitted: false }), 300);
  });
  assert.equal(emitted.emitted, true);
  assert.equal(emitted.value, payload);
  assert.equal(emitted.source, "idle_fallback");
  ctrl.destroy();
});

test("POS modal defaults to physical HID scanner mode without camera APIs or auto-open", () => {
  const modal = readRepoFile("src/components/pos/PosQrScannerModal.jsx");
  const posClient = readRepoFile("src/components/pos/PosTerminalClient.jsx");

  // Modal must return null when closed, pass onDismiss to ModalDialog, and never call getUserMedia directly
  assert.match(modal, /if\s*\(!open\)\s*return\s+null;/);
  assert.match(modal, /onDismiss=\{onClose\}/);
  assert.equal(modal.includes("getUserMedia"), false);
  assert.match(modal, /showOptionalCamera,\s*setShowOptionalCamera\]\s*=\s*useState\(false\)/);
  assert.match(modal, /dynamic\(\s*\(\)\s*=>\s*import\("@\/components\/product\/QrScannerEngine"\)/);
  assert.match(modal, /createHidScanController/);
  assert.match(modal, /\/api\/v1\/pos\/qr\/resolve/);

  // POS terminal starts closed and conditionally mounts PosQrScannerModal only on explicit Scan QR click
  assert.match(posClient, /const \[qrScannerOpen, setQrScannerOpen\] = useState\(false\);/);
  assert.match(posClient, /onClick=\{\(\) => setQrScannerOpen\(true\)\}/);
  assert.match(posClient, /\{qrScannerOpen\s*\?\s*\(\s*<PosQrScannerModal/);
  assert.match(posClient, /handleQrProductResolved/);
});

test("Customer Pickup Reservation QR system remains strictly isolated from Product QR", () => {
  const pickupQr = readRepoFile("src/components/shop/PickupQrCode.jsx");
  const pickupSvc = readRepoFile("src/lib/pickup/service.js");
  const pickupModal = readRepoFile("src/components/pos/PosReservationVerifyModal.jsx");
  const pickupActions = readRepoFile("src/app/api/v1/pickup/actions/route.js");
  const productQrSvc = readRepoFile("src/lib/product/qrService.js");

  // Distinct storage targetType and payload prefixes
  assert.match(pickupSvc, /PICKUP_TARGET_TYPE\s*=\s*"STORE_RESERVATION"/);
  assert.match(productQrSvc, /QR_TARGET_TYPE\s*=\s*"PRODUCT_QR"/);
  assert.match(pickupModal, /VV-PICKUP:/);
  assert.match(pickupQr, /VV-PICKUP:/);
  assert.match(pickupActions, /VERIFY_OTP/);
  assert.match(pickupActions, /CONVERT_TO_SALE/);

  // Zero cross-imports between Pickup Reservation QR and Product QR
  assert.equal(pickupSvc.includes("qrService"), false);
  assert.equal(pickupModal.includes("PosQrScannerModal"), false);
  assert.equal(pickupModal.includes("hidScanner"), false);
  assert.equal(pickupModal.includes("/api/v1/pos/qr/resolve"), false);
  assert.equal(productQrSvc.includes("STORE_RESERVATION"), false);
  assert.equal(productQrSvc.includes("VV-PICKUP"), false);
});

test("POS HID scanner reads live DOM input synchronously and supports paste-style scans", () => {
  const modal = readRepoFile("src/components/pos/PosQrScannerModal.jsx");
  assert.match(modal, /const latestValueRef = useRef\(""\);/);
  assert.match(modal, /e\.currentTarget\?\.value \?\? inputRef\.current\?\.value \?\? latestValueRef\.current/);
  assert.match(modal, /function handleHidPaste\(/);
  assert.match(modal, /onPaste=\{handleHidPaste\}/);
  assert.match(modal, /onUploadError=/);
  assert.match(modal, /maxKeyIntervalMs:\s*100/);
});

test("QrScannerEngine supports SVG, white background fill, quiet-zone padding, multi-scale decode, and separate upload errors", () => {
  const engine = readRepoFile("src/components/product/QrScannerEngine.jsx");
  assert.match(engine, /image\/svg\+xml/);
  assert.match(engine, /ctx\.fillStyle = "#ffffff";/);
  assert.match(engine, /ctx\.fillRect\(0, 0, canvas\.width, canvas\.height\);/);
  assert.match(engine, /inversionAttempts:\s*"attemptBoth"/);
  assert.match(engine, /decodeCanvasWithFallbacks/);
  assert.match(engine, /onUploadError/);
  assert.match(engine, /BarcodeDetector/);
});

test("PosTerminalClient performs atomic duplicate and stock checks inside functional setCart updater", () => {
  const posClient = readRepoFile("src/components/pos/PosTerminalClient.jsx");
  const start = posClient.indexOf("function handleQrProductResolved(");
  const end = posClient.indexOf("function updateCartQty(", start);
  const body = posClient.slice(start, end);
  assert.match(body, /setCart\(\(prev\)\s*=>\s*\{[\s\S]*const existing = prev\.find\(/);
  assert.equal(body.includes("const existing = cart.find("), false);
});

