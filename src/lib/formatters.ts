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

/**
 * Formats a number of years as a WHOLE number, e.g. 7.83 -> "8 years",
 * 0.4 -> "0 years". Singular for exactly 1. The app only ever talks about
 * years in round terms ("8 years sooner"), never "8.5 years".
 */
export function formatYears(value: number | null): string {
  if (value === null || !isFinite(value)) return "—";
  const rounded = Math.round(value);
  if (rounded === 1) return "1 year";
  return `${rounded} years`;
}

/**
 * Oldest age we'll ever name as a real stopping point. Any FIRE age past
 * this stops being a meaningful "stop working" age and is shown as a cap
 * instead — a plan that only works at 103 doesn't work.
 */
export const MAX_WORKING_AGE = 90;

/**
 * Formats an age as a whole number, e.g. 47.3 -> "47". Any age beyond the
 * working-lifetime cap is shown as "90+" rather than a falsely precise 103.
 */
export function formatAge(value: number | null): string {
  if (value === null || !isFinite(value)) return "—";
  const rounded = Math.round(value);
  if (rounded > MAX_WORKING_AGE) return `${MAX_WORKING_AGE}+`;
  return rounded.toString();
}

/**
 * Longer-form age formatter for prose, where a capped age reads better as a
 * phrase than "90+". Used in verdict sentences and section copy.
 */
export function formatAgePhrase(value: number | null): string {
  if (value === null || !isFinite(value)) return "not in a working lifetime";
  const rounded = Math.round(value);
  if (rounded > MAX_WORKING_AGE) return "not in a working lifetime";
  return rounded.toString();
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
