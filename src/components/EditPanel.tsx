import { useEffect, useRef, useState } from "react";
import type { FireInputs } from "../types/fire";
import type { Household } from "../lib/household";
import { downloadScenarioAsJson, parseScenarioJson } from "../lib/scenarioStorage";
import { QUICK_DEFAULTS } from "../lib/quickEstimate";
import { DEFAULT_VOLATILITY_PCT } from "../lib/scenarioStorage";

export type EditField = "currentAge" | "currentAssets" | "monthlyInvestment" | "monthlySpend" | "targetFireAge";

interface EditPanelProps {
  open: boolean;
  onClose: () => void;
  inputs: FireInputs;
  onChange: (next: FireInputs) => void;
  household: Household;
  onHouseholdChange: (next: Household) => void;
  /** Which box to focus when the panel opens (from a tapped tile). */
  focusField: EditField | null;
}

/**
 * "Edit numbers": a panel that slides in from the right on a computer and up
 * from the bottom on a phone. The plan behind it updates live as you type.
 */
export default function EditPanel({ open, onClose, inputs, onChange, household, onHouseholdChange, focusField }: EditPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const us = household === "us";

  useEffect(() => {
    if (!open) return;
    const id = focusField ? `edit-${focusField}` : "edit-currentAge";
    window.setTimeout(() => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      el?.focus();
      el?.select();
    }, 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, focusField, onClose]);

  if (!open) return null;

  const set = (patch: Partial<FireInputs>) => onChange({ ...inputs, ...patch });

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseScenarioJson(typeof reader.result === "string" ? reader.result : "");
      if (result.success) {
        onChange(result.inputs);
        setImportMessage("Plan loaded.");
      } else {
        setImportMessage(result.error);
      }
    };
    reader.readAsText(file);
  }

  function handleReset() {
    onChange({
      ...inputs,
      targetFireAge: Math.max(QUICK_DEFAULTS.targetFireAge, inputs.currentAge + 1),
      expectedReturnPct: QUICK_DEFAULTS.expectedReturnPct,
      inflationPct: QUICK_DEFAULTS.inflationPct,
      safeWithdrawalRatePct: QUICK_DEFAULTS.safeWithdrawalRatePct,
      volatilityPct: DEFAULT_VOLATILITY_PCT,
    });
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="edit-title">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/30" />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 max-h-[88svh] overflow-y-auto rounded-t-3xl bg-paper p-5 shadow-xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[400px] sm:rounded-none sm:rounded-l-3xl sm:p-6"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-paper-dim sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="edit-title" className="font-display text-2xl font-semibold text-ink">
            Your numbers
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-paper hover:bg-ink-light"
          >
            Done
          </button>
        </div>
        <p className="mt-1 text-xs text-slate">Your plan updates as you type.</p>

        <HouseholdToggle value={household} onChange={onHouseholdChange} className="mt-4" />

        <div className="mt-4 space-y-3">
          <NumberField id="edit-currentAge" label={us ? "Your age (the older of you)" : "Your age"} suffix="yrs" value={inputs.currentAge} onCommit={(v) => set({ currentAge: v, targetFireAge: Math.max(inputs.targetFireAge, v + 1) })} min={1} max={99} />
          <NumberField id="edit-currentAssets" label="Saved so far" prefix="$" value={inputs.currentAssets} onCommit={(v) => set({ currentAssets: v })} min={0} />
          <NumberField id="edit-monthlyInvestment" label={us ? "You both save each month" : "You save each month"} prefix="$" value={inputs.monthlyInvestment} onCommit={(v) => set({ monthlyInvestment: v })} min={0} />
          <NumberField id="edit-monthlySpend" label={us ? "You both spend each month" : "You spend each month"} prefix="$" value={Math.round(inputs.annualExpenses / 12)} onCommit={(v) => set({ annualExpenses: v * 12 })} min={1} />
          <NumberField id="edit-targetFireAge" label="When would you like to stop?" suffix="age" value={inputs.targetFireAge} onCommit={(v) => set({ targetFireAge: v })} min={inputs.currentAge + 1} max={100} />
        </div>

        <details className="group mt-5 rounded-2xl border border-paper-dim bg-white p-4">
          <summary className="cursor-pointer list-none text-sm font-semibold text-ink">
            Our guesses <span className="font-normal text-slate">(change if you know better)</span>
            <span className="float-right text-slate transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="mt-4 space-y-4">
            <Slider id="edit-return" label="Yearly growth" hint="Stock market average after fees" value={inputs.expectedReturnPct} min={0} max={15} step={0.5} onChange={(v) => set({ expectedReturnPct: v })} />
            <Slider id="edit-inflation" label="Price rises" hint="How fast life gets pricier" value={inputs.inflationPct} min={0} max={10} step={0.5} onChange={(v) => set({ inflationPct: v })} />
            <Slider id="edit-swr" label="Yearly spend rate" hint="Share of savings you live on once free" value={inputs.safeWithdrawalRatePct} min={2} max={8} step={0.5} onChange={(v) => set({ safeWithdrawalRatePct: v })} />
            <Slider id="edit-vol" label="Market ups and downs" hint="How bumpy the good and bad years are" value={inputs.volatilityPct} min={0} max={40} step={1} onChange={(v) => set({ volatilityPct: v })} />
          </div>
        </details>

        <p className="mt-5 text-xs text-slate">Your numbers are saved on this device. Come back anytime.</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-slate">
          <button type="button" onClick={handleReset} className="underline underline-offset-2 hover:text-ink">
            Reset guesses
          </button>
          <button type="button" onClick={() => downloadScenarioAsJson(inputs)} className="underline underline-offset-2 hover:text-ink">
            Download my plan
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="underline underline-offset-2 hover:text-ink">
            Import a plan
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImport} />
        </div>
        {importMessage && (
          <p className="mt-2 text-xs text-slate" role="status">
            {importMessage}
          </p>
        )}
      </div>
    </div>
  );
}

