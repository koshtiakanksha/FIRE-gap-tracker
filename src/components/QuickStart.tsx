import { useEffect, useMemo, useState } from "react";
import ShareButton from "./ShareButton";
import ResultTabs from "./ResultTabs";
import FeedbackBox from "./FeedbackBox";
import Logo, { LogoMark } from "./Logo";
import { HouseholdToggle } from "./EditPanel";
import { stopPhrase, type Household } from "../lib/household";
import {
  estimateFireAge,
  isPastWorkingLifetime,
  quickAnswersAreComplete,
  type QuickAnswers,
  type QuickAssumptions,
} from "../lib/quickEstimate";
import { calculateFireResults } from "../lib/fireCalculations";
import type { FireInputs } from "../types/fire";

interface QuickStartProps {
  /**
   * Called once the visitor has a result and wants every chart and number.
   * Receives the full inputs behind the headline so the dashboard starts
   * exactly where the one-answer view left off.
   */
  onSeeFullBreakdown: (inputs: FireInputs) => void;
  /** Fires the first time a visitor sees a real age (for analytics). */
  onResultShown: () => void;
  /** Saved numbers from an earlier visit, used to fill the boxes. */
  initialInputs?: FireInputs | null;
  /** Called whenever the answer's inputs change, so they can be saved. */
  onInputsChange?: (inputs: FireInputs) => void;
  household: Household;
  onHouseholdChange: (next: Household) => void;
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
export default function QuickStart({
  onSeeFullBreakdown,
  onResultShown,
  initialInputs,
  onInputsChange,
  household,
  onHouseholdChange,
}: QuickStartProps) {
  const us = household === "us";
  const [age, setAge] = useState(initialInputs ? String(initialInputs.currentAge) : "");
  const [savings, setSavings] = useState(initialInputs ? String(initialInputs.currentAssets) : "");
  const [monthly, setMonthly] = useState(initialInputs ? String(initialInputs.monthlyInvestment) : "");
  const [spending, setSpending] = useState(initialInputs ? String(Math.round(initialInputs.annualExpenses / 12)) : "");
  /** Extra monthly saving from the "Save more" slider, added on top of the box. */
  const [extraMonthly, setExtraMonthly] = useState(0);
  /** Fine-tune tab overrides (growth, inflation, spend rate). Empty = defaults. */
  const [assumptions, setAssumptions] = useState<QuickAssumptions>(() =>
    initialInputs
      ? {
          expectedReturnPct: initialInputs.expectedReturnPct,
          inflationPct: initialInputs.inflationPct,
          safeWithdrawalRatePct: initialInputs.safeWithdrawalRatePct,
        }
      : {},
  );
  const [hasShownResult, setHasShownResult] = useState(false);

  const currentAge = parseNumber(age);
  const currentSavings = parseNumber(savings);
  const monthlySaving = addFinite(parseNumber(monthly), extraMonthly);
  const monthlySpending = parseNumber(spending);

  const answers = useMemo<QuickAnswers | null>(() => {
    const candidate = { currentAge, currentSavings, monthlySaving, monthlySpending };
    return quickAnswersAreComplete(candidate) ? candidate : null;
  }, [currentAge, currentSavings, monthlySaving, monthlySpending]);

  const estimate = useMemo(() => {
    if (!answers) return null;
    const e = estimateFireAge(answers, assumptions);
    // Keep a goal age and market setting chosen on the plan page.
    if (initialInputs) {
      e.inputs = {
        ...e.inputs,
        targetFireAge: Math.max(initialInputs.targetFireAge, answers.currentAge + 1),
        volatilityPct: initialInputs.volatilityPct,
      };
    }
    return e;
    // initialInputs is only a starting point; changes to it come from this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, assumptions]);

  useEffect(() => {
    if (estimate && extraMonthly === 0) onInputsChange?.(estimate.inputs);
  }, [estimate, extraMonthly, onInputsChange]);
  const results = useMemo(() => (estimate ? calculateFireResults(estimate.inputs) : null), [estimate]);

  // Count "saw my result" exactly once, the first time a real age appears.
  // No numbers are sent — see lib/analytics.ts.
  const hasOnTrackResult = Boolean(estimate && estimate.status === "on-track" && estimate.fireAge !== null);
  useEffect(() => {
    if (hasOnTrackResult && !hasShownResult) {
      setHasShownResult(true);
      onResultShown();
    }
  }, [hasOnTrackResult, hasShownResult, onResultShown]);

  const shareableAge =
    estimate && estimate.status === "on-track" && !isPastWorkingLifetime(estimate.fireAge) ? estimate.fireAge : null;

  return (
    <div className="min-h-[100svh]">
      {/* Top bar: logo + who made it. */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <a
          href="https://akankshakoshti.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-slate hover:text-ink"
        >
          by Akanksha Koshti
        </a>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-12">
        {/* Hero: what FIRE is, in three lines. */}
        <section className="pt-4 pb-8 text-center sm:pt-8 sm:pb-10">
          <h1 className="font-display text-6xl font-bold leading-none tracking-tight text-ink sm:text-7xl">
            FIRE<span className="text-ember">.</span>
          </h1>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-ember sm:text-sm">
            Financial Independence, Retire Early
          </p>
          <p className="mx-auto mt-4 max-w-md text-base text-slate sm:text-lg">
            The day your savings can pay your bills, so work becomes a choice. Find out when that is for you.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-medium text-slate">
            <span className="rounded-full bg-white px-3 py-1 shadow-sm">4 questions</span>
            <span className="rounded-full bg-white px-3 py-1 shadow-sm">30 seconds</span>
            <span className="rounded-full bg-white px-3 py-1 shadow-sm">No sign-up</span>
          </div>
        </section>

        {/* Questions on the left, answer on the right (stacked on phones). */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-paper-dim bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Your numbers</p>
              <HouseholdToggle value={household} onChange={onHouseholdChange} />
            </div>
            <div className="space-y-3">
              <QuickField id="q-age" label={us ? "Your age (the older of you)" : "Your age"} value={age} onChange={setAge} suffix="yrs" placeholder="30" />
              <QuickField id="q-savings" label={us ? "Saved so far, together" : "Saved so far"} value={savings} onChange={setSavings} prefix="$" placeholder="25000" />
              <QuickField id="q-monthly" label={us ? "You both save each month" : "You save each month"} value={monthly} onChange={setMonthly} prefix="$" placeholder="1000" />
              <QuickField id="q-spend" label={us ? "You both spend each month" : "You spend each month"} value={spending} onChange={setSpending} prefix="$" placeholder="4000" />
            </div>
            <p className="mt-4 text-xs text-slate">Your numbers never leave your browser.</p>
          </div>

          <div
            className="flex flex-col justify-center rounded-2xl bg-ink p-6 text-paper shadow-sm sm:p-8"
            aria-live="polite"
          >
            {estimate && answers ? (
              <>
                <Answer estimate={estimate} currentAge={answers.currentAge} household={household} />
                {estimate.status !== "already-fi" && (
                  <SaveMoreSlider extraMonthly={extraMonthly} onChange={setExtraMonthly} />
                )}
                {shareableAge !== null && (
                  <div className="mt-5 flex justify-center">
                    <ShareButton fireAge={shareableAge} together={us} />
                  </div>
                )}
              </>
            ) : (
              <EmptyAnswer />
            )}
          </div>
        </section>

        {estimate && answers && results && (
          <div className="mx-auto max-w-2xl">
            <ResultTabs
              answers={answers}
              assumptions={assumptions}
              onAssumptionsChange={setAssumptions}
              inputs={estimate.inputs}
              results={results}
              onShowAllMaths={() => onSeeFullBreakdown(estimate.inputs)}
            />
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => onSeeFullBreakdown(estimate.inputs)}
                className="rounded-full border border-ink px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-paper"
              >
                See your full plan →
              </button>
            </div>
            <FeedbackBox page="start" className="mt-10" />
          </div>
        )}

        <p className="mt-12 text-center text-xs text-slate/80">Educational planning only, not financial advice.</p>
      </main>
    </div>
  );
}

/** What the answer card shows before all four boxes are filled. */
function EmptyAnswer() {
  return (
    <div className="py-6 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-paper/10">
        <LogoMark size={36} />
      </div>
      <p className="font-display text-2xl font-semibold">Your age shows up here</p>
      <p className="mt-2 text-sm text-paper/70">Fill in the four boxes. It updates as you type.</p>
    </div>
  );
}

function Answer({
  estimate,
  currentAge,
  household,
}: {
  estimate: ReturnType<typeof estimateFireAge>;
  currentAge: number;
  household: Household;
}) {
  if (estimate.status === "already-fi") {
    return (
      <div className="text-center">
        <p className="font-display text-4xl font-semibold text-moss-dim">{household === "us" ? "You're both already there." : "You're already there."}</p>
        <p className="mt-2 text-sm text-paper/70">Your savings could cover your spending today.</p>
      </div>
    );
  }

  if (estimate.status === "unreachable" || isPastWorkingLifetime(estimate.fireAge)) {
    return (
      <div className="text-center">
        <p className="font-display text-3xl font-semibold leading-tight">Not before 90 at this pace.</p>
        <p className="mt-2 text-sm text-paper/70">Drag the slider. A little more each month changes this fast.</p>
      </div>
    );
  }

  const years = Math.max(0, Math.round((estimate.fireAge as number) - currentAge));
  return (
    <div className="text-center">
      <p className="text-sm font-medium text-paper/70">{stopPhrase(household)}</p>
      <p className="font-display text-8xl font-bold leading-none text-ember">{estimate.fireAge}</p>
      <p className="mt-2 text-sm text-paper/70">
        in {years} {years === 1 ? "year" : "years"}
      </p>
    </div>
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
    <div className="mt-6 rounded-xl bg-paper/5 p-4">
      <label htmlFor="save-more" className="flex items-baseline justify-between text-sm font-medium text-paper">
        <span>
          What if you saved{" "}
          <span className="font-mono-num text-ember">+${extraMonthly.toLocaleString("en-US")}</span> more a month?
        </span>
        {extraMonthly > 0 && (
          <button
            type="button"
            onClick={() => onChange(0)}
            className="text-xs font-normal text-paper/60 underline underline-offset-2 hover:text-paper"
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
      <p className="mt-1 text-xs text-paper/60">Drag it and watch your age move.</p>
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
          className={`w-full rounded-xl border border-paper-dim bg-white py-3 font-mono-num text-base text-ink shadow-sm transition-colors hover:border-slate/40 focus-visible:outline-none ${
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
