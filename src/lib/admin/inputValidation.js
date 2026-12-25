export function invalidInput(message) {
  return { ok: false, status: 422, code: "VALIDATION_ERROR", message };
}

export function validateBooleans(body, fields) {
  const key = fields.find((field) => body?.[field] !== undefined && typeof body[field] !== "boolean");
  return key ? invalidInput(`${key} must be a boolean.`) : null;
}

export function validCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateDateRange(body) {
  const range = {};
  for (const field of ["startsAt", "endsAt"]) {
    const value = body?.[field];
    if (value == null || value === "") {
      range[field] = null;
      continue;
    }
    if (typeof value !== "string" || !validCalendarDate(value.slice(0, 10)) ||
        (value.length > 10 && value[10] !== "T") || !Number.isFinite(Date.parse(value))) {
      return invalidInput(`Invalid ${field} date.`);
    }
    range[field] = new Date(value).toISOString();
  }
  if (range.startsAt && range.endsAt && range.endsAt <= range.startsAt) {
    return invalidInput("End date/time must be after start date/time.");
  }
  return { ok: true, ...range };
}
