import crypto from "node:crypto";

const MAX_SAVED_ADDRESSES = 15;

const VALID_ADDRESS_TYPES = new Set(["HOME", "WORK", "OTHER"]);

export function normalizeAddressType(rawType, label) {
  const upper = String(rawType || label || "").trim().toUpperCase();
  if (VALID_ADDRESS_TYPES.has(upper)) return upper;
  if (upper.includes("WORK") || upper.includes("OFFICE")) return "WORK";
  if (upper.includes("HOME")) return "HOME";
  return "OTHER";
}

export function normalizeAddressRecord(raw = {}, fallback = {}) {
  const id = String(raw.id || "").trim() || crypto.randomUUID();
  const houseNumber = String(raw.houseNumber ?? raw.flatNumber ?? "").trim().slice(0, 80);
  const street = String(raw.street ?? "").trim().slice(0, 120);
  const area = String(raw.area ?? "").trim().slice(0, 120);
  const landmark = String(raw.landmark ?? "").trim().slice(0, 120);
  const composedLine1 = [houseNumber, street, area].filter(Boolean).join(", ");
  const line1 = String(raw.line1 ?? raw.addressLine1 ?? composedLine1).trim().slice(0, 255);
  const addressType = normalizeAddressType(raw.addressType, raw.label || fallback.label);
  const defaultLabel = addressType === "WORK" ? "Work" : addressType === "HOME" ? "Home" : "Other";
  return {
    id,
    label: String(raw.label || fallback.label || defaultLabel).trim().slice(0, 40) || defaultLabel,
    addressType,
    fullName: String(raw.fullName ?? fallback.fullName ?? "").trim().slice(0, 120),
    phone: String(raw.phone ?? fallback.phone ?? "").trim().slice(0, 30),
    alternatePhone: String(raw.alternatePhone ?? "").trim().slice(0, 30),
    houseNumber,
    street,
    area,
    landmark,
    line1,
    line2: String(raw.line2 ?? raw.addressLine2 ?? landmark).trim().slice(0, 200),
    city: String(raw.city ?? "").trim().slice(0, 100),
    district: String(raw.district ?? "").trim().slice(0, 100),
    state: String(raw.state ?? "").trim().slice(0, 100),
    postalCode: String(raw.postalCode ?? raw.pincode ?? "").trim().slice(0, 20),
    country: String(raw.country || "India").trim().slice(0, 60) || "India",
    isDefault: Boolean(raw.isDefault),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function ensureSingleDefaultAddress(addresses = []) {
  if (!addresses.length) return [];
  let seenDefault = false;
  const normalized = addresses.map((addr) => {
    if (addr.isDefault && !seenDefault) {
      seenDefault = true;
      return addr;
    }
    return { ...addr, isDefault: false };
  });
  if (!seenDefault) {
    normalized[0] = { ...normalized[0], isDefault: true };
  }
  return normalized;
}

export function parseCustomerPreferencesAndAddresses(rawJson, legacyCustomer = null) {
  let parsed = {};
  if (rawJson && typeof rawJson === "string") {
    try {
      const obj = JSON.parse(rawJson);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        parsed = obj;
      }
    } catch {
      parsed = {};
    }
  } else if (rawJson && typeof rawJson === "object" && !Array.isArray(rawJson)) {
    parsed = rawJson;
  }

  const preferences = {
    email: Boolean(parsed.email),
    sms: Boolean(parsed.sms),
    orderUpdates: parsed.orderUpdates !== false,
  };

  let addresses = Array.isArray(parsed.savedAddresses)
    ? parsed.savedAddresses
        .filter((a) => a && typeof a === "object" && (a.line1 || a.addressLine1))
        .slice(0, MAX_SAVED_ADDRESSES)
        .map((a) => normalizeAddressRecord(a, legacyCustomer || {}))
    : [];

  if (addresses.length === 0 && legacyCustomer?.addressLine1) {
    addresses = [
      normalizeAddressRecord(
        {
          id: "primary-profile",
          label: "Default",
          fullName: legacyCustomer.fullName || "",
          phone: legacyCustomer.phone || "",
          line1: legacyCustomer.addressLine1 || "",
          city: legacyCustomer.city || "",
          state: legacyCustomer.state || "",
          postalCode: legacyCustomer.postalCode || "",
          country: "India",
          isDefault: true,
        },
        legacyCustomer
      ),
    ];
  }

  return {
    preferences,
    addresses: ensureSingleDefaultAddress(addresses),
    raw: parsed,
  };
}

export function serializeCustomerPreferencesAndAddresses(existingRaw = {}, preferences = {}, addresses = []) {
  const base =
    existingRaw && typeof existingRaw === "object" && !Array.isArray(existingRaw)
      ? existingRaw
      : {};
  return JSON.stringify({
    ...base,
    email: Boolean(preferences.email),
    sms: Boolean(preferences.sms),
    orderUpdates: preferences.orderUpdates !== false,
    savedAddresses: ensureSingleDefaultAddress(addresses).slice(0, MAX_SAVED_ADDRESSES),
  });
}

export function validateAddressInput(input = {}) {
  const fullName = String(input.fullName || "").trim();
  const phone = String(input.phone || "").trim();
  const composedLine1 = [input.houseNumber, input.street, input.area].filter(Boolean).join(", ");
  const line1 = String(input.line1 ?? input.addressLine1 ?? composedLine1).trim();
  const city = String(input.city || "").trim();
  const state = String(input.state || "").trim();
  const postalCode = String(input.postalCode ?? input.pincode ?? "").trim();

  if (fullName.length < 2) return { ok: false, error: "Recipient full name is required." };
  if (phone.replace(/\D/g, "").length < 7) return { ok: false, error: "Valid mobile number is required." };
  if (line1.length < 3) return { ok: false, error: "Address line 1 is required." };
  if (city.length < 2) return { ok: false, error: "City is required." };
  if (state.length < 2) return { ok: false, error: "State is required." };
  if (postalCode && postalCode.length < 3) return { ok: false, error: "Enter a valid postal code." };
  return { ok: true };
}

export function upsertAddressInList(addresses = [], input = {}) {
  const list = Array.isArray(addresses) ? [...addresses] : [];
  const targetId = input.id ? String(input.id).trim() : null;
  const existingIdx = targetId ? list.findIndex((a) => a.id === targetId) : -1;

  if (existingIdx === -1 && list.length >= MAX_SAVED_ADDRESSES) {
    return { ok: false, error: `Maximum ${MAX_SAVED_ADDRESSES} saved addresses allowed.` };
  }

  const makeDefault = Boolean(input.isDefault) || list.length === 0;
  const record = normalizeAddressRecord({
    ...input,
    id: existingIdx >= 0 ? list[existingIdx].id : targetId || crypto.randomUUID(),
    isDefault: makeDefault,
    updatedAt: new Date().toISOString(),
  });

  let next =
    existingIdx >= 0
      ? list.map((a, idx) => (idx === existingIdx ? record : a))
      : [...list, record];

  if (makeDefault) {
    next = next.map((a) => ({ ...a, isDefault: a.id === record.id }));
  }

  return {
    ok: true,
    address: record,
    addresses: ensureSingleDefaultAddress(next),
  };
}

export function deleteAddressFromList(addresses = [], addressId) {
  const id = String(addressId || "").trim();
  if (!id) return { ok: false, error: "Address ID is required." };
  const exists = addresses.some((a) => a.id === id);
  if (!exists) return { ok: false, error: "Address not found." };
  const remaining = addresses.filter((a) => a.id !== id);
  return {
    ok: true,
    addresses: ensureSingleDefaultAddress(remaining),
  };
}

export function setDefaultAddressInList(addresses = [], addressId) {
  const id = String(addressId || "").trim();
  const exists = addresses.some((a) => a.id === id);
  if (!exists) return { ok: false, error: "Address not found." };
  return {
    ok: true,
    addresses: ensureSingleDefaultAddress(
      addresses.map((a) => ({ ...a, isDefault: a.id === id }))
    ),
  };
}
