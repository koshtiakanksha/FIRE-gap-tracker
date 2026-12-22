/**
 * Builds the share message and handles the actual share action.
 *
 * The one hard rule: a shared message reveals the AGE only, never any dollar
 * amount. Someone can post "I can stop working at 52. When can you?" without
 * broadcasting their savings, income, or expenses to their followers.
 *
 * Uses the native Web Share sheet on phones when available (so sharing to X,
 * LinkedIn, or WhatsApp is one tap), and falls back to copying the text to the
 * clipboard everywhere else.
 */

const SITE_URL = "https://fire-gap-tracker.vercel.app/";

/** The share text for an on-track result. Age only — never a dollar figure. */
export function buildShareText(fireAge: number, together = false): string {
  return together ? `We can stop working at ${fireAge}. When can you?` : `I can stop working at ${fireAge}. When can you?`;
}

/** Full message including the link, used for clipboard and non-URL-aware targets. */
export function buildShareMessage(fireAge: number, together = false): string {
  return `${buildShareText(fireAge, together)} ${SITE_URL}`;
}

export type ShareOutcome = "shared" | "copied" | "failed";

/**
 * Tries the native share sheet first, then clipboard. Returns what actually
 * happened so the UI can show the right confirmation ("Shared" vs "Link
 * copied"). Never throws.
 */
export async function shareFireAge(fireAge: number, together = false): Promise<ShareOutcome> {
  const text = buildShareText(fireAge, together);
  const message = buildShareMessage(fireAge, together);

  // Native share sheet (mobile, some desktop browsers).
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "When can I stop working?", text, url: SITE_URL });
      return "shared";
    } catch (err) {
      // User cancelled the sheet — treat as a non-event, not a failure.
      if (err instanceof DOMException && err.name === "AbortError") return "failed";
      // Any other error: fall through to the clipboard path.
    }
  }

  // Clipboard fallback.
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(message);
      return "copied";
    } catch {
      return "failed";
    }
  }

  return "failed";
}
