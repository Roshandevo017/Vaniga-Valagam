export function validDateRange(from, to) {
  const valid = value => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
  return valid(from) && valid(to) && (!from || !to || from <= to);
}

export function spreadsheetText(value) {
  const text = String(value ?? "");
  return typeof value === "string" && /^\s*[=+@-]/.test(text) && !/^-\d+(\.\d+)?$/.test(text)
    ? "'" + text : text;
}
