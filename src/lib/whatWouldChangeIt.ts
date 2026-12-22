/**
 * "What would change it?" — three concrete, tappable moves.
 *
 * Each one is a real change to the user's inputs, run through the same
 * calculateFireResults pipeline so the age shown is never hardcoded. Tapping
 * a card applies its `inputs` as the new plan, which updates the verdict and
 * the chart in Section 3.
 *
 * The three moves are things a person can actually decide to do:
 *   1. Save more each month (enough to hit their target age, when possible).
 *   2. Spend $5,000 less a year.
 *   3. Work longer — move the target age out to whenever the plan already
 *      lands, so "no changes needed."
 */

import type { FireInputs, FireResults } from "../types/fire";
import { calculateFireResults } from "./fireCalculations";
import { MAX_WORKING_AGE } from "./formatters";

export type ChangeMoveId = "save-more" | "spend-less" | "work-longer";

export interface ChangeMove {
  id: ChangeMoveId;
  /** Short action label, e.g. "Save $391 more a month". */
  action: string;
  /** The resulting whole-number FIRE age, or null when it still never lands. */
  newAge: number | null;
  /** Human-readable outcome, e.g. "stop at 65" or "no changes needed". */
  outcome: string;
  /** The inputs to apply when this card is tapped. */
  inputs: FireInputs;
}

const SPEND_LESS_ANNUAL = 5000;

/**
 * Builds the three moves for the current inputs. `baseline` is passed in so
 * callers that already computed it don't pay for it twice.
 */
export function buildChangeMoves(inputs: FireInputs, baseline: FireResults): ChangeMove[] {
  return [buildSaveMore(inputs, baseline), buildSpendLess(inputs), buildWorkLonger(inputs, baseline)];
}

/**
 * Save exactly enough more each month to hit the current target age. Uses the
 * engine's required-monthly-investment figure so the number is honest.
 */
function buildSaveMore(inputs: FireInputs, baseline: FireResults): ChangeMove {
  const extra = baseline.requiredContributionReachable
    ? Math.max(0, Math.round(baseline.requiredMonthlyInvestment - inputs.monthlyInvestment))
    : null;

  // When reachable, set the contribution to the required amount so the move
  // actually lands the user on their target age.
  const newMonthly = extra !== null ? inputs.monthlyInvestment + extra : inputs.monthlyInvestment;
  const applied: FireInputs = { ...inputs, monthlyInvestment: newMonthly };
  const result = calculateFireResults(applied);

  if (extra === null || extra === 0) {
    return {
      id: "save-more",
      action: extra === 0 ? "You already save enough" : "Save more each month",
      newAge: fireAgeOf(result),
      outcome: extra === 0 ? "target already met" : "still doesn't reach a stopping point",
      inputs: applied,
    };
  }

  return {
    id: "save-more",
    action: `Save $${extra.toLocaleString("en-US")} more a month`,
    newAge: fireAgeOf(result),
    outcome: `stop at ${Math.round(inputs.targetFireAge)}`,
    inputs: applied,
  };
}

/** Spend $5,000 less a year — shrinks the FIRE number and pulls the age in. */
function buildSpendLess(inputs: FireInputs): ChangeMove {
  const reduced = Math.max(0, inputs.annualExpenses - SPEND_LESS_ANNUAL);
  const applied: FireInputs = { ...inputs, annualExpenses: reduced };
  const result = calculateFireResults(applied);
  const age = fireAgeOf(result);

  return {
    id: "spend-less",
    action: "Spend $5,000 less a year",
    newAge: age,
    outcome: age !== null ? `stop at ${age}` : "still doesn't reach a stopping point",
    inputs: applied,
  };
}

/**
 * Work longer: move the target age out to where the base-case plan already
 * lands, so no other change is needed. If the plan never lands, there's no
 * finite age to move to.
 */
function buildWorkLonger(inputs: FireInputs, baseline: FireResults): ChangeMove {
  const landingAge = fireAgeOf(baseline);

  if (landingAge === null) {
    return {
      id: "work-longer",
      action: "Work longer",
      newAge: null,
      outcome: "the plan still doesn't reach a stopping point",
      inputs,
    };
  }

  const applied: FireInputs = { ...inputs, targetFireAge: landingAge };
  return {
    id: "work-longer",
    action: `Work until ${landingAge}`,
    newAge: landingAge,
    outcome: "no changes needed",
    inputs: applied,
  };
}

/** Whole-number base-case FIRE age, or null when it's unreachable / beyond a working life. */
function fireAgeOf(result: FireResults): number | null {
  if (result.timelineStatus !== "on-track" || result.estimatedFireAge === null) return null;
  const rounded = Math.round(result.estimatedFireAge);
  return rounded > MAX_WORKING_AGE ? null : rounded;
}
