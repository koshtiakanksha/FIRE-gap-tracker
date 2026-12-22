/**
 * A thin, privacy-safe wrapper over Vercel Web Analytics custom events.
 *
 * Two rules this file exists to enforce:
 *
 * 1. We only ever count two things — that someone saw their result, and that
 *    someone shared. No dollar amounts, no ages, no savings numbers. Nothing
 *    about a visitor's actual plan leaves their browser. The event names are
 *    fixed here so no caller can accidentally attach personal data.
 *
 * 2. It must never throw. Analytics failing (blocked, offline, not yet
 *    initialised) can't be allowed to break the one answer the visitor came
 *    for. Every call is wrapped so a missing or erroring tracker is a no-op.
 */

import { track } from "@vercel/analytics";

/** The only events this app reports. Intentionally a closed set. */
export type AnalyticsEvent = "saw_result" | "shared" | "feedback_love" | "feedback_confusing" | "feedback_idea";

/**
 * Records one of the two allowed events. No properties are ever passed, by
 * design — the event name alone is the whole signal. Safe to call anywhere;
 * swallows every error.
 */
export function trackEvent(event: AnalyticsEvent): void {
  try {
    track(event);
  } catch {
    // Analytics is best-effort. Never let it interrupt the user.
  }
}
