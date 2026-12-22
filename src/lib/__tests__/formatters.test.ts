import { describe, it, expect } from "vitest";
import { formatAge, formatAgePhrase, formatYears, MAX_WORKING_AGE } from "../formatters";

describe("formatAge", () => {
  it("rounds to a whole year", () => {
    expect(formatAge(47.3)).toBe("47");
    expect(formatAge(61.6)).toBe("62");
  });

  it("caps anything past the working-lifetime age as '90+'", () => {
    expect(formatAge(103)).toBe("90+");
    expect(formatAge(98)).toBe("90+");
    expect(formatAge(MAX_WORKING_AGE + 1)).toBe("90+");
  });

  it("shows the cap value itself as a plain number", () => {
    expect(formatAge(MAX_WORKING_AGE)).toBe("90");
  });

  it("returns an em dash for null or non-finite", () => {
    expect(formatAge(null)).toBe("—");
    expect(formatAge(Infinity)).toBe("—");
  });
});

describe("formatAgePhrase", () => {
  it("names a normal age", () => {
    expect(formatAgePhrase(62)).toBe("62");
  });

  it("reads capped or missing ages as a phrase, never a number", () => {
    expect(formatAgePhrase(103)).toBe("not in a working lifetime");
    expect(formatAgePhrase(null)).toBe("not in a working lifetime");
  });
});

describe("formatYears", () => {
  it("rounds to whole years, never a decimal", () => {
    expect(formatYears(8.5)).toBe("9 years");
    expect(formatYears(8.3)).toBe("8 years");
  });

  it("is singular for exactly one year", () => {
    expect(formatYears(1)).toBe("1 year");
  });

  it("returns an em dash for null", () => {
    expect(formatYears(null)).toBe("—");
  });
});
