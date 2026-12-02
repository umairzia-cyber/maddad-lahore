/** Converts Urdu / Eastern Arabic-Indic numerals (۰-۹, ٠-٩) to ASCII digits 0-9. */
export function normalizeUnicodeDigits(input: string): string {
  return input
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

/**
 * Pakistan phone normalisation → E.164 (+92XXXXXXXXXX).
 * Accepts: 03001234567, 0300-1234567, 3001234567, 923001234567, +92 300 1234567, 0092300...
 * Mobile numbers only (10 digits after 92, starting with 3).
 */
export function normalizePkPhone(input: string): string | null {
  let d = input.replace(/[\s\-().]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0092")) d = d.slice(2);
  if (d.startsWith("92")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  if (!/^3\d{9}$/.test(d)) return null;
  return "+92" + d;
}

/** Masks a phone for display/logging: +92300****567 */
export function maskPhone(p: string): string {
  return p.length > 7 ? p.slice(0, 6) + "****" + p.slice(-3) : "****";
}

/**
 * Masks Pakistani phone numbers in pre-hire chat or user text to protect privacy
 * and prevent off-platform contact leakage. Handles grouped separators (dashes, dots,
 * spaces, slashes, parentheses) and Urdu / Arabic-Indic numerals.
 */
export function maskSensitiveContact(text: string): string {
  // Match both ASCII and Urdu/Arabic-Indic digits directly so surrounding non-phone Urdu text is preserved intact
  const D = "[0-9\\u06F0-\\u06F9\\u0660-\\u0669]";
  const SEP = "[\\s\\-./()]{0,3}";
  const PK_MOBILE_RE = new RegExp(
    `(?:\\(?\\+?92${SEP}|\\(?0${SEP})?[3\\u06F3\\u0663](?:${SEP}${D}){9}`,
    "gu",
  );
  const LONG_DIGITS_RE = new RegExp(`(?<!${D})${D}{10,12}(?!${D})`, "gu");

  return text
    .replace(PK_MOBILE_RE, "[Phone Masked / نمبر پوشیدہ]")
    .replace(LONG_DIGITS_RE, "[Number Masked]");
}

