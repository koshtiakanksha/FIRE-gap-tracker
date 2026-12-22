import { useEffect, useMemo, useState } from "react";
import InputPanel from "./InputPanel";
import MetricCard, { GapSummaryCard } from "./MetricCard";
import ProgressBar from "./ProgressBar";
import ChartViewToggle from "./ChartViewToggle";
import ReturnPathCards from "./ReturnPathCards";
import RiskDiagnosisSection from "./RiskDiagnosisSection";
import WhatMovesNeedle from "./WhatMovesNeedle";
import ScenarioActions from "./ScenarioActions";
import type { FireInputs, FireResults } from "../types/fire";
import { calculateFireResults, calculateScenarioComparisons } from "../lib/fireCalculations";
import { calculateMonteCarloSummary, DEFAULT_NUM_SIMULATIONS } from "../lib/monteCarlo";
import { calculateSavingsRateRealism } from "../lib/savingsRealism";
import { calculateSensitivityAnalysis } from "../lib/sensitivityAnalysis";
import { validateFireInputs } from "../lib/validation";
import { formatCurrency, formatPercent } from "../lib/formatters";
import { saveInputsToLocalStorage } from "../lib/scenarioStorage";
import { useDebouncedValue } from "../lib/useDebouncedValue";

interface DashboardProps {
  inputs: FireInputs;
  onInputsChange: (next: FireInputs) => void;
  /** Takes the visitor back to the one-answer first screen. */
  onBack: () => void;
}

/**
 * The full breakdown: every chart, range, Monte Carlo path, and risk read.
 * This is everything that used to be the whole app, now living behind the
 * "See the full breakdown" button on the first screen so a new visitor isn't
 * met with a wall of numbers before they've seen their own single answer.
 */
