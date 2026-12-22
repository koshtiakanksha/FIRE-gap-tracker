import { describe, it, expect } from "vitest";
import {
  quickAnswersToInputs,
  estimateFireAge,
  quickAnswersAreComplete,
  QUICK_DEFAULTS,
  type QuickAnswers,
} from "../quickEstimate";
import { calculateFireResults } from "../fireCalculations";

describe("quickAnswersToInputs", () => {
  it("fills in the defaults for everything the three questions don't ask", () => {
    const inputs = quickAnswersToInputs({ currentAge: 30, currentSavings: 50000, monthlySaving: 1500 });
    expect(inputs.currentAge).toBe(30);
    expect(inputs.currentAssets).toBe(50000);
    expect(inputs.monthlyInvestment).toBe(1500);
    expect(inputs.annualExpenses).toBe(QUICK_DEFAULTS.annualExpenses);
    expect(inputs.expectedReturnPct).toBe(QUICK_DEFAULTS.expectedReturnPct);
    expect(inputs.safeWithdrawalRatePct).toBe(QUICK_DEFAULTS.safeWithdrawalRatePct);
    expect(inputs.inflationPct).toBe(QUICK_DEFAULTS.inflationPct);
    expect(inputs.volatilityPct).toBe(QUICK_DEFAULTS.volatilityPct);
  });

  it("keeps targetFireAge strictly greater than current age even for older visitors", () => {
    const inputs = quickAnswersToInputs({ currentAge: 70, currentSavings: 0, monthlySaving: 0 });
    expect(inputs.targetFireAge).toBeGreaterThan(70);
  });

  it("produces inputs that validate and run through the full engine", () => {
    const inputs = quickAnswersToInputs({ currentAge: 25, currentSavings: 10000, monthlySaving: 800 });
    const results = calculateFireResults(inputs);
    expect(results.fireNumberToday).toBeGreaterThan(0);
  });
});

describe("estimateFireAge", () => {
  it("returns a whole-number on-track age that matches the engine's base case", () => {
    const answers: QuickAnswers = { currentAge: 30, currentSavings: 50000, monthlySaving: 2000 };
    const estimate = estimateFireAge(answers);
    expect(estimate.status).toBe("on-track");
    expect(estimate.fireAge).not.toBeNull();
    expect(Number.isInteger(estimate.fireAge)).toBe(true);

    // The headline must never disagree with the detailed engine.
    const full = calculateFireResults(estimate.inputs);
    expect(estimate.fireAge).toBe(Math.round(full.estimatedFireAge as number));
  });

  it("reports already-fi when savings already exceed the FIRE number", () => {
    // $48k expenses / 4% SWR = $1.2M FIRE number; start above it.
    const estimate = estimateFireAge({ currentAge: 55, currentSavings: 2_000_000, monthlySaving: 0 });
    expect(estimate.status).toBe("already-fi");
    expect(estimate.fireAge).toBeNull();
  });

  it("saving more each month lowers the age you can stop working", () => {
    const base = estimateFireAge({ currentAge: 30, currentSavings: 50000, monthlySaving: 1000 });
    const more = estimateFireAge({ currentAge: 30, currentSavings: 50000, monthlySaving: 3000 });
    expect(base.fireAge).not.toBeNull();
    expect(more.fireAge).not.toBeNull();
    expect(more.fireAge as number).toBeLessThanOrEqual(base.fireAge as number);
  });
});

describe("quickAnswersAreComplete", () => {
  it("accepts a full, sane set of answers", () => {
    expect(quickAnswersAreComplete({ currentAge: 30, currentSavings: 0, monthlySaving: 0 })).toBe(true);
  });

  it("rejects missing, NaN, or out-of-range values", () => {
    expect(quickAnswersAreComplete({ currentAge: 30, currentSavings: 1000 })).toBe(false);
    expect(quickAnswersAreComplete({ currentAge: NaN, currentSavings: 0, monthlySaving: 0 })).toBe(false);
    expect(quickAnswersAreComplete({ currentAge: 0, currentSavings: 0, monthlySaving: 0 })).toBe(false);
    expect(quickAnswersAreComplete({ currentAge: 120, currentSavings: 0, monthlySaving: 0 })).toBe(false);
    expect(quickAnswersAreComplete({ currentAge: 30, currentSavings: -1, monthlySaving: 0 })).toBe(false);
  });
});

describe("monthly spending and fine-tune assumptions", () => {
  it("uses the visitor's own spending instead of the $48k guess", () => {
    const inputs = quickAnswersToInputs({ currentAge: 30, currentSavings: 0, monthlySaving: 1000, monthlySpending: 3000 });
    expect(inputs.annualExpenses).toBe(36000);
  });

  it("spending less means stopping sooner", () => {
    const high = estimateFireAge({ currentAge: 30, currentSavings: 20000, monthlySaving: 1500, monthlySpending: 5000 });
    const low = estimateFireAge({ currentAge: 30, currentSavings: 20000, monthlySaving: 1500, monthlySpending: 3000 });
    expect(low.fireAge as number).toBeLessThan(high.fireAge as number);
  });

  it("applies fine-tune overrides and keeps defaults for the rest", () => {
    const inputs = quickAnswersToInputs(
      { currentAge: 30, currentSavings: 0, monthlySaving: 1000, monthlySpending: 3000 },
      { expectedReturnPct: 5 },
    );
    expect(inputs.expectedReturnPct).toBe(5);
    expect(inputs.inflationPct).toBe(QUICK_DEFAULTS.inflationPct);
  });

  it("treats zero or missing spending as not complete when given", () => {
    expect(quickAnswersAreComplete({ currentAge: 30, currentSavings: 0, monthlySaving: 100, monthlySpending: 0 })).toBe(false);
    expect(quickAnswersAreComplete({ currentAge: 30, currentSavings: 0, monthlySaving: 100, monthlySpending: NaN })).toBe(false);
  });
});
