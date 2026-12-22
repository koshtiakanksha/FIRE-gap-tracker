import type { ChangeMove } from "../lib/whatWouldChangeIt";

interface WhatMovesNeedleProps {
  moves: ChangeMove[];
  /** Applies a move's inputs as the new plan (updates the verdict and chart). */
  onApply: (move: ChangeMove) => void;
  /** The currently-applied move, so the active card can read as selected. */
  activeId?: ChangeMove["id"] | null;
}

/**
 * "What would change it?" — three tappable cards. Each shows the resulting
 * age in large type; tapping one re-runs the plan with that change applied,
 * which updates the verdict and the chart in Section 3.
 */
export default function WhatMovesNeedle({ moves, onApply, activeId }: WhatMovesNeedleProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {moves.map((move) => {
        const active = move.id === activeId;
        return (
          <button
            key={move.id}
            type="button"
            onClick={() => onApply(move)}
            aria-pressed={active}
            className={`rounded-xl border bg-white p-5 text-left shadow-sm transition-colors hover:border-ink/40 ${
              active ? "border-ink ring-1 ring-ink/20" : "border-paper-dim"
            }`}
          >
            <p className="text-sm font-medium text-ink">{move.action}</p>
            <p className="mt-3 font-display text-4xl font-semibold leading-none text-ink">
              {move.newAge !== null ? move.newAge : "—"}
            </p>
            <p className="mt-2 text-sm text-slate">{move.outcome}</p>
          </button>
        );
      })}
    </div>
  );
}
