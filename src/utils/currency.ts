import type { CurrencyCode } from "@/types";

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  THB: "th-TH",
  AED: "en-AE",
  SGD: "en-SG",
};

/**
 * Convert a decimal currency amount (e.g. 125.50 INR) into integer minor units (12550 paise).
 * All INR and multi-currency math uses integer minor units to prevent floating-point drift.
 */
export function toMinorUnits(amount: number | string): number {
  const numeric = typeof amount === "string" ? Number(amount.trim()) : amount;
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.round(numeric * 100);
}

/**
 * Convert integer minor units (paise/cents) back into a decimal number.
 */
export function fromMinorUnits(minorUnits: number): number {
  return minorUnits / 100;
}

/**
 * Format integer minor units into a readable currency string.
 */
export function formatCurrency(
  minorUnits: number,
  currency: CurrencyCode = "INR",
  options?: { showDecimals?: boolean }
): string {
  const safeUnits = Number.isFinite(minorUnits) ? minorUnits : 0;
  const value = safeUnits / 100;
  const hasFractional = safeUnits % 100 !== 0;
  const showDecimals = options?.showDecimals ?? hasFractional;

  return new Intl.NumberFormat(CURRENCY_LOCALES[currency] ?? "en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(value);
}

export const SUPPORTED_CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: "INR", label: "Indian Rupee (INR)", symbol: "₹" },
  { code: "USD", label: "US Dollar (USD)", symbol: "$" },
  { code: "EUR", label: "Euro (EUR)", symbol: "€" },
  { code: "GBP", label: "British Pound (GBP)", symbol: "£" },
  { code: "THB", label: "Thai Baht (THB)", symbol: "฿" },
  { code: "AED", label: "UAE Dirham (AED)", symbol: "AED" },
  { code: "SGD", label: "Singapore Dollar (SGD)", symbol: "S$" },
];
