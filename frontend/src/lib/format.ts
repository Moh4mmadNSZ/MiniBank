import { config } from "../api/config";

/**
 * Money display helpers.
 *
 * The backend stores integers in the smallest unit (e.g. cents). The scale is
 * a display concern configured once via VITE_AMOUNT_SCALE (default 100);
 * the API contract itself is never changed.
 */

const moneyFormatters = new Map<string, Intl.NumberFormat>();

function formatter(locale: string): Intl.NumberFormat {
  let f = moneyFormatters.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: config.currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(locale, f);
  }
  return f;
}

/** Format an integer amount (smallest unit) as currency, e.g. 123456 → "$1,234.56". */
export function formatMoney(amountMinorUnits: number, locale = "en-US"): string {
  return formatter(locale).format(amountMinorUnits / config.amountScale);
}

/** Signed form for ledger rows: "+$425.00" / "−$150.00". */
export function formatSignedMoney(amountMinorUnits: number, locale = "en-US"): string {
  const sign = amountMinorUnits >= 0 ? "+" : "−";
  return `${sign}${formatMoney(Math.abs(amountMinorUnits), locale)}`;
}

/** Compact form for chart axes, e.g. "$1.2k". */
export function formatCompactMoney(amountMinorUnits: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: config.currencyCode,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amountMinorUnits / config.amountScale);
}

export function formatDate(iso: string, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso));
}

export function formatDateTime(iso: string, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/** "Today", "Yesterday", or a date; used in compact transaction lists. */
export function formatRelativeDay(iso: string, locale = "en-US", now = new Date()): string {
  const date = new Date(iso);
  const days = Math.floor((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return formatDate(iso, locale);
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Greeting based on local time of day. */
export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Parse a user-entered money string into minor units.
 * Returns null when the input is not a valid positive amount.
 */
export function parseMoneyInput(input: string, locale = "en-US"): number | null {
  const trimmed = input.trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(/[^\d.,-]/g, "").replace(locale === "en-US" ? "," : ".", "");
  // Accept both "12.34" and "12,34" decimal separators for en-US input.
  const parts = normalized.split(/[.,]/);
  if (parts.length > 2) return null;
  const value = Number(normalized.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return null;
  const minor = Math.round(value * config.amountScale);
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;
  return minor;
}