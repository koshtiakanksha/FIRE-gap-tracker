import { describe, it, expect } from "vitest";
import { buildVerdict, extraMonthlySavingToHitTarget } from "../verdict";
import type { FireResults } from "../../types/fire";

/** Minimal FireResults factory — only the fields the verdict logic reads. */
function results(partial: Partial<FireResults>): FireResults {
  return {
    fireNumberToday: 1_200_000,
    fireNumberAtTargetAge: 4_000_000,
    progressPct: 2,
    timelineStatus: "on-track",
    yearsToFire: 30,
    estimatedFireAge: 60,
    fireGap: 1_180_000,
    requiredMonthlyInvestment: 2000,
    requiredContributionReachable: true,
    returnPaths: {} as FireResults["returnPaths"],
    combinedProjection: [],
    ...partial,
  };
}

describe("buildVerdict", () => {
  it("is green when the base age is at or below the target", () => {
    const v = buildVerdict(results({ estimatedFireAge: 62 }), 65);
    expect(v.tone).toBe("green");
    expect(v.headline).toBe("Yes. You're on track for 62.");
  });

  it("is green exactly at the target age", () => {
    expect(buildVerdict(results({ estimatedFireAge: 65 }), 65).tone).toBe("green");
  });

  it("is amber up to five years late", () => {
    const v = buildVerdict(results({ estimatedFireAge: 68 }), 65);
    expect(v.tone).toBe("amber");
    expect(v.headline).toBe("Close. You're on track for 68.");
  });

  it("is amber at exactly five years late", () => {
    expect(buildVerdict(results({ estimatedFireAge: 70 }), 65).tone).toBe("amber");
  });

  it("is red more than five years late", () => {
    const v = buildVerdict(results({ estimatedFireAge: 72 }), 65);
    expect(v.tone).toBe("red");
    expect(v.headline).toBe("Not yet. You're on track for 72.");
  });

  it("is green and congratulatory when already FI", () => {
    const v = buildVerdict(results({ timelineStatus: "already-fi", estimatedFireAge: null }), 65);
    expect(v.tone).toBe("green");
    expect(v.headline).toContain("today");
  });

  it("is red with no age when unreachable", () => {
    const v = buildVerdict(results({ timelineStatus: "unreachable", estimatedFireAge: null }), 65);
    expect(v.tone).toBe("red");
    expect(v.fireAge).toBeNull();
    expect(v.headline).not.toMatch(/\d/);
  });

  it("treats an age past the working-lifetime cap as red with no named age", () => {
    const v = buildVerdict(results({ estimatedFireAge: 103 }), 65);
    expect(v.tone).toBe("red");
    expect(v.fireAge).toBeNull();
    expect(v.headline).toContain("working lifetime");
  });

  it("rounds the age in the headline to a whole year", () => {
    expect(buildVerdict(results({ estimatedFireAge: 61.6 }), 65).headline).toBe("Yes. You're on track for 62.");
  });
});

describe("extraMonthlySavingToHitTarget", () => {
  it("is the required investment minus the current investment, rounded", () => {
    const extra = extraMonthlySavingToHitTarget(results({ requiredMonthlyInvestment: 1891 }), 1500);
    expect(extra).toBe(391);
  });

  it("floors at zero when the user already invests enough", () => {
    expect(extraMonthlySavingToHitTarget(results({ requiredMonthlyInvestment: 1000 }), 1500)).toBe(0);
  });

  it("is null when the target is unreachable at any contribution", () => {
    expect(
      extraMonthlySavingToHitTarget(results({ requiredContributionReachable: false }), 1500),
    ).toBeNull();
  });
});
