export const PAYMENT_GATEWAY_PROVIDERS = [
  { id: "MOCK_SANDBOX", label: "Mock Payment Gateway (Development Only)", isMock: true },
];

export const PAYMENT_STATUS_OPTIONS = [
  "PENDING",
  "PAID",
  "FAILED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
];

export const REFUND_STATUS_OPTIONS = ["NONE", "PENDING", "PROCESSED", "FAILED"];

export const MOCK_PAYMENT_OUTCOMES = [
  { id: "SUCCESS", label: "Mock Successful Payment" },
  { id: "PENDING", label: "Mock Pending Payment" },
  { id: "FAILED", label: "Mock Failed Payment" },
];

const OUTCOME_IDS = new Set(MOCK_PAYMENT_OUTCOMES.map((o) => o.id));

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, " ").replace(/\n+/g, " ").trim().slice(0, maxLen);
}

export function normalizePaymentConfig(rawConfig) {
  const src = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
  const cod = src.cod && typeof src.cod === "object" ? src.cod : {};
  const mockOnline =
    src.mockOnline && typeof src.mockOnline === "object" ? src.mockOnline : {};

  const maxCod =
    cod.maxOrderAmount !== null &&
    cod.maxOrderAmount !== undefined &&
    cod.maxOrderAmount !== ""
      ? Math.max(0, Number(cod.maxOrderAmount))
      : null;

  const defaultOutcome = String(mockOnline.defaultOutcome || "SUCCESS")
    .trim()
    .toUpperCase();

  return {
    gatewayProvider: String(src.gatewayProvider || "MOCK_SANDBOX").toUpperCase(),
    cod: {
      isEnabled: cod.isEnabled !== false,
      label: cleanText(cod.label || "Cash on Delivery", 60) || "Cash on Delivery",
      instructions: cleanText(
        cod.instructions || "Pay in cash when your order is delivered.",
        200
      ),
      maxOrderAmount: Number.isFinite(maxCod) ? maxCod : null,
    },
    mockOnline: {
      isEnabled: mockOnline.isEnabled !== false,
      label:
        cleanText(mockOnline.label || "Mock Online Payment (Dev Sandbox)", 80) ||
        "Mock Online Payment (Dev Sandbox)",
      defaultOutcome: OUTCOME_IDS.has(defaultOutcome) ? defaultOutcome : "SUCCESS",
      allowOutcomeSelection: mockOnline.allowOutcomeSelection !== false,
    },
    refundPolicyNote: cleanText(src.refundPolicyNote || "", 300),
  };
}

export function validatePaymentConfigPayload(input) {
  const fieldErrors = {};
  const src = input && typeof input === "object" ? input : {};
  const cod = src.cod && typeof src.cod === "object" ? src.cod : {};
  const mockOnline =
    src.mockOnline && typeof src.mockOnline === "object" ? src.mockOnline : {};

  const codEnabled = cod.isEnabled !== false;
  const mockEnabled = mockOnline.isEnabled !== false;
  if (!codEnabled && !mockEnabled) {
    fieldErrors.paymentMethods =
      "Enable at least one payment method (Cash on Delivery or Mock Online Payment).";
  }

  let maxOrderAmount = null;
  if (
    cod.maxOrderAmount !== null &&
    cod.maxOrderAmount !== undefined &&
    cod.maxOrderAmount !== ""
  ) {
    const parsed = Number(cod.maxOrderAmount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      fieldErrors["cod.maxOrderAmount"] = "COD maximum order amount must be 0 or greater.";
    } else {
      maxOrderAmount = Math.round(parsed * 100) / 100;
    }
  }

  const defaultOutcome = String(mockOnline.defaultOutcome || "SUCCESS")
    .trim()
    .toUpperCase();
  if (!OUTCOME_IDS.has(defaultOutcome)) {
    fieldErrors["mockOnline.defaultOutcome"] =
      "Mock payment default outcome must be SUCCESS, PENDING, or FAILED.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 422,
      code: "VALIDATION_ERROR",
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      gatewayProvider: "MOCK_SANDBOX",
      cod: {
        isEnabled: codEnabled,
        label: cleanText(cod.label || "Cash on Delivery", 60) || "Cash on Delivery",
        instructions: cleanText(
          cod.instructions || "Pay in cash when your order is delivered.",
          200
        ),
        maxOrderAmount,
      },
      mockOnline: {
        isEnabled: mockEnabled,
        label:
          cleanText(mockOnline.label || "Mock Online Payment (Dev Sandbox)", 80) ||
          "Mock Online Payment (Dev Sandbox)",
        defaultOutcome,
        allowOutcomeSelection: mockOnline.allowOutcomeSelection !== false,
      },
      refundPolicyNote: cleanText(src.refundPolicyNote || "", 300),
    },
  };
}

export function generateMockTransactionReference(prefix = "MOCK-DEV") {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

/**
 * Provider-agnostic mock payment processor for development.
 * Replaceable with a real payment gateway adapter without changing SaleOrder/SalePayment.
 */
export function processMockPayment({ outcome = "SUCCESS", amount = 0 }) {
  const norm = String(outcome || "SUCCESS").trim().toUpperCase();
  const referenceNumber = generateMockTransactionReference("MOCK-DEV");

  if (norm === "FAILED") {
    return {
      ok: false,
      status: 402,
      paymentStatus: "FAILED",
      paidAmount: 0,
      referenceNumber,
      isMock: true,
      gatewayLabel: "MOCK_SANDBOX (Development Only)",
      error: `Mock payment failed (Ref: ${referenceNumber}). No real bank transaction occurred.`,
    };
  }

  if (norm === "PENDING") {
    return {
      ok: true,
      status: 201,
      paymentStatus: "PENDING",
      paidAmount: 0,
      referenceNumber,
      isMock: true,
      gatewayLabel: "MOCK_SANDBOX (Development Only)",
      message: `Mock payment marked pending (Ref: ${referenceNumber}).`,
    };
  }

  return {
    ok: true,
    status: 201,
    paymentStatus: "PAID",
    paidAmount: Number(amount || 0),
    referenceNumber,
    isMock: true,
    gatewayLabel: "MOCK_SANDBOX (Development Only)",
    message: `Mock payment succeeded (Ref: ${referenceNumber}).`,
  };
}
