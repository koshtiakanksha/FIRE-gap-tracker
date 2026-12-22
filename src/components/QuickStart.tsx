import { useEffect, useMemo, useState } from "react";
import ShareButton from "./ShareButton";
import {
  estimateFireAge,
  quickAnswersAreComplete,
  type QuickAnswers,
} from "../lib/quickEstimate";
import type { FireInputs } from "../types/fire";
import { formatAge } from "../lib/formatters";

interface QuickStartProps {
  /**
   * Called once the visitor has a result and wants every chart and number.
   * Receives the full inputs behind the headline so the dashboard starts
   * exactly where the one-answer view left off.
   */
  onSeeFullBreakdown: (inputs: FireInputs) => void;
  /** Fires the first time a visitor sees a real age (for analytics). */
  onResultShown: () => void;
}

/**
 * The first screen, and the whole reason someone shares the link.
 *
 * Three empty boxes — age, current savings, monthly saving — and one big
 * answer: the age you could stop working. Everything heavier (charts, ranges,
 * Monte Carlo, risk) lives behind "See the full breakdown". The boxes start
 * empty so the answer is always the visitor's own, never a leftover sample.
 *
 * Mobile-first: on a phone the three questions and the answer are sized to sit
 * on one screen, stacked; the slider and share button follow just below.
 */
export default function QuickStart({ onSeeFullBreakdown, onResultShown }: QuickStartProps) {
  const [age, setAge] = useState("");
  const [savings, setSavings] = useState("");
  const [monthly, setMonthly] = useState("");
  /** Extra monthly saving from the "Save more" slider, added on top of the box. */
  const [extraMonthly, setExtraMonthly] = useState(0);
  const [hasShownResult, setHasShownResult] = useState(false);

  const answers: Partial<QuickAnswers> = {
    currentAge: parseNumber(age),
    currentSavings: parseNumber(savings),
    monthlySaving: addFinite(parseNumber(monthly), extraMonthly),
  };

  const currentAge = answers.currentAge;
  const currentSavings = answers.currentSavings;
  const monthlySaving = answers.monthlySaving;

  const estimate = useMemo(() => {
    if (!quickAnswersAreComplete({ currentAge, currentSavings, monthlySaving })) return null;
    return estimateFireAge({ currentAge, currentSavings, monthlySaving } as QuickAnswers);
  }, [currentAge, currentSavings, monthlySaving]);

  // Count "saw my result" exactly once, the first time a real age appears.
  // No numbers are sent — see lib/analytics.ts. Done in an effect, not during
  // render, so the state update and analytics call stay out of the render path.
  const hasOnTrackResult = Boolean(estimate && estimate.status === "on-track" && estimate.fireAge !== null);
  useEffect(() => {
    if (hasOnTrackResult && !hasShownResult) {
      setHasShownResult(true);
      onResultShown();
    }
  }, [hasOnTrackResult, hasShownResult, onResultShown]);

  return (
    <div className="mx-auto flex min-h-[100svh] max-w-xl flex-col justify-center px-5 py-8 sm:py-12">
      {/* Privacy + no sign-up, right at the top. */}
      <p className="mb-6 text-center text-xs font-medium text-slate">
        Nothing leaves your browser. No sign-up.
      </p>

      <div className="text-center">
        <span className="inline-block rounded-full bg-ink/5 px-2.5 py-1 font-mono-num text-[11px] font-semibold uppercase tracking-[0.15em] text-slate">
          FIRE
        </span>
        <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
          When can I stop working?
        </h1>
      </div>

      {/* Three questions. */}
      <div className="mt-7 space-y-4">
        <QuickField
          id="q-age"
          label="How old are you?"
          value={age}
          onChange={setAge}
          suffix="years"
          placeholder="30"
        />
        <QuickField
          id="q-savings"
          label="How much have you saved so far?"
          value={savings}
          onChange={setSavings}
          prefix="$"
          placeholder="25,000"
        />
        <QuickField
          id="q-monthly"
          label="How much do you save each month?"
          value={monthly}
          onChange={setMonthly}
          prefix="$"
          placeholder="1,000"
        />
      </div>

      {/* The one big answer. */}
      <div className="mt-8" aria-live="polite">
        {estimate ? (
          <Answer estimate={estimate} />
        ) : (
          <p className="text-center text-sm text-slate">
            Fill in the three boxes above to see the age you could stop working.
          </p>
        )}
      </div>

      {/* Slider: "Save $___ more a month" moves the age as you drag. */}
      {estimate && (
        <SaveMoreSlider
          extraMonthly={extraMonthly}
          onChange={setExtraMonthly}
        />
      )}

      {/* Share + full breakdown. */}
      {estimate && estimate.status === "on-track" && estimate.fireAge !== null && (
        <div className="mt-8 flex flex-col items-center gap-4">
          <ShareButton fireAge={estimate.fireAge} />
          <button
            type="button"
            onClick={() => onSeeFullBreakdown(estimate.inputs)}
            className="text-sm font-medium text-slate underline decoration-slate/40 underline-offset-4 transition-colors hover:text-ink"
          >
            See the full breakdown →
          </button>
        </div>
      )}

      {/* Even when we can't name an age, let people open the detailed view. */}
      {estimate && estimate.status !== "on-track" && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => onSeeFullBreakdown(estimate.inputs)}
            className="text-sm font-medium text-slate underline decoration-slate/40 underline-offset-4 transition-colors hover:text-ink"
          >
            See the full breakdown →
          </button>
        </div>
      )}

      <p className="mt-10 text-center text-xs text-slate/80">
        Made by{" "}
        <a
          href="https://x.com/akankshaIRL"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-slate underline decoration-slate/40 underline-offset-2 hover:text-ink"
        >
          @akankshaIRL
        </a>
        . Educational planning only, not financial advice.
      </p>
    </div>
  );
}

