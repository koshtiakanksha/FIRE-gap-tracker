import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, ReferenceDot, ReferenceLine } from "recharts";
import type { FireInputs, FireResults, MonteCarloChartPoint } from "../types/fire";
import type { Household } from "../lib/household";
import { calculateFireResults } from "../lib/fireCalculations";
import { validateFireInputs } from "../lib/validation";
import { formatMoneyShort } from "../lib/formatters";
import {
  PLAN_MAX_AGE,
  baseFireAge,
  buildLevers,
  buildNextStep,
  checkpoints,
  marketRange,
  nextMilestone,
  type LeverId,
} from "../lib/planSummary";
import { useDebouncedValue } from "../lib/useDebouncedValue";
import Logo from "./Logo";
import EditPanel, { type EditField } from "./EditPanel";
import ShareButton from "./ShareButton";
import FeedbackBox from "./FeedbackBox";
import { calculateMonteCarloSummary } from "../lib/monteCarlo";
import { createSeededRandom } from "../lib/randomGenerator";

interface PlanPageProps {
  inputs: FireInputs;
  onInputsChange: (next: FireInputs) => void;
  household: Household;
  onHouseholdChange: (next: Household) => void;
  onBack: () => void;
}

const ageText = (age: number | null) => (age === null || age > PLAN_MAX_AGE ? "90+" : String(Math.round(age)));

/**
 * "Your plan": the whole picture as a short story in four steps.
 * One big number and at most two sentences per step; everything else sits
 * behind "Show details". Inputs live in the Edit numbers panel.
 */
