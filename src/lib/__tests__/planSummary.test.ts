import { describe, it, expect } from "vitest";
import { quickAnswersToInputs } from "../quickEstimate";
import { calculateFireResults } from "../fireCalculations";
import { baseFireAge, buildLevers, buildNextStep, checkpoints, marketRange, nextMilestone } from "../planSummary";
import { buildShareText } from "../share";

const young = quickAnswersToInputs({ currentAge: 25, currentSavings: 20000, monthlySaving: 1000, monthlySpending: 4000 });

describe("levers", () => {
  it("every lever makes the stopping age sooner, and both is the soonest", () => {
    const base = Math.round(baseFireAge(calculateFireResults(young), young) as number);
    const [save, spend, both] = buildLevers(young);
    expect(save.age as number).toBeLessThan(base);
    expect(spend.age as number).toBeLessThan(base);
    expect(both.age as number).toBeLessThanOrEqual(Math.min(save.age as number, spend.age as number));
  });
});

describe("next step", () => {
  it("asks for the extra monthly saving needed to hit the goal", () => {
    const step = buildNextStep(young, calculateFireResults(young));
    expect(step.kind).toBe("save-more");
    expect(step.extraMonthly).toBeGreaterThan(0);
  });

  it("saving that extra amount gets you to the goal age", () => {
    const results = calculateFireResults(young);
    const step = buildNextStep(young, results);
    const next = { ...young, monthlyInvestment: young.monthlyInvestment + (step.extraMonthly ?? 0) };
    const age = baseFireAge(calculateFireResults(next), next) as number;
    expect(age).toBeLessThanOrEqual(young.targetFireAge + 0.5);
  });

  it("says you're already free when savings cover spending", () => {
    const rich = { ...young, currentAssets: 5_000_000 };
    expect(buildNextStep(rich, calculateFireResults(rich)).kind).toBe("already-free");
  });
});

describe("milestone", () => {
  it("picks the next round number above current savings", () => {
    const m = nextMilestone(young, calculateFireResults(young));
    expect(m?.amount).toBeGreaterThan(young.currentAssets);
    expect(m?.age).toBeGreaterThanOrEqual(26);
  });
});

describe("market range", () => {
  it("good years come before bad years, and it's repeatable", () => {
    const a = marketRange(young);
    const b = marketRange(young);
    expect(a).toEqual(b);
    if (a.good !== null && a.typical !== null) expect(a.good).toBeLessThanOrEqual(a.typical);
    expect(a.outOf100ByMaxAge).toBeGreaterThanOrEqual(0);
    expect(a.outOf100ByMaxAge).toBeLessThanOrEqual(100);
  });
});

describe("checkpoints", () => {
  it("lists every 10th birthday after today", () => {
    const rows = checkpoints(young, calculateFireResults(young));
    expect(rows[0].age).toBe(30);
    expect(rows.every((r, i) => i === 0 || r.age - rows[i - 1].age === 10)).toBe(true);
  });
});

describe("share text for couples", () => {
  it("uses we, and never money", () => {
    expect(buildShareText(61, true)).toBe("We can stop working at 61. When can you?");
    expect(buildShareText(61)).toBe("I can stop working at 61. When can you?");
  });
});