export default function Dashboard({ inputs, onInputsChange, onBack }: DashboardProps) {
  const [inputsState, setInputsState] = useState<FireInputs>(inputs);

  // Keep the lifted-up inputs (shared with the first screen) in sync as the
  // user edits fields here.
  function setInputs(next: FireInputs) {
    setInputsState(next);
    onInputsChange(next);
  }

  // Autosave on every change. Cheap, synchronous, and exactly what the spec asks for.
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

  // Monte Carlo (hundreds of multi-decade simulations) and sensitivity
  // analysis (5 extra full pipeline runs) are both meaningfully more
  // expensive than the instant deterministic dashboard above. Debouncing
  // them keeps typing in the input panel feeling immediate — these two
  // sections settle a moment after the user stops adjusting inputs, rather
  // than recomputing on every single keystroke.
  const debouncedInputs = useDebouncedValue(inputsState, 400);
  const debouncedIsValid = useMemo(() => validateFireInputs(debouncedInputs).length === 0, [debouncedInputs]);
  const isRecalculatingRisk = isValid && JSON.stringify(inputsState) !== JSON.stringify(debouncedInputs);

  const monteCarlo = useMemo(() => {
    if (!debouncedIsValid) return null;
    return calculateMonteCarloSummary(debouncedInputs, DEFAULT_NUM_SIMULATIONS);
  }, [debouncedInputs, debouncedIsValid]);

  const debouncedResults = useMemo(() => {
    if (!debouncedIsValid) return null;
    return calculateFireResults(debouncedInputs);
  }, [debouncedInputs, debouncedIsValid]);

  const savingsRealism = useMemo(() => {
    if (!debouncedResults) return null;
    return calculateSavingsRateRealism(debouncedInputs, debouncedResults.requiredMonthlyInvestment);
  }, [debouncedInputs, debouncedResults]);

  const sensitivity = useMemo(() => {
    if (!debouncedIsValid) return null;
    return calculateSensitivityAnalysis(debouncedInputs);
  }, [debouncedInputs, debouncedIsValid]);

  return (
    <div className="min-h-screen bg-paper">
      <DashboardHeader onBack={onBack} />

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* Input column */}
          <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-xl border border-paper-dim bg-white p-5 shadow-sm">
              <InputPanel inputs={inputsState} errors={errors} onChange={setInputs} />
            </div>
            <ScenarioActions inputs={inputsState} onApplyInputs={setInputs} />
          </div>

          {/* Results column */}
          <div className="space-y-6">
            {!isValid && (
              <div className="rounded-xl border border-ember/30 bg-ember/5 p-5">
                <p className="text-sm font-medium text-ink">Fix the highlighted inputs to see your results.</p>
                <p className="mt-1 text-xs text-slate">
                  Your dashboard updates the moment every field is valid — nothing is calculated from guesses.
                </p>
              </div>
            )}

            {isValid && results && (
              <>
                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <MetricCard
                    label="FIRE number (today's dollars)"
                    value={formatCurrency(results.fireNumberToday)}
                    subtext="What you'd need if you retired today, in today's spending power."
                    accent="ink"
                  />
                  <MetricCard
                    label="FIRE number (future dollars)"
                    value={formatCurrency(results.fireNumberAtTargetAge)}
                    subtext={`What it's projected to cost at age ${Math.round(inputsState.targetFireAge)}, after ${inputsState.inflationPct}% annual inflation.`}
                    accent="ember"
                  />
                  <MetricCard
                    label="Current progress"
                    value={formatPercent(results.progressPct)}
                    subtext="Current invested assets ÷ today's-dollars FIRE number."
                    accent="moss"
                  />

                  <ProgressBarCard results={results} />

                  <MetricCard
                    label="Required monthly investment"
                    value={formatCurrency(results.requiredMonthlyInvestment)}
                    subtext={`To reach FIRE by age ${Math.round(inputsState.targetFireAge)}, against the inflation-adjusted (future-dollars) target.${
                      !results.requiredContributionReachable ? " Not achievable at any contribution level." : ""
                    }`}
                    accent="gold"
                  />

                  <GapSummaryCard>
                    {results.timelineStatus === "already-fi"
                      ? "You've already crossed your FIRE number — congratulations, you're financially independent by this plan's math."
                      : `You need ${formatCurrency(results.fireGap)} more (today's dollars) to reach financial independence.`}
                  </GapSummaryCard>
                </section>

                <div className="rounded-lg bg-paper-dim/60 px-4 py-3">
                  <p className="text-xs text-slate">
                    <span className="font-medium text-ink">Today's dollars</span> show the value in current spending
                    power. <span className="font-medium text-ink">Future dollars</span> include inflation and
                    estimate how much the same lifestyle may cost later.
                  </p>
                </div>

                <ChartViewToggle
                  combinedProjection={results.combinedProjection}
                  monteCarloChartPaths={monteCarlo?.chartPaths ?? []}
                  numSimulations={monteCarlo?.numSimulations ?? DEFAULT_NUM_SIMULATIONS}
                  currentAge={inputsState.currentAge}
                  fireAge={results.estimatedFireAge}
                />

                <ReturnPathCards
                  conservative={results.returnPaths.conservative}
                  base={results.returnPaths.base}
                  optimistic={results.returnPaths.optimistic}
                  currentAge={inputsState.currentAge}
                />

                {comparisons && <WhatMovesNeedle comparisons={comparisons} />}

                {monteCarlo && sensitivity ? (
                  <div className={isRecalculatingRisk ? "opacity-60 transition-opacity" : "transition-opacity"}>
                    <RiskDiagnosisSection
                      monteCarlo={monteCarlo}
                      savingsRealism={savingsRealism}
                      sensitivity={sensitivity}
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-paper-dim bg-white p-5 text-sm text-slate shadow-sm">
                    Running the risk simulation…
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function ProgressBarCard({ results }: { results: FireResults }) {
  return (
    <div className="sm:col-span-2 lg:col-span-1">
      <ProgressBar progressPct={results.progressPct} isAlreadyFi={results.timelineStatus === "already-fi"} />
    </div>
  );
}

function DashboardHeader({ onBack }: { onBack: () => void }) {
  return (
    <header className="bg-ink">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-paper/60 transition-colors hover:text-paper"
        >
          ← Back to the one-answer view
        </button>
        <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-gold">Financial independence dashboard</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-paper sm:text-4xl">The full breakdown</h1>
        <p className="mt-2 text-base text-paper/70">
          Every chart, range, and assumption behind your number. Adjust any input to see it move.
        </p>
        <p className="mt-4 max-w-2xl text-xs text-paper/50">
          For educational planning only, not financial advice. Nothing leaves your browser.
        </p>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-paper-dim">
      <div className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate sm:px-6 lg:px-8">
        Projections grow expenses with inflation, model a conservative/base/optimistic return range, and now run a
        Monte Carlo simulation with simplified, randomly-varying returns to estimate a probability range. This still
        doesn't account for taxes or account types, and is not financial advice — treat it as a directional
        planning tool, not a forecast.
      </div>
    </footer>
  );
}
