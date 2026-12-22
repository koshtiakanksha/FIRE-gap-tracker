import { useEffect, useId, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  ReferenceDot,
  ReferenceLine,
} from "recharts";
import type { FireInputs, FireResults } from "../types/fire";
import type { QuickAnswers, QuickAssumptions } from "../lib/quickEstimate";
import { estimateFireAge, MAX_SHOWN_AGE, QUICK_DEFAULTS } from "../lib/quickEstimate";
import { calculateMonteCarloSummary } from "../lib/monteCarlo";
import { createSeededRandom } from "../lib/randomGenerator";
import { formatAgeCapped, formatMoneyShort } from "../lib/formatters";
import { useDebouncedValue } from "../lib/useDebouncedValue";

type TabKey = "goal" | "faster" | "markets" | "tune";

const TABS: { key: TabKey; label: string }[] = [
  { key: "goal", label: "Your goal" },
  { key: "faster", label: "Get there faster" },
  { key: "markets", label: "Good & bad years" },
  { key: "tune", label: "Fine-tune" },
];

interface ResultTabsProps {
  answers: QuickAnswers;
  assumptions: QuickAssumptions;
  onAssumptionsChange: (next: QuickAssumptions) => void;
  inputs: FireInputs;
  results: FireResults;
  onShowAllMaths: () => void;
}

/**
 * Four small tabs under the big answer. Nothing opens until the visitor
 * picks one, and each tab shows one picture or one number plus one line,
 * so the first screen stays calm and the detail is there for anyone curious.
 */
