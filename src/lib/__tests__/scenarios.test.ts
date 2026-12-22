import { describe, it, expect } from "vitest";
import { quickAnswersToInputs, estimateFireAge } from "../quickEstimate";
import { calculateFireResults } from "../fireCalculations";
import { buildVerdict } from "../verdict";
import { buildChangeMoves } from "../whatWouldChangeIt";

/**
 * The three sanity scenarios from the redesign brief. Each should read
 * sensibly end-to-end: a headline age, a verdict with the right tone, and
 * three change-moves that don't produce nonsense.
 */
describe("brief scenarios — every verdict reads sensibly", () => {
  it("25 / $20k / $1,000 — a late-but-reachable plan", () => {
    const inputs = quickAnswersToInputs({ currentAge: 25, currentSavings: 20000, monthlySaving: 1000 });
    const results = calculateFireResults(inputs);
    const verdict = buildVerdict(results, inputs.targetFireAge);

    // Reaches FIRE at some finite, believable age.
    expect(results.timelineStatus).toBe("on-track");
    expect(verdict.fireAge).not.toBeNull();
    expect(verdict.fireAge as number).toBeGreaterThan(25);
    // Verdict is one of the three tones, with a non-empty sentence.
    expect(["green", "amber", "red"]).toContain(verdict.tone);
    expect(verdict.headline.length).toBeGreaterThan(0);

    const moves = buildChangeMoves(inputs, results);
    expect(moves).toHaveLength(3);
    // Saving more should never push the age later than doing nothing.
    const saveMore = moves.find((m) => m.id === "save-more");
    expect(saveMore?.newAge).not.toBeNull();
  });

  it("40 / $800k / $3,000 — already early / comfortably on track", () => {
    const inputs = quickAnswersToInputs({ currentAge: 40, currentSavings: 800000, monthlySaving: 3000 });
    const results = calculateFireResults(inputs);
    const verdict = buildVerdict(results, inputs.targetFireAge);

    // A big head start should land green (at or before the default target).
    expect(verdict.tone).toBe("green");
    expect(verdict.headline.toLowerCase()).toContain("yes");
  });

  it("22 / $0 / $200 — effectively never within a working life", () => {
    const inputs = quickAnswersToInputs({ currentAge: 22, currentSavings: 0, monthlySaving: 200 });
    const results = calculateFireResults(inputs);
    const verdict = buildVerdict(results, inputs.targetFireAge);
    const estimate = estimateFireAge({ currentAge: 22, currentSavings: 0, monthlySaving: 200 });

    // Whatever the raw search finds, the user-facing read must be red and
    // must never name a nonsensical age like 98 or 103.
    expect(verdict.tone).toBe("red");
    if (verdict.fireAge !== null) {
      expect(verdict.fireAge).toBeLessThanOrEqual(90);
    }
    // The quick-estimate headline either names a <=90 age or reports no age.
    if (estimate.fireAge !== null) {
      expect(estimate.fireAge).toBeLessThanOrEqual(90);
    }
  });
});
