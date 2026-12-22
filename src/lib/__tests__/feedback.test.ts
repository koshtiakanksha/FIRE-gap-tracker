import { describe, it, expect, vi, afterEach } from "vitest";
import {
  feedbackEmailLink,
  feedbackPostLink,
  newFeedbackId,
  sendFeedback,
  FEEDBACK_EMAIL,
  FEEDBACK_X_HANDLE,
} from "../feedback";

describe("feedback links", () => {
  it("email link goes to the feedback address with the message filled in", () => {
    const link = feedbackEmailLink("confusing", "The chart & tabs");
    expect(link.startsWith(`mailto:${FEEDBACK_EMAIL}?`)).toBe(true);
    expect(decodeURIComponent(link)).toContain("The chart & tabs");
    expect(decodeURIComponent(link)).toContain("Confusing");
  });

  it("X link tags the maker and stays under the post limit", () => {
    const link = feedbackPostLink("x".repeat(500));
    const text = new URL(link).searchParams.get("text") ?? "";
    expect(text.startsWith(`@${FEEDBACK_X_HANDLE}`)).toBe(true);
    expect(text.length).toBeLessThanOrEqual(270);
  });
});

describe("sendFeedback", () => {
  afterEach(() => vi.unstubAllGlobals());

  // Works whether or not your sheet link is filled in.
  it("never throws, even when the network is down", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    await expect(sendFeedback({ id: "x", reaction: "love", page: "start" })).resolves.toBe(false);
  });

  it("sends only the reaction, note, page and ID, never money numbers", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      calls.push(String(init.body));
      return Promise.resolve(new Response("ok"));
    });
    await sendFeedback({ id: "abc", reaction: "idea", message: "Add kids", page: "plan" });
    for (const body of calls) {
      expect(Object.keys(JSON.parse(body)).sort()).toEqual(["id", "message", "page", "reaction"]);
    }
  });
});

describe("newFeedbackId", () => {
  it("gives a different ID each time", () => {
    expect(newFeedbackId()).not.toBe(newFeedbackId());
  });
});