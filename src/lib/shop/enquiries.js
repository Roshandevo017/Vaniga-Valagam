const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const ENQUIRY_TYPES = [
  { id: "CUSTOMER", label: "Customer Enquiry" },
  { id: "PRODUCT", label: "Product Enquiry" },
  { id: "GENERAL", label: "General Business Enquiry" },
];

export const ENQUIRY_STATUSES = [
  "NEW",
  "IN_PROGRESS",
  "WAITING_CUSTOMER",
  "RESOLVED",
  "CONVERTED",
  "CLOSED",
];

const TYPE_IDS = new Set(ENQUIRY_TYPES.map((t) => t.id));
const STATUS_IDS = new Set(ENQUIRY_STATUSES);

function isValidUuid(value) {
  return UUID_REGEX.test(String(value || "").trim());
}

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

function cleanSingleLine(value, maxLen) {
  return cleanText(value, maxLen).replace(/\n+/g, " ").trim();
}

export function normalizeStoreEnquiries(rawEnquiries) {
  if (!Array.isArray(rawEnquiries)) return [];
  return rawEnquiries
    .filter((e) => e && typeof e === "object" && e.id)
    .map((e) => ({
      id: String(e.id),
      type: TYPE_IDS.has(e.type) ? e.type : "GENERAL",
      status: STATUS_IDS.has(e.status) ? e.status : "NEW",
      customerName: cleanSingleLine(e.customerName || "Customer", 120),
      customerPhone: cleanSingleLine(e.customerPhone || "", 30),
      customerEmail: cleanSingleLine(e.customerEmail || "", 255),
      productId: e.productId && isValidUuid(e.productId) ? String(e.productId) : null,
      productName: cleanSingleLine(e.productName || "", 160),
      subject: cleanSingleLine(e.subject || "Storefront Enquiry", 160),
      message: cleanText(e.message || "", 2000),
      assignedToUserId:
        e.assignedToUserId && isValidUuid(e.assignedToUserId)
          ? String(e.assignedToUserId)
          : null,
      assignedToName: cleanSingleLine(e.assignedToName || "", 120),
      followUpDate: ISO_DATE_REGEX.test(String(e.followUpDate || "")) ? String(e.followUpDate) : "",
      internalNotes: Array.isArray(e.internalNotes) ? e.internalNotes : [],
      responses: Array.isArray(e.responses) ? e.responses : [],
      convertedCustomerId:
        e.convertedCustomerId && isValidUuid(e.convertedCustomerId)
          ? String(e.convertedCustomerId)
          : null,
      createdAt: e.createdAt || null,
      updatedAt: e.updatedAt || null,
    }))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export function validateEnquiryCreatePayload(input) {
  const fieldErrors = {};
  const type = String(input?.type || "GENERAL").trim().toUpperCase();
  const customerName = cleanSingleLine(input?.customerName || "", 120);
  const customerPhone = cleanSingleLine(input?.customerPhone || "", 30);
  const customerEmail = cleanSingleLine(input?.customerEmail || "", 255);
  const subject = cleanSingleLine(input?.subject || "", 160) || "Storefront Enquiry";
  const message = cleanText(input?.message || "", 2000);
  const productId = input?.productId ? String(input.productId).trim() : null;

  if (!TYPE_IDS.has(type)) {
    fieldErrors.type = "Invalid enquiry type.";
  }
  if (customerName.length < 2) {
    fieldErrors.customerName = "Customer name must be at least 2 characters.";
  }
  if (!customerPhone && !customerEmail) {
    fieldErrors.customerPhone = "Provide at least a phone number or email address.";
  }
  if (message.length < 3) {
    fieldErrors.message = "Enquiry message must be at least 3 characters.";
  }
  if (productId && !isValidUuid(productId)) {
    fieldErrors.productId = "Invalid product identifier.";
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
      type,
      customerName,
      customerPhone,
      customerEmail,
      subject,
      message,
      productId,
    },
  };
}
