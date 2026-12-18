export type DateFormat = "DMY" | "MDY" | "YMD" | "AUTO";
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
export const datePattern =
  /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.](?:\d{4}|\d{2})|\d{1,2}[- ](?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[- ](?:\d{4}|\d{2}))\b/i;
export function isoDate(
  raw: string | undefined,
  format: DateFormat = "AUTO",
): string | null {
  if (!raw || raw.match(datePattern)?.[0] !== raw) return null;
  const [a, b, c] = raw.split(/[ ./-]/);
  let year = Number(c),
    month = Number(b),
    day = Number(a);
  if (a.length === 4) {
    year = Number(a);
    day = Number(c);
  } else if (/[a-z]/i.test(b))
    month = months.indexOf(b.slice(0, 3).toLowerCase()) + 1;
  else if (format === "MDY" || (format === "AUTO" && month > 12))
    [day, month] = [month, day];
  else if (
    format === "YMD" ||
    (format === "AUTO" && day <= 12 && month <= 12 && day !== month)
  )
    return null;
  if (c.length === 2 && a.length !== 4) year += year >= 70 ? 1900 : 2000;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : null;
}

const currencies: Record<string, string> = {
  "₹": "INR",
  RS: "INR",
  "RS.": "INR",
  "€": "EUR",
  "£": "GBP",
  "¥": "JPY",
  $: "USD",
};
export const precision: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  KWD: 3,
  BHD: 3,
  CAD: 2,
  AUD: 2,
  CHF: 2,
};
const currencyPattern =
  /₹|€|£|¥|\$|\b(?:INR|USD|EUR|GBP|JPY|KWD|BHD|CAD|AUD|CHF|RS\.?)(?=\s|\d|$)/i;
export function currencyOf(raw: string) {
  const code = raw.match(currencyPattern)?.[0].toUpperCase();
  return code ? (currencies[code] ?? code) : null;
}
export function decimal(units: bigint, scale: number): string {
  const digits = (units < 0n ? -units : units)
    .toString()
    .padStart(scale + 1, "0");
  return (
    (units < 0n ? "-" : "") +
    (scale ? digits.slice(0, -scale) + "." + digits.slice(-scale) : digits)
  );
}
export function units(value: string) {
  return BigInt(value.replace(".", ""));
}
export function money(raw: string, currency: string | null): string | null {
  let s = raw.trim().replace(currencyPattern, "").trim();
  const scale = precision[currency ?? "INR"];
  if (scale === undefined || !s || s.length > 80) return null;
  const negative = /^-|\)$|-$|\sDR$/i.test(s);
  s = s.replace(/\s+(?:CR|DR)$/i, "").trim();
  if (/^\(.*\)$/.test(s)) s = s.slice(1, -1);
  else s = s.replace(/^[-+]|-$/, "").trim();
  const commaDecimal =
    (currency === "EUR" && s.includes(",") && !/\.\d{1,2}$/.test(s)) ||
    /,\d{1,2}$/.test(s);
  const parts = s.split(commaDecimal ? "," : ".");
  const integer = parts[0],
    fractional = parts[1] ?? "";
  const grouping = commaDecimal
    ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/
    : /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})$/;
  if (
    parts.length > 2 ||
    !grouping.test(integer) ||
    (parts.length === 2 && !/^\d+$/.test(fractional)) ||
    fractional.length > scale
  )
    return null;
  const n = BigInt(
    integer.replace(/[.,]/g, "") + fractional.padEnd(scale, "0"),
  );
  return decimal(negative ? -n : n, scale);
}
export function mask(s: string) {
  return s
    .replace(/[\w.+-]+@[\w.-]+/g, "*****@*****")
    .replace(/\b\d(?:[ -]?\d){7,18}\b/g, (n) => "********" + n.slice(-4));
}