export default function PlanPage({ inputs, onInputsChange, household, onHouseholdChange, onBack }: PlanPageProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [focusField, setFocusField] = useState<EditField | null>(null);
  const [preview, setPreview] = useState<LeverId | null>(null);
  const us = household === "us";

  // Keep showing the last good plan while someone is mid-typing a bad value.
  const valid = validateFireInputs(inputs).length === 0;
  const [lastValid, setLastValid] = useState(inputs);
  useEffect(() => {
    if (valid) setLastValid(inputs);
  }, [inputs, valid]);
  const plan = valid ? inputs : lastValid;

  const results = useMemo(() => calculateFireResults(plan), [plan]);
  const levers = useMemo(() => buildLevers(plan), [plan]);
  const activeLever = levers.find((l) => l.id === preview) ?? null;
  const shownInputs = activeLever ? activeLever.inputs : plan;
  const shownResults = useMemo(
    () => (activeLever ? calculateFireResults(activeLever.inputs) : results),
    [activeLever, results],
  );

  const age = baseFireAge(results, plan);
  const shownAge = baseFireAge(shownResults, shownInputs);
  const milestone = nextMilestone(plan, results);
  const nextStep = buildNextStep(plan, results);

  const openPanel = useCallback((field: EditField | null) => {
    setFocusField(field);
    setPanelOpen(true);
  }, []);
  const closePanel = useCallback(() => setPanelOpen(false), []);

  const free = results.timelineStatus === "already-fi";
  const goalGap = age !== null && !free ? Math.round(age - plan.targetFireAge) : null;

  return (
    <div className="min-h-screen pb-16">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-paper-dim bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-3">
          <button type="button" onClick={onBack} className="text-sm font-medium text-slate hover:text-ink">
            ← Back
          </button>
          <Logo />
          <button
            type="button"
            onClick={() => openPanel(null)}
            className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-paper hover:bg-ink-light"
          >
            Edit numbers
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5">
        <div className="pt-8 pb-5 text-center">
          <h1 className="font-display text-4xl font-semibold text-ink">{us ? "Your plan together" : "Your plan"}</h1>
          <p className="mt-1 text-sm text-slate">The whole picture in four steps.</p>
        </div>

        {/* Three tiles. Tap one to edit that number. */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Tile label="You need" value={formatMoneyShort(results.fireNumberToday)} onClick={() => openPanel("monthlySpend")} />
          <Tile label={us ? "You both have" : "You have"} value={formatMoneyShort(plan.currentAssets)} onClick={() => openPanel("currentAssets")} />
          <Tile label="Free at" value={free ? "Now" : ageText(age)} highlight onClick={() => openPanel("monthlyInvestment")} />
        </div>
        <p className="mt-2 text-center text-xs text-slate">Tap a number to change it.</p>

        {!valid && (
          <p className="mt-4 rounded-xl bg-ember/10 px-4 py-3 text-sm text-ink">
            One of your numbers needs a fix. Showing your last plan until then.
          </p>
        )}

        <div className="mt-6 space-y-4">
          {/* Step 1 */}
          <Step n={1} title="How much do you need?">
            <p className="font-display text-5xl font-semibold text-ink">{formatMoneyShort(results.fireNumberToday)}</p>
            <p className="mt-2 text-sm text-ink">
              {formatMoneyShort(plan.annualExpenses / 12)} a month × 12 ÷ {plan.safeWithdrawalRatePct}%. That's enough to live
              on its growth, without running out.
            </p>
            <Details label="Show details">
              <p>
                <strong className="font-semibold text-ink">The {plan.safeWithdrawalRatePct}% rule.</strong> A common rule of
                thumb: if you take out about {plan.safeWithdrawalRatePct}% of your savings each year, they've historically
                lasted for decades.
              </p>
              <p className="mt-2">
                <strong className="font-semibold text-ink">Today's money.</strong> We show {formatMoneyShort(results.fireNumberToday)} so
                it's easy to picture. Because prices rise about {plan.inflationPct}% a year, the same life will cost more later,
                and the plan accounts for that.
              </p>
            </Details>
          </Step>

          {/* Step 2 */}
          <Step n={2} title={us ? "When do you both get there?" : "When do you get there?"}>
            <PlanChart inputs={shownInputs} results={shownResults} />
            <p className="mt-2 text-sm text-ink">
              {free ? (
                "You're already there. Your savings could cover your spending today."
              ) : shownAge === null || shownAge > PLAN_MAX_AGE ? (
                "At this pace your savings don't catch up before 90."
              ) : (
                <>
                  Your savings meet your goal at <strong className="font-semibold">{Math.round(shownAge)}</strong>
                  {activeLever ? " with this change." : "."}
                  {!activeLever && goalGap !== null && goalGap > 0 && ` That's ${goalGap} years after your goal of ${plan.targetFireAge}.`}
                  {!activeLever && goalGap !== null && goalGap < 0 && ` That's ${-goalGap} years before your goal of ${plan.targetFireAge}.`}
                </>
              )}
            </p>
            {milestone && !activeLever && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-moss/10 px-3 py-1.5 text-sm font-medium text-moss">
                🎯 First {formatMoneyShort(milestone.amount)} at {milestone.age}
              </p>
            )}
            <Details label="Show details">
              <CheckpointTable inputs={plan} results={results} />
            </Details>
          </Step>

          {/* Step 3 */}
          <Step n={3} title="What makes it sooner?">
            <div className="flex flex-wrap gap-2">
              {levers.map((lever) => {
                const on = preview === lever.id;
                return (
                  <button
                    key={lever.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPreview(on ? null : lever.id)}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                      on ? "border-ink bg-ink text-paper" : "border-paper-dim bg-white text-ink hover:border-slate/40"
                    }`}
                  >
                    {lever.label} → <span className={on ? "text-ember-dim" : "text-moss"}>{ageText(lever.age)}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-sm text-slate">
              {activeLever ? (
                <>
                  The chart above is showing this change.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      onInputsChange(activeLever.inputs);
                      setPreview(null);
                    }}
                    className="font-semibold text-ink underline underline-offset-2"
                  >
                    Keep it
                  </button>
                </>
              ) : (
                "Tap one to see it on the chart. Amounts are per month."
              )}
            </p>
          </Step>

          {/* Step 4 */}
          <Step n={4} title="What if markets have bad years?">
            <MarketStep inputs={plan} expected={free ? plan.currentAge : age} />
          </Step>

          {/* Next step */}
          <section className="rounded-2xl bg-ink p-6 text-paper">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ember">Your next step</p>
            <p className="mt-2 font-display text-2xl font-semibold leading-snug">
              {nextStep.kind === "already-free" && "You're already free. Keep your spending steady and enjoy the choice."}
              {nextStep.kind === "ahead" &&
                `You're on track for ${ageText(age)}${us ? ", together" : ""}. Keep going, and check back in a few months.`}
              {nextStep.kind === "save-more" &&
                `To stop at ${plan.targetFireAge} instead of ${ageText(age)}, save $${(nextStep.extraMonthly ?? 0).toLocaleString("en-US")} more a month.`}
              {nextStep.kind === "out-of-reach" &&
                `Stopping at ${plan.targetFireAge} is a stretch. Try spending a bit less, or pick a later goal.`}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openPanel("targetFireAge")}
                className="rounded-full bg-paper/10 px-4 py-2 text-sm font-medium text-paper hover:bg-paper/20"
              >
                Change my goal age
              </button>
              {!free && age !== null && age <= PLAN_MAX_AGE && <ShareButton fireAge={Math.round(age)} together={us} />}
            </div>
          </section>

          <FeedbackBox page="plan" />

          <Details label="How we calculate this" className="px-1">
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Your savings grow {plan.expectedReturnPct}% a year on average, and prices rise {plan.inflationPct}% a year.
              </li>
              <li>You're free when your savings reach a year's spending ÷ {plan.safeWithdrawalRatePct}%.</li>
              <li>Good and bad years come from 500 simulated markets with random ups and downs.</li>
              <li>It doesn't include taxes, account types (401k, Roth) or Social Security. Kids, a house or a career break aren't included yet. Tell me above if you want them.</li>
              <li>Your numbers are saved on this device only. Come back anytime.</li>
            </ul>
            <p className="mt-2">Educational planning only, not financial advice.</p>
          </Details>
        </div>
      </main>

      <EditPanel
        open={panelOpen}
        onClose={closePanel}
        inputs={inputs}
        onChange={onInputsChange}
        household={household}
        onHouseholdChange={onHouseholdChange}
        focusField={focusField}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Tile({ label, value, onClick, highlight = false }: { label: string; value: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-paper-dim bg-white px-2 py-3 text-center shadow-sm transition-colors hover:border-slate/40"
    >
      <span className="block text-xs text-slate">{label}</span>
      <span className={`block font-display text-2xl font-semibold sm:text-3xl ${highlight ? "text-ember" : "text-ink"}`}>{value}</span>
    </button>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-paper-dim bg-white p-5 shadow-sm sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate">Step {n}</p>
      <h2 className="mb-3 font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Details({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <details className={`group mt-3 text-sm text-slate ${className}`}>
      <summary className="cursor-pointer list-none font-medium text-slate hover:text-ink">
        {label} <span className="inline-block transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/** Savings line vs the (rising) amount needed, with a dot where they meet. */
function PlanChart({ inputs, results }: { inputs: FireInputs; results: FireResults }) {
  const crossing = results.timelineStatus === "on-track" ? results.estimatedFireAge : null;
  const shownCrossing = crossing !== null && crossing <= PLAN_MAX_AGE ? crossing : null;
  const endAge = Math.min(PLAN_MAX_AGE, Math.max(inputs.targetFireAge + 8, shownCrossing !== null ? Math.ceil(shownCrossing) + 5 : PLAN_MAX_AGE));

  const data = useMemo(
    () =>
      results.combinedProjection
        .filter((p, i) => p.age <= endAge && i % 6 === 0)
        .map((p) => ({ age: p.age, base: p.base, goal: p.fireTarget })),
    [results.combinedProjection, endAge],
  );
  const dotY = shownCrossing !== null ? results.combinedProjection.find((p) => p.age >= shownCrossing)?.fireTarget : undefined;

  return (
    <>
    <div
      className="h-48 w-full sm:h-56"
      role="img"
      aria-label={`Savings rising to meet what you need${shownCrossing !== null ? ` at age ${Math.round(shownCrossing)}` : ""}. Goal age ${inputs.targetFireAge}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 20, right: 16, bottom: 0, left: 8 }}>
          <XAxis dataKey="age" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v) => String(Math.round(v))} tick={{ fontSize: 11, fill: "#5c6b7a" }} tickLine={false} axisLine={{ stroke: "#f0ebe0" }} />
          <YAxis hide domain={[0, "auto"]} />
          <Area dataKey="base" stroke="none" fill="#e8784a" fillOpacity={0.08} isAnimationActive={false} activeDot={false} />
          <Line dataKey="goal" stroke="#5c6b7a" strokeDasharray="5 5" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} />
          <Line dataKey="base" stroke="#0f1b2d" strokeWidth={3} dot={false} activeDot={false} isAnimationActive={false} />
          <ReferenceLine x={inputs.targetFireAge} stroke="#c9a24b" strokeDasharray="2 4" label={{ value: `Goal ${inputs.targetFireAge}`, position: "insideTopLeft", fontSize: 11, fill: "#5c6b7a" }} />
          {shownCrossing !== null && dotY !== undefined && (
            <ReferenceDot x={shownCrossing} y={dotY} r={7} fill="#e8784a" stroke="#fff" strokeWidth={2} label={{ value: `Free at ${Math.round(shownCrossing)}`, position: "left", offset: 12, fontSize: 12, fontWeight: 600, fill: "#0f1b2d" }} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <div className="mt-1 flex gap-4 text-xs text-slate">
      <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 bg-ink" /> Your savings</span>
      <span className="flex items-center gap-1.5"><span className="inline-block w-4 border-t border-dashed border-slate" /> What you need</span>
    </div>
    </>
  );
}

function CheckpointTable({ inputs, results }: { inputs: FireInputs; results: FireResults }) {
  const rows = checkpoints(inputs, results);
  if (rows.length === 0) return <p>Not enough years to show a table yet.</p>;
  return (
    <div>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-xs text-slate">
            <th className="py-1 font-medium">Age</th>
            <th className="py-1 font-medium">You'll have</th>
            <th className="py-1 font-medium">You'll need</th>
          </tr>
        </thead>
        <tbody className="font-mono-num text-ink">
          {rows.map((r) => (
            <tr key={r.age} className="border-t border-paper-dim">
              <td className="py-1.5">{r.age}</td>
              <td className={`py-1.5 ${r.have >= r.need ? "text-moss" : ""}`}>{formatMoneyShort(r.have)}</td>
              <td className="py-1.5">{formatMoneyShort(r.need)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs">In future dollars, so both columns include price rises.</p>
    </div>
  );
}

function MarketStep({ inputs, expected }: { inputs: FireInputs; expected: number | null }) {
  const settled = useDebouncedValue(inputs, 400);
  const range = useMemo(() => marketRange(settled), [settled]);
  const [showSim, setShowSim] = useState(false);
  const summary = useMemo(
    () => (showSim ? calculateMonteCarloSummary(settled, 500, createSeededRandom(42)) : null),
    [showSim, settled],
  );

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-moss/10 py-3">
          <p className="text-xs text-moss">Good years</p>
          <p className="font-display text-3xl font-semibold text-moss">{ageText(range.good)}</p>
        </div>
        <div className="rounded-xl bg-paper-dim/60 py-3">
          <p className="text-xs text-slate">Expected</p>
          <p className="font-display text-3xl font-semibold text-ink">{ageText(expected)}</p>
        </div>
        <div className="rounded-xl bg-ember/10 py-3">
          <p className="text-xs text-ember">Bad years</p>
          <p className="font-display text-3xl font-semibold text-ember">{ageText(range.bad)}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-ink">
        In <strong className="font-semibold">{range.outOf100ByMaxAge} of 100</strong> simulated futures, you get there before 90.
      </p>
      <details className="group mt-3 text-sm text-slate" onToggle={(e) => setShowSim((e.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer list-none font-medium hover:text-ink">
          Show the simulation <span className="inline-block transition-transform group-open:rotate-180">▾</span>
        </summary>
        {summary && <SimChart paths={summary.chartPaths} />}
      </details>
    </div>
  );
}

/** 500 simulated markets, drawn simply: a shaded good-to-bad band and the middle line. */
function SimChart({ paths }: { paths: MonteCarloChartPoint[] }) {
  const data = paths
    .filter((p, i) => p.age <= PLAN_MAX_AGE && i % 6 === 0)
    .map((p) => ({ age: p.age, band: [p.p10, p.p90] as [number, number], mid: p.p50, goal: p.fireTarget }));
  // Keep the scale readable: cap it a little above what you need at 90.
  const top = Math.max(...data.map((d) => d.goal)) * 1.6;
  return (
    <div className="mt-3">
      <div className="h-44 w-full" role="img" aria-label="Range of simulated savings, from bad years to good years, against what you need">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
            <XAxis dataKey="age" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(v) => String(Math.round(v))} tick={{ fontSize: 11, fill: "#5c6b7a" }} tickLine={false} axisLine={{ stroke: "#f0ebe0" }} />
            <YAxis hide domain={[0, top]} allowDataOverflow />
            <Area dataKey="band" stroke="none" fill="#aac3b6" fillOpacity={0.5} isAnimationActive={false} activeDot={false} />
            <Line dataKey="goal" stroke="#5c6b7a" strokeDasharray="5 5" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} />
            <Line dataKey="mid" stroke="#0f1b2d" strokeWidth={2.5} dot={false} activeDot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate">
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-4 rounded-sm bg-moss-dim" /> Bad to good years</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 bg-ink" /> Middle</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-4 border-t border-dashed border-slate" /> What you need</span>
      </div>
    </div>
  );
}
