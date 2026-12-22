import { describe, it, expect } from "vitest";
import { formatAgeCapped, formatMoneyShort } from "../formatters";

describe("formatAgeCapped", () => {
  it("never shows an age past 90", () => {
    expect(formatAgeCapped(103)).toBe("90+");
    expect(formatAgeCapped(null)).toBe("90+");
    expect(formatAgeCapped(72.4)).toBe("72");
  });
});

describe("formatMoneyShort", () => {
  it("keeps money short", () => {
    expect(formatMoneyShort(20000)).toBe("$20k");
    expect(formatMoneyShort(1200000)).toBe("$1.2M");
    expect(formatMoneyShort(2000000)).toBe("$2M");
    expect(formatMoneyShort(950)).toBe("$950");
  });
});
