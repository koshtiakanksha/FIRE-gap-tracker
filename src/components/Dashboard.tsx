import { useEffect, useMemo, useState, type ReactNode } from "react";
import InputPanel from "./InputPanel";
import GrowthChart from "./GrowthChart";
import WhatMovesNeedle from "./WhatMovesNeedle";
import RiskDiagnosisSection from "./RiskDiagnosisSection";
import ScenarioActions from "./ScenarioActions";
import InfoTooltip from "./InfoTooltip";
import type { FireInputs, FireResults } from "../types/fire";
import { calculateFireResults, calculateScenarioComparisons } from "../lib/fireCalculations";
import { calculateMonteCarloSummary, DEFAULT_NUM_SIMULATIONS } from "../lib/monteCarlo";
import { validateFireInputs } from "../lib/validation";
import { formatCurrency, formatCurrencyCompact, formatPercent, formatAgePhrase } from "../lib/formatters";
import { saveInputsToLocalStorage } from "../lib/scenarioStorage";
import { buildVerdict, extraMonthlySavingToHitTarget, type VerdictTone } from "../lib/verdict";
import { buildChangeMoves, type ChangeMove } from "../lib/whatWouldChangeIt";
import { useDebouncedValue } from "../lib/useDebouncedValue";

interface DashboardProps {
  inputs: FireInputs;
  onInputsChange: (next: FireInputs) => void;
  onBack: () => void;
}

/**
 * "Your full plan" — the breakdown, rebuilt as a single full-width column of
 * plain-question sections, each with one big number. The inputs live in a
 * collapsed "Change your numbers" bar under the header, so the answers lead
 * and the knobs are there when wanted.
 */
