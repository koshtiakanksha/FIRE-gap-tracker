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
import { MAX_WORKING_AGE } from "./formatters";

/** The only three numbers the first screen collects. */
export interface QuickAnswers {
  currentAge: number;
  currentSavings: number;
  monthlySaving: number;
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
export function quickAnswersToInputs(answers: QuickAnswers): FireInputs {
  return {
    currentAge: answers.currentAge,
    targetFireAge: Math.max(QUICK_DEFAULTS.targetFireAge, answers.currentAge + 1),
    currentAssets: answers.currentSavings,
    annualExpenses: QUICK_DEFAULTS.annualExpenses,
    monthlyInvestment: answers.monthlySaving,
    expectedReturnPct: QUICK_DEFAULTS.expectedReturnPct,
    safeWithdrawalRatePct: QUICK_DEFAULTS.safeWithdrawalRatePct,
    inflationPct: QUICK_DEFAULTS.inflationPct,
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
export function estimateFireAge(answers: QuickAnswers): QuickEstimate {
  const inputs = quickAnswersToInputs(answers);
  const results = calculateFireResults(inputs);

  const rawAge =
    results.timelineStatus === "on-track" && results.estimatedFireAge !== null
      ? Math.round(results.estimatedFireAge)
      : null;

  // An age past a working lifetime isn't a real answer — the search can find
  // a crossing at 111, but we never put that in front of a visitor. Treat it
  // as "unreachable" so the headline says so plainly instead of naming 111.
  if (rawAge !== null && rawAge > MAX_WORKING_AGE) {
    return { status: "unreachable", fireAge: null, inputs };
  }

  return {
    status: results.timelineStatus,
    fireAge: rawAge,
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
    monthlySaving >= 0
  );
}
