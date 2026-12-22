import { useId, useState } from "react";

interface InfoTooltipProps {
  /** The term being explained, used for the accessible label. */
  term: string;
  /** The definition shown in the popover. */
  children: string;
}

/**
 * A small "?" affordance that reveals a one-line definition on hover, focus,
 * or tap — so definitions ("safe withdrawal rate", "today's dollars") stay
 * out of the main reading flow as paragraphs and only appear when asked for.
 *
 * Works with keyboard and touch (it's a real button that toggles on click),
 * not hover alone.
 */
export default function InfoTooltip({ term, children }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={`What is ${term}?`}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate/40 text-[10px] font-semibold leading-none text-slate transition-colors hover:border-ink hover:text-ink"
      >
        ?
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-10 mb-2 w-56 -translate-x-1/2 rounded-lg border border-paper-dim bg-white px-3 py-2 text-left text-xs font-normal leading-relaxed text-ink shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
}