export default function Dashboard({ inputs, onInputsChange, onBack }: DashboardProps) {
  const [inputsState, setInputsState] = useState<FireInputs>(inputs);
  const [showInputs, setShowInputs] = useState(false);
  /** Which "what would change it" move is currently applied, for the active state. */
  const [activeMoveId, setActiveMoveId] = useState<ChangeMove["id"] | null>(null);

  function setInputs(next: FireInputs) {
    setInputsState(next);
    onInputsChange(next);
    setActiveMoveId(null);
  }

  useEffect(() => {
    saveInputsToLocalStorage(inputsState);
  }, [inputsState]);

  const errors = useMemo(() => validateFireInputs(inputsState), [inputsState]);
  const isValid = errors.length === 0;

  const results = useMemo(() => {
    if (!isValid) return null;
    return calculateFireResults(inputsState);
  }, [inputsState, isValid]);

  const comparisons = useMemo(() => {
    if (!isValid || !results) return null;
    return calculateScenarioComparisons(inputsState, results);
  }, [inputsState, isValid, results]);

  const changeMoves = useMemo(() => {
    if (!isValid || !results) return null;
    return buildChangeMoves(inputsState, results);
  }, [inputsState, isValid, results]);

  // Monte Carlo is the expensive piece — debounce it so editing stays snappy.
  const debouncedInputs = useDebouncedValue(inputsState, 400);
  const debouncedIsValid = useMemo(() => validateFireInputs(debouncedInputs).length === 0, [debouncedInputs]);

  const monteCarlo = useMemo(() => {
    if (!debouncedIsValid) return null;
    return calculateMonteCarloSummary(debouncedInputs, DEFAULT_NUM_SIMULATIONS);
  }, [debouncedInputs, debouncedIsValid]);

  function applyMove(move: ChangeMove) {
    setInputsState(move.inputs);
    onInputsChange(move.inputs);
    setActiveMoveId(move.id);
  }

  const lowerReturns = comparisons?.find((c) => c.id === "lower-returns") ?? null;

  return (
    <div className="min-h-screen bg-paper">
      <DashboardHeader onBack={onBack} />

      <main className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
        {/* Collapsed "Change your numbers" bar. */}
        <div className="mt-4 rounded-xl border border-paper-dim bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowInputs((v) => !v)}
            aria-expanded={showInputs}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left"
          >
            <span className="text-base font-medium text-ink">Change your numbers</span>
            <span className="text-slate" aria-hidden="true">
              {showInputs ? "▴" : "▾"}
            </span>
          </button>
          {showInputs && (
            <div className="space-y-6 border-t border-paper-dim px-5 py-5">
              <InputPanel inputs={inputsState} errors={errors} onChange={setInputs} />
              <ScenarioActions inputs={inputsState} onApplyInputs={setInputs} />
            </div>
          )}
        </div>

        {!isValid && (
          <div className="mt-6 rounded-xl border border-ember/30 bg-ember/5 p-5">
            <p className="text-base font-medium text-ink">Fix your inputs to see the plan.</p>
            <p className="mt-1 text-sm text-slate">
              Open “Change your numbers” above — the plan updates the moment every field is valid.
            </p>
          </div>
        )}

        {isValid && results && (
          <div className="mt-8 space-y-12">
            <NeedSection results={results} inputs={inputsState} />
            <WhereSection results={results} />
            <VerdictSection results={results} inputs={inputsState} activeMoveId={activeMoveId} />
            <ChangeSection changeMoves={changeMoves} activeMoveId={activeMoveId} onApplyMove={applyMove} />
            {monteCarlo ? (
              <BadMarketsSection
                monteCarlo={monteCarlo}
                lowerReturns={lowerReturns}
                currentAge={inputsState.currentAge}
              />
            ) : (
              <section>
                <SectionHeading>What if markets are bad?</SectionHeading>
                <p className="mt-3 text-sm text-slate">Running the simulation…</p>
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section 1 — How much do you need?
// ---------------------------------------------------------------------------

function NeedSection({ results, inputs }: { results: FireResults; inputs: FireInputs }) {
  return (
    <section>
      <SectionHeading>How much do you need?</SectionHeading>
      <p className="mt-3 font-display text-5xl font-semibold leading-none text-ink">
        {formatCurrencyCompact(results.fireNumberToday)}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-base text-ink">
        <span>
          {formatCurrency(inputs.annualExpenses)} a year ÷ {formatPercent(inputs.safeWithdrawalRatePct, 0)}
        </span>
        <InfoTooltip term="safe withdrawal rate">
          The share of your portfolio you plan to live on each year. 4% is a common rule of thumb.
        </InfoTooltip>
        <span>= {formatCurrency(results.fireNumberToday)}</span>
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-slate">
        <span>
          About {formatCurrencyCompact(results.fireNumberAtTargetAge)} in {targetYear(inputs)} dollars, because prices
          rise ({inputs.inflationPct}% a year).
        </span>
        <InfoTooltip term="future dollars">
          What the same lifestyle is projected to cost later, once inflation has grown your expenses. “Today's
          dollars” is the value in current spending power.
        </InfoTooltip>
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section 2 — Where are you now?
// ---------------------------------------------------------------------------

function WhereSection({ results }: { results: FireResults }) {
  const pct = Math.min(100, Math.max(0, results.progressPct));
  const alreadyThere = results.timelineStatus === "already-fi";
  const current = results.fireNumberToday - results.fireGap;

  return (
    <section>
      <SectionHeading>Where are you now?</SectionHeading>
      <p className="mt-3 text-base font-medium text-ink">
        {formatCurrency(current)} of {formatCurrency(results.fireNumberToday)} ({Math.round(pct)}%)
      </p>
      <div
        className="mt-3 h-4 w-full overflow-hidden rounded-full bg-paper-dim"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress toward your number"
      >
        <div
          className="h-full rounded-full bg-moss transition-[width] duration-500"
          style={{ width: `${alreadyThere ? 100 : pct}%` }}
        />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section 3 — Will you make it by {target}?
// ---------------------------------------------------------------------------

const TONE_TEXT: Record<VerdictTone, string> = {
  green: "text-moss",
  amber: "text-gold",
  red: "text-ember",
};

function VerdictSection({
  results,
  inputs,
  activeMoveId,
}: {
  results: FireResults;
  inputs: FireInputs;
  activeMoveId: ChangeMove["id"] | null;
}) {
  const target = Math.round(inputs.targetFireAge);
  const verdict = buildVerdict(results, inputs.targetFireAge);
  const extra = extraMonthlySavingToHitTarget(results, inputs.monthlyInvestment);

  return (
    <section>
      <SectionHeading>Will you make it by {target}?</SectionHeading>
      <p className={`mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl ${TONE_TEXT[verdict.tone]}`}>
        {verdict.headline}
      </p>
      {verdict.tone !== "green" && extra !== null && extra > 0 && (
        <p className="mt-2 text-base text-ink">
          Save {formatCurrency(extra)} more a month to stop at {target}.
        </p>
      )}
      {activeMoveId && (
        <p className="mt-2 text-sm text-slate">
          Showing a what-if. Open “Change your numbers” to reset to your real plan.
        </p>
      )}

      <div className="mt-5">
        <GrowthChart
          combinedProjection={results.combinedProjection}
          currentAge={inputs.currentAge}
          fireAge={results.estimatedFireAge}
          targetAge={inputs.targetFireAge}
        />
      </div>

      <p className="mt-4 text-sm text-ink">
        Good markets: {marketAge(results, "optimistic")} · Expected: {marketAge(results, "base")} · Bad markets:{" "}
        {marketAge(results, "conservative")}
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section 4 — What would change it?
// ---------------------------------------------------------------------------

function ChangeSection({
  changeMoves,
  activeMoveId,
  onApplyMove,
}: {
  changeMoves: ChangeMove[] | null;
  activeMoveId: ChangeMove["id"] | null;
  onApplyMove: (move: ChangeMove) => void;
}) {
  if (!changeMoves) return null;
  return (
    <section>
      <SectionHeading>What would change it?</SectionHeading>
      <div className="mt-4">
        <WhatMovesNeedle moves={changeMoves} onApply={onApplyMove} activeId={activeMoveId} />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section 5 — What if markets are bad?
// ---------------------------------------------------------------------------

function BadMarketsSection({
  monteCarlo,
  lowerReturns,
  currentAge,
}: {
  monteCarlo: Parameters<typeof RiskDiagnosisSection>[0]["monteCarlo"];
  lowerReturns: Parameters<typeof RiskDiagnosisSection>[0]["lowerReturns"];
  currentAge: number;
}) {
  return (
    <section>
      <SectionHeading>What if markets are bad?</SectionHeading>
      <div className="mt-3">
        <RiskDiagnosisSection
          monteCarlo={monteCarlo}
          lowerReturns={lowerReturns}
          currentAge={currentAge}
          numSimulations={monteCarlo.numSimulations}
        />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------

function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-xl font-semibold text-ink">{children}</h2>;
}

/** Calendar year the user reaches their target age, for the "future dollars" note. */
function targetYear(inputs: FireInputs): number {
  const now = new Date().getFullYear();
  const yearsOut = Math.max(0, Math.round(inputs.targetFireAge - inputs.currentAge));
  return now + yearsOut;
}

/**
 * One return path's FIRE age, phrased for the "Good / Expected / Bad markets"
 * line. The conservative (bad-markets) edge gets a "+" to read as "77 or
 * later," matching the spec's "Bad markets: 77+".
 */
function marketAge(results: FireResults, path: "conservative" | "base" | "optimistic"): string {
  const p = results.returnPaths[path];
  if (p.timelineStatus === "already-fi") return "now";
  if (p.timelineStatus === "unreachable" || p.estimatedFireAge === null) return "90+";
  const phrase = formatAgePhrase(p.estimatedFireAge);
  if (phrase === "not in a working lifetime") return "90+";
  return path === "conservative" ? `${phrase}+` : phrase;
}

function DashboardHeader({ onBack }: { onBack: () => void }) {
  return (
    <header className="bg-ink">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-paper/60 transition-colors hover:text-paper"
        >
          ← Back
        </button>
        <h1 className="font-display text-3xl font-semibold text-paper sm:text-4xl">Your full plan</h1>
        <p className="mt-2 text-sm text-paper/50">
          Educational planning only, not financial advice. Nothing leaves your browser.
        </p>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-paper-dim">
      <div className="mx-auto max-w-3xl px-4 py-6 text-sm text-slate sm:px-6">
        Projections grow expenses with inflation and run a Monte Carlo simulation to estimate a range. This doesn't
        model taxes or account types, and isn't financial advice — treat it as a directional planning tool.
      </div>
    </footer>
  );
}
