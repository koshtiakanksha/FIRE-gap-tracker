/**
 * The "Will you make it by {target}?" verdict.
 *
 * Turns a base-case FIRE result into one colored sentence: green when you
 * reach independence by your target age, amber when you're up to five years
 * late, red when you're more than five years late (or never get there). The
 * UI reads `tone` for color and `headline` for the words, so the color and
 * the sentence can never disagree.
 */

import type { FireResults } from "../types/fire";
import { formatAgePhrase, MAX_WORKING_AGE } from "./formatters";

export type VerdictTone = "green" | "amber" | "red";

export interface Verdict {
  tone: VerdictTone;
  /** The colored verdict sentence, e.g. "Yes. You're on track for 62." */
  headline: string;
  /**
   * The base-case age, rounded, or null when it's unreachable / beyond a
   * working lifetime. Null drives the red "not yet" branch.
   */
  fireAge: number | null;
}

/** How many years past the target still counts as "close" (amber) rather than "not yet" (red). */
const AMBER_WINDOW_YEARS = 5;

/**
 * Builds the verdict from a base-case result and the user's target age.
 *
 * - already-fi: green, you can stop now.
 * - on-track at/under target: green.
 * - on-track up to 5 years over target: amber.
 * - on-track more than 5 years over, or beyond the working-age cap: red.
 * - unreachable: red, no age named.
 */
export function buildVerdict(results: FireResults, targetFireAge: number): Verdict {
  if (results.timelineStatus === "already-fi") {
    return { tone: "green", headline: "Yes. You can stop working today.", fireAge: null };
  }

  if (results.timelineStatus === "unreachable" || results.estimatedFireAge === null) {
    return {
      tone: "red",
      headline: "Not yet. This plan doesn't reach a stopping point in a working lifetime.",
      fireAge: null,
    };
  }

  const fireAge = Math.round(results.estimatedFireAge);
  const target = Math.round(targetFireAge);

  // An age past the working-lifetime cap reads as "never" even if the search
  // technically found a month — a plan that only works at 95 doesn't work.
  if (fireAge > MAX_WORKING_AGE) {
    return {
      tone: "red",
      headline: "Not yet. This plan doesn't reach a stopping point in a working lifetime.",
      fireAge: null,
    };
  }

  if (fireAge <= target) {
    return { tone: "green", headline: `Yes. You're on track for ${formatAgePhrase(fireAge)}.`, fireAge };
  }

  if (fireAge <= target + AMBER_WINDOW_YEARS) {
    return { tone: "amber", headline: `Close. You're on track for ${formatAgePhrase(fireAge)}.`, fireAge };
  }

  return { tone: "red", headline: `Not yet. You're on track for ${formatAgePhrase(fireAge)}.`, fireAge };
}

/**
 * The extra monthly saving needed to actually hit the target age: the
 * required monthly investment minus what the user already puts in, floored
 * at zero. This is the "Save $391 more a month to stop at 65" figure.
 *
 * Returns null when the target is unreachable at any contribution (so the UI
 * can skip the line rather than promise something impossible).
 */
export function extraMonthlySavingToHitTarget(results: FireResults, currentMonthlyInvestment: number): number | null {
  if (!results.requiredContributionReachable) return null;
  const extra = results.requiredMonthlyInvestment - currentMonthlyInvestment;
  return Math.max(0, Math.round(extra));
}
