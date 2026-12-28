import { isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "@/lib/auth/config";
import { ALLOWED_BUSINESS_TYPES } from "@/lib/auth/register";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { emitBusinessNotifications } from "@/lib/notifications/service";
import { getActiveSubscriptionForBusiness } from "@/lib/subscription/service";
import {
  GST_REGISTRATION_TYPES,
  isValidGstin,
  listGstRegistrationsForBusiness,
  normalizeGstin,
} from "./gstService";
import {
  extractStateFromGstin,
  normalizeIndianState,
} from "@/lib/tax/gstEngine";

const Q_GET_BUSINESS_DETAILS = `
  query GetBusinessDetails($id: UUID!) {
    business(id: $id) {
      id
      name
      slug
      businessType
      description
      logoUrl
      email
      phone
      addressLine1
      city
      state
      postalCode
      country
      timezone
      currency
      taxIdentifier
      gstRegistrationType
      taxRate
      operatingHours
      isActive
      createdAt
      updatedAt
    }
  }
`;

const M_UPDATE_BUSINESS_PROFILE = `
  mutation UpdateBusinessProfile(
    $id: UUID!
    $name: String!
    $businessType: String
    $description: String
    $logoUrl: String
    $email: String!
    $phone: String
    $addressLine1: String
    $city: String
    $state: String
    $postalCode: String
    $country: String!
    $timezone: String!
    $currency: String!
    $taxIdentifier: String
    $gstRegistrationType: String
    $taxRate: Float
    $operatingHours: String
    $updatedAt: Timestamp!
  ) {
    business_update(
      id: $id
      data: {
        name: $name
        businessType: $businessType
        description: $description
        logoUrl: $logoUrl
        email: $email
        phone: $phone
        addressLine1: $addressLine1
        city: $city
        state: $state
        postalCode: $postalCode
        country: $country
        timezone: $timezone
        currency: $currency
        taxIdentifier: $taxIdentifier
        gstRegistrationType: $gstRegistrationType
        taxRate: $taxRate
        operatingHours: $operatingHours
        updatedAt: $updatedAt
      }
    )
  }
`;

function cleanOptionalText(value, maxLen) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function isValidHttpUrl(value) {
  if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateBusinessUpdatePayload(body) {
  const allowed = new Set([
    "name",
    "businessType",
    "description",
    "logoUrl",
    "email",
    "phone",
    "addressLine1",
    "city",
    "state",
    "postalCode",
    "country",
    "timezone",
    "currency",
    "taxIdentifier",
    "gstRegistrationType",
    "taxRate",
    "operatingHours",
  ]);

  const unknown = Object.keys(body || {}).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    return { valid: false, message: "Unexpected fields in business update payload." };
  }

  const name = String(body?.name || "").trim();
  const businessType = cleanOptionalText(body?.businessType, 60);
  const description = cleanOptionalText(body?.description, 500);
  const logoUrl = cleanOptionalText(body?.logoUrl, 500);
  const email = normalizeEmail(body?.email);
  const phone = body?.phone ? normalizePhone(body.phone) : null;
  const addressLine1 = cleanOptionalText(body?.addressLine1, 255);
  const city = cleanOptionalText(body?.city, 100);
  const state = cleanOptionalText(body?.state, 100);
  const postalCode = cleanOptionalText(body?.postalCode, 20);
  const country = String(body?.country || "IN").trim().toUpperCase();
  const timezone = String(body?.timezone || "Asia/Kolkata").trim();
  const currency = String(body?.currency || "INR").trim().toUpperCase();
  const taxIdentifier = normalizeGstin(body?.taxIdentifier);
  const gstRegistrationType = body?.gstRegistrationType
    ? String(body.gstRegistrationType).trim().toUpperCase()
    : null;
  const operatingHours = cleanOptionalText(body?.operatingHours, 120);

  let taxRate = null;
  if (body?.taxRate !== null && body?.taxRate !== undefined && body?.taxRate !== "") {
    const parsedRate = Number(body.taxRate);
    if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      return { valid: false, message: "Tax rate must be between 0 and 100." };
    }
    taxRate = Math.round(parsedRate * 100) / 100;
  }

  if (name.length < 2 || name.length > 150) {
    return { valid: false, message: "Business name must be 2–150 characters." };
  }
  if (businessType && !ALLOWED_BUSINESS_TYPES.includes(businessType)) {
    return { valid: false, message: "Select a supported business type." };
  }
  if (logoUrl && !isValidHttpUrl(logoUrl)) {
    return { valid: false, message: "Logo URL must start with http://, https://, or /." };
  }
  if (!isValidEmail(email)) {
    return { valid: false, message: "Enter a valid business email address." };
  }
  if (phone && !isValidPhone(phone)) {
    return { valid: false, message: "Enter a valid E.164 phone number (e.g. +919840012345)." };
  }
  if (postalCode && country === "IN" && !/^[1-9][0-9]{5}$/.test(postalCode)) {
    return { valid: false, message: "Enter a valid 6-digit Indian PIN code." };
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    return { valid: false, message: "Country must be a 2-letter ISO code." };
  }
  if (!timezone || timezone.length > 60) {
    return { valid: false, message: "Enter a valid IANA timezone." };
  }
  if (typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function") {
    const validZones = Intl.supportedValuesOf("timeZone");
    if (!validZones.includes(timezone)) {
      return { valid: false, message: "Enter a valid IANA timezone (e.g. Asia/Kolkata)." };
    }
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { valid: false, message: "Currency must be a 3-letter ISO code." };
  }
  if (gstRegistrationType && !GST_REGISTRATION_TYPES.includes(gstRegistrationType)) {
    return {
      valid: false,
      message: "Select a valid GST registration type (Regular, Composition, Unregistered, SEZ, or ISD).",
    };
  }
  if (taxIdentifier && !isValidGstin(taxIdentifier)) {
    return {
      valid: false,
      message: "Enter a valid 15-character GSTIN (e.g. 33AABCU9603R1ZM).",
    };
  }
  if (gstRegistrationType === "UNREGISTERED" && taxIdentifier) {
    return {
      valid: false,
      message: "Unregistered businesses cannot set a GSTIN. Select Regular, Composition, SEZ, or ISD.",
    };
  }
  if (taxIdentifier && state) {
    const gstinState = extractStateFromGstin(taxIdentifier);
    const normState = normalizeIndianState(state);
    if (gstinState && normState && gstinState !== normState) {
      return {
        valid: false,
        message: `Primary GSTIN state code (${taxIdentifier.slice(0, 2)} · ${gstinState}) does not match business state "${state}".`,
      };
    }
  }

  return {
    valid: true,
    data: {
      name,
      businessType,
      description,
      logoUrl,
      email,
      phone,
      addressLine1,
      city,
      state,
      postalCode,
      country,
      timezone,
      currency,
      taxIdentifier,
      gstRegistrationType: gstRegistrationType || (taxIdentifier ? "REGULAR" : "UNREGISTERED"),
      taxRate,
      operatingHours,
    },
  };
}

export async function getBusinessDetailsById(businessId) {
  if (!businessId) return null;
  const [data, subscription, gstRegistrations] = await Promise.all([
    executeAdminGraphql(Q_GET_BUSINESS_DETAILS, { id: businessId }),
    getActiveSubscriptionForBusiness(businessId),
    listGstRegistrationsForBusiness(businessId),
  ]);
  if (!data?.business) return null;
  return {
    ...data.business,
    subscription,
    gstRegistrations,
  };
}

export async function updateBusinessDetails(businessId, input) {
  await executeAdminGraphql(M_UPDATE_BUSINESS_PROFILE, {
    id: businessId,
    ...input,
    updatedAt: new Date().toISOString(),
  });
  const updated = await getBusinessDetailsById(businessId);
  if (updated) {
    await emitBusinessNotifications({
      businessId,
      type: "BUSINESS",
      title: `Business profile updated`,
      message: `Details for "${updated.name}" were updated.`,
      referenceType: "BUSINESS",
      referenceId: businessId,
      actionUrl: "/dashboard/business",
    });
  }
  return updated;
}
