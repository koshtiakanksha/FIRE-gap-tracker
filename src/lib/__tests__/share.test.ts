import { describe, it, expect } from "vitest";
import { buildShareText, buildShareMessage } from "../share";

describe("buildShareText", () => {
  it("names the age and asks the reader their own", () => {
    expect(buildShareText(52)).toBe("I can stop working at 52. When can you?");
  });

  it("never contains a dollar sign or an obvious money figure", () => {
    const text = buildShareText(47);
    expect(text).not.toContain("$");
    expect(text).not.toMatch(/\d{3,}/); // no 3+ digit numbers (ages are 1-2 digits)
  });
});

describe("buildShareMessage", () => {
  it("appends the public site link", () => {
    const message = buildShareMessage(60);
    expect(message).toContain("stop working at 60");
    expect(message).toContain("https://");
  });

  it("still reveals no dollar amount", () => {
    expect(buildShareMessage(45)).not.toContain("$");
  });
});
