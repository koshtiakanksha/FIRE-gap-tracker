/**
 * Display formatting helpers. Pure functions, no UI imports — kept separate
 * from fireCalculations.ts so the math stays untangled from presentation.
 */

/** Formats a dollar amount with no cents, e.g. 1500000 -> "$1,500,000". */
export function formatCurrency(value: number): string {
  if (!isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

/** Compact currency for tight spaces, e.g. 1500000 -> "$1.5M". */
export function formatCurrencyCompact(value: number): string {
  if (!isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/** Formats a percent value (already in 0-100 scale), e.g. 42.345 -> "42.3%". */
export function formatPercent(value: number, fractionDigits = 1): string {
  if (!isFinite(value)) return "—";
  return `${value.toFixed(fractionDigits)}%`;
}

/** Formats a number of years, e.g. 7.83 -> "7.8 years". Singular for ~1. */
export function formatYears(value: number | null): string {
  if (value === null || !isFinite(value)) return "—";
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 1) return "1 year";
  return `${rounded} years`;
}

/** Formats an age, e.g. 47.3 -> "47". Ages are shown as whole numbers in the UI. */
export function formatAge(value: number | null): string {
  if (value === null || !isFinite(value)) return "—";
  return Math.round(value).toString();
}

/**
 * Formats a return-path FIRE age, honoring the three real statuses a path
 * can land in: already there, on track to a specific age, or not reached
 * within the 100-year search window.
 */
export function formatPathFireAge(
  status: "on-track" | "already-fi" | "unreachable",
  estimatedFireAge: number | null,
  currentAge: number,
): string {
  if (status === "already-fi") return formatAge(currentAge);
  if (status === "unreachable") return "Not reached";
  return formatAge(estimatedFireAge);
}

/**
 * Formats an age for the simple view: a whole number, or "90+" when it is
 * past a working lifetime (or never reached). Never prints 103.
 */
export function formatAgeCapped(value: number | null, cap = 90): string {
  if (value === null || !isFinite(value)) return `${cap}+`;
  const rounded = Math.round(value);
  return rounded > cap ? `${cap}+` : rounded.toString();
}

/** Short money for the simple view: $20k, $1.2M. */
export function formatMoneyShort(value: number): string {
  if (!isFinite(value)) return "—";
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (Math.abs(value) >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}
