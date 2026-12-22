/**
 * The three-question front door.
 *
 * The full dashboard needs eight-plus inputs to run. The first screen a new
 * visitor sees asks for only three — age, current savings, and how much they
 * save each month — and still shows one real answer: the age they could stop
 * working. This file bridges those two worlds.
 *
 * It takes the three answers, fills in sensible defaults for everything else
 * (expenses, return, inflation, safe withdrawal rate), and produces a full
 * FireInputs object the existing calculation engine can run unchanged. There
 * is deliberately no second FIRE formula here: we reuse calculateFireResults
 * so the headline age on the first screen and the detailed breakdown below it
 * can never disagree.
 */

import type { FireInputs } from "../types/fire";
import { DEFAULT_INFLATION_PCT, DEFAULT_VOLATILITY_PCT } from "./scenarioStorage";
import { calculateFireResults } from "./fireCalculations";

/** The numbers the first screen collects. */
export interface QuickAnswers {
  currentAge: number;
  currentSavings: number;
  monthlySaving: number;
  /**
   * What the visitor spends each month. Optional so older callers keep
   * working; when missing we fall back to QUICK_DEFAULTS.annualExpenses.
   * Asking for it matters: the stopping age depends on it more than anything.
   */
  monthlySpending?: number;
}

/** The "Fine-tune" tab's knobs. Anything left out uses QUICK_DEFAULTS. */
export interface QuickAssumptions {
  expectedReturnPct?: number;
  inflationPct?: number;
  safeWithdrawalRatePct?: number;
}

/**
 * Defaults applied to everything the three questions don't ask about. These
 * are the same realistic middle-of-the-road assumptions the full dashboard
 * ships with, so promoting a quick estimate into the full view doesn't make
 * the headline age jump around.
 *
 * annualExpenses is the one genuinely load-bearing guess: without asking, we
 * assume a typical $48k/year lifestyle. The breakdown view makes this (and
 * every other assumption) editable, and says so in plain words.
 */
export const QUICK_DEFAULTS = {
  annualExpenses: 48000,
  expectedReturnPct: 7,
  safeWithdrawalRatePct: 4,
  inflationPct: DEFAULT_INFLATION_PCT,
  volatilityPct: DEFAULT_VOLATILITY_PCT,
  /**
   * We don't ask for a target age on the first screen — the whole point is
   * that the app tells YOU the age. We still need a value for the
   * required-contribution math, so we park it at a conventional 65; it never
   * drives the headline, which reads the base-case estimatedFireAge instead.
   */
  targetFireAge: 65,
} as const;

/**
 * Turns three answers into a complete FireInputs the engine can run. Pure and
 * deterministic — same three numbers in, same inputs out.
 */
export function quickAnswersToInputs(answers: QuickAnswers, assumptions: QuickAssumptions = {}): FireInputs {
  const annualExpenses =
    typeof answers.monthlySpending === "number" && isFinite(answers.monthlySpending) && answers.monthlySpending > 0
      ? answers.monthlySpending * 12
      : QUICK_DEFAULTS.annualExpenses;
  return {
    currentAge: answers.currentAge,
    targetFireAge: Math.max(QUICK_DEFAULTS.targetFireAge, answers.currentAge + 1),
    currentAssets: answers.currentSavings,
    annualExpenses,
    monthlyInvestment: answers.monthlySaving,
    expectedReturnPct: assumptions.expectedReturnPct ?? QUICK_DEFAULTS.expectedReturnPct,
    safeWithdrawalRatePct: assumptions.safeWithdrawalRatePct ?? QUICK_DEFAULTS.safeWithdrawalRatePct,
    inflationPct: assumptions.inflationPct ?? QUICK_DEFAULTS.inflationPct,
    volatilityPct: QUICK_DEFAULTS.volatilityPct,
  };
}

/** The single whole-number age the first-screen headline displays. */
export interface QuickEstimate {
  status: "on-track" | "already-fi" | "unreachable";
  /** Whole-number age the visitor could stop working, when on-track. */
  fireAge: number | null;
  /** The inputs used, so the breakdown view can start exactly here. */
  inputs: FireInputs;
}

/**
 * Runs the real pipeline on three answers and pulls out just the base-case
 * FIRE age, rounded to a whole year for the headline.
 */
export function estimateFireAge(answers: QuickAnswers, assumptions: QuickAssumptions = {}): QuickEstimate {
  const inputs = quickAnswersToInputs(answers, assumptions);
  const results = calculateFireResults(inputs);

  return {
    status: results.timelineStatus,
    fireAge:
      results.timelineStatus === "on-track" && results.estimatedFireAge !== null
        ? Math.round(results.estimatedFireAge)
        : null,
    inputs,
  };
}

/** True when all three answers are present and in a sane range to compute an age. */
export function quickAnswersAreComplete(answers: Partial<QuickAnswers>): answers is QuickAnswers {
  const { currentAge, currentSavings, monthlySaving } = answers;
  return (
    typeof currentAge === "number" &&
    isFinite(currentAge) &&
    currentAge > 0 &&
    currentAge < 100 &&
    typeof currentSavings === "number" &&
    isFinite(currentSavings) &&
    currentSavings >= 0 &&
    typeof monthlySaving === "number" &&
    isFinite(monthlySaving) &&
    monthlySaving >= 0 &&
    (answers.monthlySpending === undefined ||
      (typeof answers.monthlySpending === "number" && isFinite(answers.monthlySpending) && answers.monthlySpending > 0))
  );
}

/** Ages past this read as "90+" so nobody is told they'll stop working at 103. */
export const MAX_SHOWN_AGE = 90;

/** True when an age is too far out to show as a number. */
export function isPastWorkingLifetime(age: number | null): boolean {
  return age === null || age > MAX_SHOWN_AGE;
}
