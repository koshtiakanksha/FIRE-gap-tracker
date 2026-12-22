import { useState } from "react";
import type { MonteCarloSummary, ScenarioComparison } from "../types/fire";
import MonteCarloChart from "./MonteCarloChart";
import { formatAgePhrase } from "../lib/formatters";

interface RiskDiagnosisSectionProps {
  monteCarlo: MonteCarloSummary;
  /** The "returns 2% lower" what-if, moved here from the needle section. */
  lowerReturns: ScenarioComparison | null;
  currentAge: number;
  numSimulations: number;
}

/**
 * Section 5 — "What if markets are bad?". Everything about uncertainty rather
 * than the single deterministic answer, said in plain language: how often the
 * plan works across thousands of random futures, how bad a bad run gets, and
 * the one market-side what-if (returns 2% lower). The simulation chart itself
 * is kept behind a toggle so the section stays readable by default.
 */
export default function RiskDiagnosisSection({
  monteCarlo,
  lowerReturns,
  currentAge,
  numSimulations,
}: RiskDiagnosisSectionProps) {
  const [showChart, setShowChart] = useState(false);

  const successOutOf100 = Math.round(monteCarlo.probabilityOfSuccessPct);

  return (
    <div className="space-y-4">
      <p className="font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
        In {successOutOf100} of 100 simulated futures, you get there.
      </p>

      <p className="text-base text-ink">{badRunSentence(monteCarlo)}</p>

      {lowerReturns && (
        <div className="rounded-xl border border-paper-dim bg-white p-4">
          <p className="text-sm font-medium text-ink">If returns run 2% lower</p>
          <p className="mt-1 text-sm text-slate">{lowerReturns.resultText}</p>
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowChart((v) => !v)}
          aria-expanded={showChart}
          className="text-sm font-medium text-slate underline decoration-slate/40 underline-offset-4 transition-colors hover:text-ink"
        >
          {showChart ? "Hide simulation" : "Show simulation"}
        </button>
        {showChart && (
          <div className="mt-3">
            <MonteCarloChart
              chartPaths={monteCarlo.chartPaths}
              currentAge={currentAge}
              numSimulations={numSimulations}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Phrases the unlucky (90th-percentile) outcome in plain words: "A bad run
 * could push it to your late 70s." Falls back gracefully when even the
 * unlucky case doesn't reach FIRE.
 */
function badRunSentence(monteCarlo: MonteCarloSummary): string {
  if (monteCarlo.p90FireAge === null) {
    return "In a bad run, the plan may not reach a stopping point within a working lifetime.";
  }
  return `A bad run could push it to your ${decadePhrase(monteCarlo.p90FireAge)}.`;
}

/**
 * Turns an age into a spoken decade band: 77 -> "late 70s", 72 -> "early 70s",
 * 75 -> "mid 70s". Reads more honestly than a single false-precision age for a
 * percentile estimate.
 */
function decadePhrase(age: number): string {
  const rounded = Math.round(age);
  if (rounded > 90) return formatAgePhrase(age);
  const decade = Math.floor(rounded / 10) * 10;
  const within = rounded - decade;
  const band = within <= 3 ? "early" : within <= 6 ? "mid" : "late";
  return `${band} ${decade}s`;
}
