import { useState } from "react";
import { trackEvent } from "../lib/analytics";
import {
  REACTION_LABEL,
  canSaveFeedback,
  feedbackEmailLink,
  newFeedbackId,
  feedbackPostLink,
  reactionPrompt,
  sendFeedback,
  type FeedbackPage,
  type Reaction,
} from "../lib/feedback";

const EMOJI: Record<Reaction, string> = { love: "😍", confusing: "😕", idea: "💡" };

/**
 * "How was this?" A tap saves the reaction to the feedback sheet; typing more
 * and pressing Send saves the message too. Email and X are extra options.
 * Nothing about the visitor's money is ever sent.
 */
export default function FeedbackBox({ page, className = "" }: { page: FeedbackPage; className?: string }) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  // One ID per box: the tap creates the sheet row, the note updates it.
  const [feedbackId] = useState(newFeedbackId);
  const saving = canSaveFeedback();
  const sent = status === "sent";

  function pick(r: Reaction) {
    if (reaction !== r) {
      trackEvent(`feedback_${r}`);
      void sendFeedback({ id: feedbackId, reaction: r, page });
    }
    setReaction(r);
  }

  async function handleSend() {
    const note = message.trim();
    if (!reaction || note === "" || status === "sending") return;
    setStatus("sending"); // locks the button straight away, so one click = one send
    await sendFeedback({ id: feedbackId, reaction, message: note, page });
    setStatus("sent");
    setMessage("");
  }

  return (
    <section className={`rounded-2xl border border-paper-dim bg-white p-5 text-center shadow-sm ${className}`}>
      <p className="font-display text-xl font-semibold text-ink">How was this?</p>
      <p className="mt-1 text-sm text-slate">Tell me what to fix or build next. I read every one.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Quick reaction">
        {(Object.keys(REACTION_LABEL) as Reaction[]).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={reaction === r}
            onClick={() => pick(r)}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
              reaction === r ? "border-ink bg-ink text-paper" : "border-paper-dim bg-paper text-ink hover:border-slate/40"
            }`}
          >
            <span aria-hidden="true">{EMOJI[r]}</span> {REACTION_LABEL[r]}
          </button>
        ))}
      </div>

      {reaction && (
        <div className="mx-auto mt-4 max-w-md text-left">
          <p className="mb-2 text-center text-sm text-moss" role="status">
            {sent ? "Got it, thank you!" : saving ? "Thanks, saved! Want to add a note? (optional)" : "Thanks! Want to tell me more?"}
          </p>
          {!sent && (
            <>
              <label htmlFor={`feedback-text-${page}`} className="sr-only">
                {reactionPrompt(reaction)}
              </label>
              <textarea
                id={`feedback-text-${page}`}
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={reactionPrompt(reaction)}
                className="w-full rounded-xl border border-paper-dim bg-paper p-3 text-sm text-ink focus-visible:outline-none"
              />
              {saving ? (
                <div className="mt-2 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={message.trim() === "" || status === "sending"}
                    className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-paper hover:bg-ink-light disabled:opacity-40"
                  >
                    {status === "sending" ? "Sending…" : "Send note"}
                  </button>
                  <p className="text-xs text-slate">
                    or{" "}
                    <a href={feedbackPostLink(message || REACTION_LABEL[reaction])} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                      post it on X
                    </a>
                  </p>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  <a href={feedbackEmailLink(reaction, message)} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink-light">
                    Send by email
                  </a>
                  <a
                    href={feedbackPostLink(message || REACTION_LABEL[reaction])}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-ink px-4 py-2 text-sm font-semibold text-ink hover:bg-ink hover:text-paper"
                  >
                    Post on X
                  </a>
                </div>
              )}
              <p className="mt-2 text-center text-xs text-slate">Don't include your money numbers. They're yours.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
