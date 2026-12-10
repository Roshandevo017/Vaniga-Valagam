/**
 * Decimal-Safe Fixed-Point GST Arithmetic (Zero IEEE-754 Float Drift)
 *
 * Uses integer paise (1 INR = 100 paise) and scaled BigInt for percentage
 * multiplication/division with statutory Half-Up rounding.
 */

const SCALE_PAISE = 100n;
const PERCENT_SCALE = 10000n; // 4 decimal places for rates (e.g. 9.0000%)

/**
 * Parse a numeric or string monetary value into exact integer paise (BigInt).
 */
export function toPaise(value) {
  if (value === null || value === undefined || value === "") return 0n;
  const str = String(value).trim();
  if (!str || str === "-" || str === "+") return 0n;
  const neg = str.startsWith("-");
  const clean = neg || str.startsWith("+") ? str.slice(1) : str;
  if (!/^\d+(?:\.\d+)?$/.test(clean)) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0n;
    return BigInt(Math.round(num * 100));
  }
  const [intPart, decPart = ""] = clean.split(".");
  const padded = (decPart + "000").slice(0, 3);
  let paise = BigInt(intPart) * SCALE_PAISE + BigInt(padded.slice(0, 2));
  if (Number(padded[2]) >= 5) {
    paise += 1n;
  }
  return neg ? -paise : paise;
}

/**
 * Convert integer paise (BigInt) back to a 2-decimal number for JSON/PostgreSQL Float storage.
 */
export function fromPaise(paise) {
  const b = typeof paise === "bigint" ? paise : toPaise(paise);
  const neg = b < 0n;
  const abs = neg ? -b : b;
  const whole = abs / SCALE_PAISE;
  const frac = (abs % SCALE_PAISE).toString().padStart(2, "0");
  return Number(`${neg ? "-" : ""}${whole}.${frac}`);
}

/**
 * Statutory Half-Up division for positive or negative BigInt numerator / denominator.
 */
export function divRoundHalfUp(numerator, denominator) {
  if (denominator === 0n) return 0n;
  const neg = (numerator < 0n) !== (denominator < 0n);
  const absN = numerator < 0n ? -numerator : numerator;
  const absD = denominator < 0n ? -denominator : denominator;
  const q = absN / absD;
  const r = absN % absD;
  const rounded = r * 2n >= absD ? q + 1n : q;
  return neg ? -rounded : rounded;
}

/**
 * Round a decimal value to 2 decimal places using exact fixed-point arithmetic.
 */
export function round2(value) {
  return fromPaise(toPaise(value));
}

/**
 * Round a rate to 4 decimal places.
 */
export function round4(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 10000) / 10000;
}

/**
 * Parse a percentage rate (e.g. 18 or 2.5) into 10^-4 scaled BigInt (18 -> 180000n).
 */
export function toScaledRate(rate) {
  if (rate === null || rate === undefined || rate === "") return 0n;
  const num = Number(rate);
  if (!Number.isFinite(num) || num <= 0) return 0n;
  return BigInt(Math.round(num * Number(PERCENT_SCALE)));
}

/**
 * Compute exact tax amount in paise for an exclusive taxable value:
 * tax = taxablePaise * rate / 100
 */
export function percentOfPaise(amountPaise, ratePercent) {
  const rateScaled = toScaledRate(ratePercent);
  if (amountPaise <= 0n || rateScaled <= 0n) return 0n;
  return divRoundHalfUp(amountPaise * rateScaled, 100n * PERCENT_SCALE);
}

/**
 * Extract exact taxable base and tax in paise from a tax-inclusive gross amount:
 * base = gross * (100 * PERCENT_SCALE) / (100 * PERCENT_SCALE + rateScaled + cessScaled)
 */
export function extractInclusivePaise(grossPaise, gstRatePercent, cessRatePercent = 0) {
  if (grossPaise <= 0n) {
    return { taxablePaise: 0n, gstPaise: 0n, cessPaise: 0n };
  }
  const gstScaled = toScaledRate(gstRatePercent);
  const cessScaled = toScaledRate(cessRatePercent);
  const totalRateScaled = gstScaled + cessScaled;
  if (totalRateScaled <= 0n) {
    return { taxablePaise: grossPaise, gstPaise: 0n, cessPaise: 0n };
  }
  const baseDivisor = 100n * PERCENT_SCALE;
  const taxablePaise = divRoundHalfUp(
    grossPaise * baseDivisor,
    baseDivisor + totalRateScaled
  );
  const totalTaxPaise = grossPaise - taxablePaise;
  if (cessScaled <= 0n) {
    return { taxablePaise, gstPaise: totalTaxPaise, cessPaise: 0n };
  }
  const cessPaise = divRoundHalfUp(totalTaxPaise * cessScaled, totalRateScaled);
  const gstPaise = totalTaxPaise - cessPaise;
  return { taxablePaise, gstPaise, cessPaise };
}

/**
 * Split total GST paise into penny-exact CGST + SGST (cgst + sgst === totalGstPaise).
 */
export function splitCgstSgstPaise(totalGstPaise) {
  if (totalGstPaise <= 0n) return { cgstPaise: 0n, sgstPaise: 0n };
  const cgstPaise = divRoundHalfUp(totalGstPaise, 2n);
  const sgstPaise = totalGstPaise - cgstPaise;
  return { cgstPaise, sgstPaise };
}

/**
 * Sum an array of monetary values safely via paise accumulation.
 */
export function sumMoney(values = []) {
  let total = 0n;
  for (const v of values) {
    total += toPaise(v);
  }
  return fromPaise(total);
}

/**
 * Statutory Section 170 CGST Act nearest-rupee invoice rounding helper (optional display/summary).
 */
export function roundToNearestRupee(amount) {
  const paise = toPaise(amount);
  const roundedPaise = divRoundHalfUp(paise, 100n) * 100n;
  return {
    roundedAmount: fromPaise(roundedPaise),
    roundOff: fromPaise(roundedPaise - paise),
  };
}
