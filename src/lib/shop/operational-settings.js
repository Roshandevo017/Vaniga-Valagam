export const DEFAULT_OPERATIONAL_SETTINGS = {
  guestCheckout: true, registrationEnabled: true, stockVisibility: true,
  maintenanceMode: false, acceptingOrders: true, cancellationBefore: "PACKED",
  returnWindowDays: 14, productsPerPage: 24,
};

export function normalizeOperationalSettings(value = {}) {
  return { ...DEFAULT_OPERATIONAL_SETTINGS, ...Object.fromEntries(Object.keys(DEFAULT_OPERATIONAL_SETTINGS).filter(key => value[key] !== undefined).map(key => [key, value[key]])) };
}

export function validateOperationalSettings(value) {
  const result = normalizeOperationalSettings(value);
  for (const key of ["guestCheckout", "registrationEnabled", "stockVisibility", "maintenanceMode", "acceptingOrders"]) {
    if (typeof result[key] !== "boolean") throw new Error(`${key} must be a boolean.`);
  }
  if (!["CONFIRMED", "PACKED", "SHIPPED", "NEVER"].includes(result.cancellationBefore)) throw new Error("Invalid cancellation rule.");
  if (!Number.isInteger(result.returnWindowDays) || result.returnWindowDays < 0 || result.returnWindowDays > 365) throw new Error("Return window must be 0–365 days.");
  if (!Number.isInteger(result.productsPerPage) || result.productsPerPage < 6 || result.productsPerPage > 100) throw new Error("Products per page must be 6–100.");
  return result;
}