export function HouseholdToggle({
  value,
  onChange,
  className = "",
}: {
  value: Household;
  onChange: (next: Household) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Who is this plan for?" className={`inline-flex rounded-full bg-paper-dim p-1 text-sm font-medium ${className}`}>
      {(["me", "us"] as const).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onChange(option)}
          className={`rounded-full px-4 py-1.5 transition-colors ${value === option ? "bg-white text-ink shadow-sm" : "text-slate hover:text-ink"}`}
        >
          {option === "me" ? "Just me" : "Us two"}
        </button>
      ))}
    </div>
  );
}

/** A number box that lets you clear it while typing and only commits sane values. */
function NumberField({
  id,
  label,
  value,
  onCommit,
  prefix,
  suffix,
  min,
  max,
}: {
  id: string;
  label: string;
  value: number;
  onCommit: (v: number) => void;
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const n = Number(text);
  const bad = text.trim() === "" || !isFinite(n) || (min !== undefined && n < min) || (max !== undefined && n > max);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-slate">{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={text}
          aria-invalid={bad}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            const ok = e.target.value.trim() !== "" && isFinite(v) && (min === undefined || v >= min) && (max === undefined || v <= max);
            if (ok) onCommit(v);
          }}
          className={`w-full rounded-xl border bg-white py-2.5 font-mono-num text-base text-ink focus-visible:outline-none ${
            bad ? "border-ember" : "border-paper-dim"
          } ${prefix ? "pl-8" : "pl-3.5"} ${suffix ? "pr-14" : "pr-3.5"}`}
        />
        {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono-num text-xs text-slate">{suffix}</span>}
      </div>
      {bad && (
        <p className="mt-1 text-xs text-ember">
          {min !== undefined && max !== undefined ? `Enter a number from ${min} to ${max}.` : min !== undefined ? `Enter ${min} or more.` : "Enter a number."}
        </p>
      )}
    </div>
  );
}

function Slider({
  id,
  label,
  hint,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-ink">
        <span>{label}</span>
        <span className="font-mono-num text-ember">{value}%</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full" />
      <p className="text-xs text-slate">{hint}</p>
    </div>
  );
}
