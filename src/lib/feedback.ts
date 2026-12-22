/**
 * Where feedback goes.
 *
 * FEEDBACK_ENDPOINT: your Google Apps Script web app URL (see
 * docs/feedback-apps-script.gs). Feedback is saved as rows in your Google
 * Sheet. Leave it "" and the box falls back to email / X only.
 */
export const FEEDBACK_ENDPOINT: string = "https://script.google.com/macros/s/AKfycbzUQoYrc0FXQkLnUidfZTX7czWVYyHANqCHGLwgJ6nQjBnTVuexUhEGE_dSfseMTtocxg/exec";

export const FEEDBACK_EMAIL = "akanksha.v.koshti@gmail.com";
export const FEEDBACK_X_HANDLE = "akankshaIRL";

export type Reaction = "love" | "confusing" | "idea";

export const REACTION_LABEL: Record<Reaction, string> = {
  love: "Love it",
  confusing: "Confusing",
  idea: "I want more",
};

const PROMPT: Record<Reaction, string> = {
  love: "What did you like most?",
  confusing: "What was confusing?",
  idea: "What would you like to see?",
};

export function reactionPrompt(r: Reaction): string {
  return PROMPT[r];
}

/** A mailto link with the message filled in. Nothing is sent until the visitor presses send in their own email app. */
export function feedbackEmailLink(r: Reaction, message: string): string {
  const subject = `FIRE Tracker feedback: ${REACTION_LABEL[r]}`;
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}

/** An X post draft tagging the maker. The visitor reviews it on X before posting. */
export function feedbackPostLink(message: string): string {
  const text = `@${FEEDBACK_X_HANDLE} FIRE Tracker feedback: ${message}`.slice(0, 270);
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent("https://fire-gap-tracker.vercel.app/")}`;
}

export type FeedbackPage = "start" | "plan";

/**
 * Saves one row to the feedback sheet. Only the reaction, what the visitor
 * typed and which page they were on are sent: never their money numbers.
 * Fire-and-forget: it never throws and never blocks the page.
 */
export async function sendFeedback(row: { id: string; reaction: Reaction; message?: string; page: FeedbackPage }): Promise<boolean> {
  if (!FEEDBACK_ENDPOINT) return false;
  try {
    await fetch(FEEDBACK_ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      // text/plain keeps this a "simple" request, so the browser doesn't need a CORS preflight.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ id: row.id, reaction: row.reaction, message: (row.message ?? "").slice(0, 1000), page: row.page }),
    });
    return true;
  } catch {
    return false;
  }
}

export const canSaveFeedback = (): boolean => FEEDBACK_ENDPOINT !== "";

/** A random ID for one piece of feedback, so a note updates the same sheet row. */
export function newFeedbackId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