function Answer({ estimate }: { estimate: ReturnType<typeof estimateFireAge> }) {
  if (estimate.status === "already-fi") {
    return (
      <p className="text-center font-display text-2xl font-semibold leading-tight text-moss sm:text-3xl">
        You could stop working today.
      </p>
    );
  }

  if (estimate.status === "unreachable" || estimate.fireAge === null) {
    return (
      <p className="text-center text-base text-slate">
        At this savings rate, the numbers don't reach a stopping point within a lifetime. Try the slider below, or open
        the full breakdown to adjust the assumptions.
      </p>
    );
  }

  return (
    <p className="text-center font-display text-3xl font-semibold leading-tight text-ink sm:text-5xl">
      You could stop working at{" "}
      <span className="text-ember">{formatAge(estimate.fireAge)}</span>.
    </p>
  );
}

const SLIDER_MAX = 3000;
const SLIDER_STEP = 50;

function SaveMoreSlider({
  extraMonthly,
  onChange,
}: {
  extraMonthly: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="mt-8 rounded-xl border border-paper-dim bg-white/60 p-4">
      <label htmlFor="save-more" className="flex items-baseline justify-between text-sm font-medium text-ink">
        <span>
          Save{" "}
          <span className="font-mono-num text-ember">${extraMonthly.toLocaleString("en-US")}</span> more a month
        </span>
        {extraMonthly > 0 && (
          <button
            type="button"
            onClick={() => onChange(0)}
            className="text-xs font-normal text-slate underline decoration-slate/40 underline-offset-2 hover:text-ink"
          >
            reset
          </button>
        )}
      </label>
      <input
        id="save-more"
        type="range"
        min={0}
        max={SLIDER_MAX}
        step={SLIDER_STEP}
        value={extraMonthly}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-ember"
      />
      <p className="mt-1 text-xs text-slate">Drag to see how saving more moves the age.</p>
    </div>
  );
}

function QuickField({
  id,
  label,
  value,
  onChange,
  prefix,
  suffix,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-base text-slate">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full rounded-xl border border-paper-dim bg-white py-3.5 font-mono-num text-lg text-ink shadow-sm transition-colors hover:border-slate/40 focus-visible:outline-none ${
            prefix ? "pl-8" : "px-4"
          } ${suffix ? "pr-16" : "pr-4"}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono-num text-sm text-slate">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

/** "" / NaN-safe number parse: returns NaN for anything not a finite number. */
function parseNumber(raw: string): number {
  if (raw.trim() === "") return NaN;
  const n = Number(raw);
  return isFinite(n) ? n : NaN;
}

/** Adds a slider delta onto a possibly-NaN base, keeping NaN sticky. */
function addFinite(base: number, extra: number): number {
  if (!isFinite(base)) return base;
  return base + extra;
}
