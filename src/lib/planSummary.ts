/**
 * Plain-language summaries for the "Your plan" page.
 *
 * Every number here comes from the same engine as the rest of the app
 * (calculateFireResults / runMonteCarloSimulation). This file only picks
 * which numbers to show and phrases them, so the page itself stays simple.
 */

import type { FireInputs, FireResults } from "../types/fire";
import { calculateFireResults } from "./fireCalculations";
import { runMonteCarloSimulation } from "./monteCarlo";
import { createSeededRandom } from "./randomGenerator";

/** Ages past this are shown as "90+". */
export const PLAN_MAX_AGE = 90;

/** Base-case stopping age, or null if never within the search window. */
export function baseFireAge(results: FireResults, inputs: FireInputs): number | null {
  if (results.timelineStatus === "already-fi") return inputs.currentAge;
  if (results.timelineStatus !== "on-track" || results.estimatedFireAge === null) return null;
  return results.estimatedFireAge;
}

// ---------------------------------------------------------------------------
// Levers ("What makes it sooner?")
// ---------------------------------------------------------------------------

export type LeverId = "save-more" | "spend-less" | "both";

export interface Lever {
  id: LeverId;
  label: string;
  /** The inputs with this lever applied. */
  inputs: FireInputs;
  /** Whole-number stopping age with the lever, or null if still not reached. */
  age: number | null;
}

function roundUpTo(value: number, step: number): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

/**
 * Three simple changes, sized to the person's own numbers:
 * save about 25% more, spend about 10% less (and save the difference), or both.
 */
export function buildLevers(inputs: FireInputs): Lever[] {
  const monthlySpend = inputs.annualExpenses / 12;
  const extraSave = roundUpTo(Math.max(inputs.monthlyInvestment * 0.25, 200), 50);
  const lessSpend = roundUpTo(Math.max(monthlySpend * 0.1, 100), 50);

  const saveMore: FireInputs = { ...inputs, monthlyInvestment: inputs.monthlyInvestment + extraSave };
  const spendLess: FireInputs = {
    ...inputs,
    annualExpenses: Math.max(12, (monthlySpend - lessSpend) * 12),
    monthlyInvestment: inputs.monthlyInvestment + lessSpend,
  };
  const both: FireInputs = { ...spendLess, monthlyInvestment: spendLess.monthlyInvestment + extraSave };

  const ageOf = (next: FireInputs) => {
    const r = calculateFireResults(next);
    const a = baseFireAge(r, next);
    return a === null ? null : Math.round(a);
  };

  return [
    { id: "save-more", label: `Save +$${extraSave.toLocaleString("en-US")}`, inputs: saveMore, age: ageOf(saveMore) },
    { id: "spend-less", label: `Spend −$${lessSpend.toLocaleString("en-US")}`, inputs: spendLess, age: ageOf(spendLess) },
    { id: "both", label: "Both", inputs: both, age: ageOf(both) },
  ];
}

// ---------------------------------------------------------------------------
// Milestone
// ---------------------------------------------------------------------------

export interface Milestone {
  amount: number;
  age: number;
}

const MILESTONES = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000];

/**
 * The next round number the person's savings will cross on the base path,
 * and the age they'll cross it. A near, real goal feels better than "72".
 */
export function nextMilestone(inputs: FireInputs, results: FireResults): Milestone | null {
  // Skip anything you'd reach within a year: a milestone should feel like a goal.
  for (const target of MILESTONES) {
    if (target <= inputs.currentAssets || target >= results.fireNumberToday) continue;
    const hit = results.combinedProjection.find((p) => p.base >= target);
    if (!hit || hit.age > PLAN_MAX_AGE) return null;
    if (hit.age - inputs.currentAge < 1) continue;
    return { amount: target, age: Math.round(hit.age) };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Next step
// ---------------------------------------------------------------------------

export type NextStepKind = "already-free" | "ahead" | "save-more" | "out-of-reach";

export interface NextStep {
  kind: NextStepKind;
  /** Extra monthly saving needed to stop at the goal age (save-more only). */
  extraMonthly?: number;
}

export function buildNextStep(inputs: FireInputs, results: FireResults): NextStep {
  if (results.timelineStatus === "already-fi") return { kind: "already-free" };
  const age = baseFireAge(results, inputs);
  if (age !== null && age <= inputs.targetFireAge + 0.5) return { kind: "ahead" };
  if (!results.requiredContributionReachable) return { kind: "out-of-reach" };
  const extra = Math.max(0, results.requiredMonthlyInvestment - inputs.monthlyInvestment);
  return { kind: "save-more", extraMonthly: Math.ceil(extra / 10) * 10 };
}

// ---------------------------------------------------------------------------
// Good and bad years (Monte Carlo)
// ---------------------------------------------------------------------------

export interface MarketRange {
  /** A lucky run (10th percentile age). Null = later than PLAN_MAX_AGE. */
  good: number | null;
  /** The middle run. */
  typical: number | null;
  /** An unlucky run (90th percentile age). */
  bad: number | null;
  /** How many of 100 simulated futures reach the goal by PLAN_MAX_AGE. */
  outOf100ByMaxAge: number;
}

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

/**
 * Runs a fixed-seed simulation so the same numbers always give the same
 * sentence. Runs that never get there count as "later than 90".
 */
export function marketRange(inputs: FireInputs, runs = 500): MarketRange {
  const outcomes = runMonteCarloSimulation(inputs, runs, createSeededRandom(42));
  const ages = outcomes
    .map((o) => (o.reachedFire && o.monthsToFire !== null ? inputs.currentAge + o.monthsToFire / 12 : Infinity))
    .sort((a, b) => a - b);
  const cap = (a: number | null) => (a === null || !isFinite(a) || a > PLAN_MAX_AGE ? null : Math.round(a));
  const byMax = ages.filter((a) => a <= PLAN_MAX_AGE).length;
  return {
    good: cap(percentile(ages, 10)),
    typical: cap(percentile(ages, 50)),
    bad: cap(percentile(ages, 90)),
    outOf100ByMaxAge: Math.round((byMax / Math.max(1, ages.length)) * 100),
  };
}

// ---------------------------------------------------------------------------
// Table for "Show details" in step 2
// ---------------------------------------------------------------------------

export interface CheckpointRow {
  age: number;
  have: number;
  need: number;
}

/** Savings vs what's needed at every 10th birthday until shortly after the stopping age. */
export function checkpoints(inputs: FireInputs, results: FireResults): CheckpointRow[] {
  const age = baseFireAge(results, inputs);
  const end = Math.min(PLAN_MAX_AGE, age === null ? PLAN_MAX_AGE : Math.ceil(age));
  const rows: CheckpointRow[] = [];
  const first = Math.floor(inputs.currentAge / 10) * 10 + 10;
  for (let a = first; a <= end; a += 10) {
    const p = results.combinedProjection.find((pt) => pt.age >= a);
    if (p) rows.push({ age: a, have: p.base, need: p.fireTarget });
  }
  return rows;
}
