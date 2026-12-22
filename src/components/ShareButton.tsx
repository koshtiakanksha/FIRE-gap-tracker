import { useState } from "react";
import { shareFireAge } from "../lib/share";
import { trackEvent } from "../lib/analytics";

interface ShareButtonProps {
  fireAge: number;
  /** "We can stop working at…" for couples. */
  together?: boolean;
}

/**
 * "Share" button for an on-track result. Produces a card that reveals only
 * the age — never a dollar amount — via the native share sheet, falling back
 * to copying the text. Reports a "shared" analytics event (no personal data).
 */
export default function ShareButton({ fireAge, together = false }: ShareButtonProps) {
  const [confirmation, setConfirmation] = useState<string | null>(null);

  async function handleShare() {
    const outcome = await shareFireAge(fireAge, together);
    if (outcome === "shared") {
      trackEvent("shared");
      setConfirmation("Shared");
    } else if (outcome === "copied") {
      trackEvent("shared");
      setConfirmation("Link copied");
    } else {
      setConfirmation(null);
      return;
    }
    window.setTimeout(() => setConfirmation(null), 2500);
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-2 rounded-full bg-ember px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-ember/90"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
        Share this
      </button>
      {confirmation && (
        <span className="text-sm font-medium text-moss" role="status">
          {confirmation}
        </span>
      )}
    </div>
  );
}
