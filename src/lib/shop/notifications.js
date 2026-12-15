export const NOTIFICATION_CHANNELS = [
  { id: "EMAIL", label: "Email" },
  { id: "SMS", label: "SMS" },
  { id: "WHATSAPP", label: "WhatsApp" },
];

export const NOTIFICATION_EVENTS = [
  {
    id: "NEW_ORDER",
    label: "New Order",
    defaultSubject: "New Order {{orderNumber}} Received | {{shopName}}",
    defaultBody: "Hi {{customerName}}, we received your order {{orderNumber}} for {{amount}}.",
  },
  {
    id: "ORDER_CONFIRMATION",
    label: "Order Confirmation",
    defaultSubject: "Order {{orderNumber}} Confirmed | {{shopName}}",
    defaultBody: "Hi {{customerName}}, your order {{orderNumber}} is confirmed and being prepared.",
  },
  {
    id: "PAYMENT_STATUS",
    label: "Payment Status",
    defaultSubject: "Payment Update for Order {{orderNumber}} | {{shopName}}",
    defaultBody: "Hi {{customerName}}, payment status for order {{orderNumber}} is {{status}}.",
  },
  {
    id: "ORDER_DISPATCH",
    label: "Order Dispatch",
    defaultSubject: "Order {{orderNumber}} Dispatched | {{shopName}}",
    defaultBody: "Hi {{customerName}}, your order {{orderNumber}} has been dispatched.",
  },
  {
    id: "DELIVERY_UPDATES",
    label: "Delivery Updates",
    defaultSubject: "Delivery Update for Order {{orderNumber}} | {{shopName}}",
    defaultBody: "Hi {{customerName}}, your order {{orderNumber}} delivery status: {{status}}.",
  },
  {
    id: "CANCELLATION",
    label: "Cancellation",
    defaultSubject: "Order {{orderNumber}} Cancelled | {{shopName}}",
    defaultBody: "Hi {{customerName}}, your order {{orderNumber}} has been cancelled.",
  },
  {
    id: "RETURN_AND_REFUND",
    label: "Return & Refund",
    defaultSubject: "Refund Update for Order {{orderNumber}} | {{shopName}}",
    defaultBody: "Hi {{customerName}}, your return/refund for {{orderNumber}} ({{amount}}) is {{status}}.",
  },
  {
    id: "PROMOTIONAL",
    label: "Promotional Notifications",
    defaultSubject: "Special Offer from {{shopName}}",
    defaultBody: "Hi {{customerName}}, check out our latest offers at {{shopName}}!",
  },
  {
    id: "ENQUIRY_RESPONSE",
    label: "Customer Enquiry Responses",
    defaultSubject: "Response to Your Enquiry | {{shopName}}",
    defaultBody: "Hi {{customerName}}, thank you for contacting {{shopName}}. {{message}}",
  },
];

function cleanText(value, maxLen) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

export function normalizeNotificationConfig(rawConfig) {
  const src = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
  const prefs = src.preferences && typeof src.preferences === "object" ? src.preferences : {};
  const rawEvents = src.events && typeof src.events === "object" ? src.events : {};

  const events = {};
  for (const def of NOTIFICATION_EVENTS) {
    const ev = rawEvents[def.id] && typeof rawEvents[def.id] === "object" ? rawEvents[def.id] : {};
    const ch = ev.channels && typeof ev.channels === "object" ? ev.channels : {};
    events[def.id] = {
      isEnabled: ev.isEnabled !== false,
      channels: {
        EMAIL: ch.EMAIL !== false,
        SMS: Boolean(ch.SMS),
        WHATSAPP: Boolean(ch.WHATSAPP),
      },
      subject: cleanText(ev.subject || def.defaultSubject, 160) || def.defaultSubject,
      templateBody: cleanText(ev.templateBody || def.defaultBody, 1000) || def.defaultBody,
    };
  }

  const maxRetries = Math.max(0, Math.min(5, Math.floor(Number(prefs.maxRetries ?? 3))));

  return {
    preferences: {
      emailEnabled: prefs.emailEnabled !== false,
      smsEnabled: Boolean(prefs.smsEnabled),
      whatsappEnabled: Boolean(prefs.whatsappEnabled),
      maxRetries,
    },
    events,
  };
}

export function validateNotificationConfigPayload(input) {
  const normalized = normalizeNotificationConfig(input);
  return { ok: true, data: normalized };
}

export function renderNotificationTemplate(template, vars = {}) {
  return String(template || "").replace(/\{\{(\w+)\}\}/g, (_m, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ""
  );
}

/**
 * Provider-agnostic channel dispatch interface for Email, SMS, and WhatsApp.
 * Does not send external messages unless external providers are explicitly configured.
 */
export function simulateChannelDispatch({ channel, recipient, subject, body }) {
  if (!recipient) {
    return {
      ok: false,
      status: "FAILED",
      error: `Missing ${channel} recipient.`,
    };
  }
  return {
    ok: true,
    status: "QUEUED_SIMULATED",
    channel,
    recipient,
    subject,
    preview: String(body || "").slice(0, 140),
  };
}