export default function ResultTabs(props: ResultTabsProps) {
  const [open, setOpen] = useState<TabKey | null>(null);
  const baseId = useId();

  return (
    <div className="mt-8">
      <p className="mb-2 text-center text-xs font-medium uppercase tracking-[0.15em] text-slate">Want to dig in?</p>
      <div role="tablist" aria-label="More about your answer" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TABS.map((tab) => {
          const selected = open === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.key}`}
              onClick={() => setOpen(selected ? null : tab.key)}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-paper-dim bg-white text-ink hover:border-slate/40"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {open && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${open}`}
          aria-labelledby={`${baseId}-tab-${open}`}
          className="mt-3 rounded-2xl border border-paper-dim bg-white p-5 shadow-sm"
        >
          {open === "goal" && <GoalPanel {...props} />}
          {open === "faster" && <FasterPanel {...props} />}
          {open === "markets" && <MarketsPanel {...props} />}
          {open === "tune" && <TunePanel {...props} />}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Your goal                                                           */
/* ------------------------------------------------------------------ */

function GoalPanel({ inputs, results }: ResultTabsProps) {
  const pct = Math.min(100, Math.max(0, results.progressPct));
  return (
    <div>
      <p className="text-sm text-slate">You need about</p>
      <p className="font-display text-5xl font-semibold leading-none text-ink">
        {formatMoneyShort(results.fireNumberToday)}
      </p>
      <p className="mt-3 text-sm text-ink">
        {formatMoneyShort(inputs.annualExpenses)} a year ÷ {inputs.safeWithdrawalRatePct}% ={" "}
        {formatMoneyShort(results.fireNumberToday)}. At that size, your savings can pay your bills every year without
        running out.
      </p>
      <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-paper-dim">
        <div className="h-full rounded-full bg-moss" style={{ width: `${Math.max(pct, 1.5)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-slate">
        You have {formatMoneyShort(inputs.currentAssets)} of it ({Math.round(pct)}%). In today's money.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Get there faster                                                    */
/* ------------------------------------------------------------------ */

function roundTo(value: number, step: number) {
  return Math.max(step, Math.round(value / step) * step);
}

function FasterPanel({ answers, assumptions }: ResultTabsProps) {
  const rows = useMemo(() => {
    const now = estimateFireAge(answers, assumptions).fireAge;
    const spend = answers.monthlySpending ?? QUICK_DEFAULTS.annualExpenses / 12;
    const extraSave = roundTo(Math.max(answers.monthlySaving * 0.25, 200), 50);
    const lessSpend = roundTo(Math.max(spend * 0.1, 100), 50);

    const saveMore = estimateFireAge({ ...answers, monthlySaving: answers.monthlySaving + extraSave }, assumptions);
    const spendLess = estimateFireAge(
      { ...answers, monthlySpending: Math.max(1, spend - lessSpend), monthlySaving: answers.monthlySaving + lessSpend },
      assumptions,
    );
    const both = estimateFireAge(
      {
        ...answers,
        monthlySpending: Math.max(1, spend - lessSpend),
        monthlySaving: answers.monthlySaving + lessSpend + extraSave,
      },
      assumptions,
    );

    return {
      now,
      items: [
        { label: `Save $${extraSave.toLocaleString("en-US")} more a month`, age: saveMore.fireAge, status: saveMore.status },
        {
          label: `Spend $${lessSpend.toLocaleString("en-US")} less a month (and save it)`,
          age: spendLess.fireAge,
          status: spendLess.status,
        },
        { label: "Do both", age: both.fireAge, status: both.status },
      ],
    };
  }, [answers, assumptions]);

  return (
    <div>
      <p className="mb-3 text-sm text-slate">Small changes, real years.</p>
      <ul className="space-y-2">
        {rows.items.map((row) => {
          const sooner =
            rows.now !== null && row.age !== null ? Math.max(0, Math.round(rows.now - row.age)) : null;
          return (
            <li
              key={row.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-paper-dim px-4 py-3"
            >
              <span className="text-sm text-ink">{row.label}</span>
              <span className="shrink-0 text-right">
                <span className="font-display text-2xl font-semibold text-moss">
                  {row.status === "already-fi" ? "Now" : formatAgeCapped(row.age, MAX_SHOWN_AGE)}
                </span>
                {sooner !== null && sooner > 0 && (
                  <span className="block text-xs text-slate">
                    {sooner} {sooner === 1 ? "year" : "years"} sooner
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Good & bad years                                                    */
/* ------------------------------------------------------------------ */

function MarketsPanel({ inputs, results }: ResultTabsProps) {
  // Monte Carlo is the heaviest thing on the page, so it waits for typing to
  // settle and uses a fixed seed: the same numbers give the same sentence.
  const settled = useDebouncedValue(inputs, 400);
  const [sim, setSim] = useState<ReturnType<typeof calculateMonteCarloSummary> | null>(null);
  useEffect(() => {
    setSim(calculateMonteCarloSummary(settled, 500, createSeededRandom(42)));
  }, [settled]);

  const baseAge = results.returnPaths.base.estimatedFireAge;
  const crossing = results.timelineStatus === "on-track" && baseAge !== null && baseAge <= MAX_SHOWN_AGE ? baseAge : null;
  const endAge = Math.min(MAX_SHOWN_AGE, crossing !== null ? Math.ceil(crossing) + 6 : MAX_SHOWN_AGE);

  const data = useMemo(
    () =>
      results.combinedProjection
        .filter((p, i) => p.age <= endAge && i % 6 === 0)
        .map((p) => ({ age: p.age, band: [p.conservative, p.optimistic] as [number, number], base: p.base, goal: p.fireTarget })),
    [results.combinedProjection, endAge],
  );

  const goalAtCrossing = useMemo(() => {
    if (crossing === null) return null;
    const point = results.combinedProjection.find((p) => p.age >= crossing);
    return point ? point.fireTarget : null;
  }, [results.combinedProjection, crossing]);

  const lucky = sim?.p10FireAge ?? null;
  const unlucky = sim?.p90FireAge ?? null;

  return (
    <div>
      <p className="text-sm text-ink">
        Markets go up and down. Expected:{" "}
        <strong className="font-semibold">{formatAgeCapped(crossing, MAX_SHOWN_AGE)}</strong>. Good years:{" "}
        <strong className="font-semibold text-moss">{formatAgeCapped(lucky, MAX_SHOWN_AGE)}</strong>. Bad years:{" "}
        <strong className="font-semibold text-ember">{formatAgeCapped(unlucky, MAX_SHOWN_AGE)}</strong>.
      </p>

      <div
        className="mt-4 h-48 w-full"
        role="img"
        aria-label={`Your savings grow toward your goal. Expected to cross it around age ${formatAgeCapped(crossing, MAX_SHOWN_AGE)}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 16, right: 16, bottom: 0, left: 8 }}>
            <XAxis
              dataKey="age"
              type="number"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(v) => Math.round(v).toString()}
              tick={{ fontSize: 11, fill: "#5c6b7a" }}
              tickLine={false}
              axisLine={{ stroke: "#f0ebe0" }}
            />
            <YAxis hide domain={[0, "auto"]} />
            <Area dataKey="band" stroke="none" fill="#aac3b6" fillOpacity={0.45} isAnimationActive={false} />
            <Line dataKey="goal" stroke="#5c6b7a" strokeDasharray="5 5" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            <Line dataKey="base" stroke="#0f1b2d" strokeWidth={3} dot={false} isAnimationActive={false} />
            {crossing !== null && goalAtCrossing !== null && (
              <>
                <ReferenceLine x={crossing} stroke="#e8784a" strokeDasharray="2 4" />
                <ReferenceDot
                  x={crossing}
                  y={goalAtCrossing}
                  r={6}
                  fill="#e8784a"
                  stroke="#fff"
                  strokeWidth={2}
                  label={{ value: `Free at ${Math.round(crossing)}`, position: "left", offset: 10, fontSize: 12, fontWeight: 600, fill: "#0f1b2d" }}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-ink" /> Your savings
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-moss-dim" /> Good to bad years
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t border-dashed border-slate" /> What you need
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fine-tune                                                           */
/* ------------------------------------------------------------------ */

function TunePanel({ assumptions, onAssumptionsChange, onShowAllMaths }: ResultTabsProps) {
  const fields: { key: keyof QuickAssumptions; label: string; hint: string; fallback: number; min: number; max: number; step: number }[] = [
    { key: "expectedReturnPct", label: "Yearly growth", hint: "Stock market average after fees", fallback: QUICK_DEFAULTS.expectedReturnPct, min: 0, max: 15, step: 0.5 },
    { key: "inflationPct", label: "Price rises", hint: "How fast life gets pricier", fallback: QUICK_DEFAULTS.inflationPct, min: 0, max: 10, step: 0.5 },
    { key: "safeWithdrawalRatePct", label: "Yearly spend rate", hint: "Share of savings you live on", fallback: QUICK_DEFAULTS.safeWithdrawalRatePct, min: 2, max: 8, step: 0.5 },
  ];

  return (
    <div>
      <p className="mb-4 text-sm text-slate">We guessed these. Change them if you know better.</p>
      <div className="space-y-4">
        {fields.map((f) => {
          const value = assumptions[f.key] ?? f.fallback;
          const id = `tune-${f.key}`;
          return (
            <div key={f.key}>
              <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-ink">
                <span>{f.label}</span>
                <span className="font-mono-num text-ember">{value}%</span>
              </label>
              <input
                id={id}
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={value}
                onChange={(e) => onAssumptionsChange({ ...assumptions, [f.key]: Number(e.target.value) })}
                className="mt-2 w-full accent-ember"
              />
              <p className="text-xs text-slate">{f.hint}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onAssumptionsChange({})}
          className="text-xs text-slate underline decoration-slate/40 underline-offset-2 hover:text-ink"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onShowAllMaths}
          className="text-sm font-medium text-slate underline decoration-slate/40 underline-offset-4 hover:text-ink"
        >
          Open your full plan →
        </button>
      </div>
    </div>
  );
}
