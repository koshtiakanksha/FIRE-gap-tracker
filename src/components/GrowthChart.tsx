import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
} from "recharts";
import type { CombinedProjectionPoint } from "../types/fire";
import { formatCurrencyCompact, formatCurrency } from "../lib/formatters";
import { RETURN_PATH_STYLES, FIRE_TARGET_STYLE } from "../lib/returnPathStyles";

interface GrowthChartProps {
  combinedProjection: CombinedProjectionPoint[];
  currentAge: number;
  /** Base-case FIRE age when on-track, used to place the crossing dot and trim the x-axis. */
  fireAge?: number | null;
  /** The target age, drawn as a vertical "Your goal" line. */
  targetAge: number;
}

/** A charting row: the base line, the conservative→optimistic band, and the target. */
interface ChartRow {
  age: number;
  base: number;
  /** [conservative, optimistic] tuple — Recharts draws this as a filled range band. */
  band: [number, number];
  fireTarget: number;
}

interface TooltipRow {
  payload?: ChartRow;
}

/** One-line tooltip: age plus the base-case value, the only line we draw boldly. */
function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipRow[]; label?: number }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-lg border border-paper-dim bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-ink">Age {label !== undefined ? Math.round(label) : ""}</p>
      <p className="mt-0.5 font-mono-num text-ink">{formatCurrency(row.base)}</p>
    </div>
  );
}

const CAP_AGE = 90;

export default function GrowthChart({ combinedProjection, currentAge, fireAge, targetAge }: GrowthChartProps) {
  // End the x-axis about 5 years after the crossing, or at 90, whichever
  // comes first — so the moment you hit your number sits near the right edge
  // instead of being dwarfed by decades of empty runway.
  const hasCrossing = typeof fireAge === "number" && isFinite(fireAge);
  const dataMaxAge = combinedProjection.length > 0 ? combinedProjection[combinedProjection.length - 1].age : CAP_AGE;
  // End ~5 years past the crossing, capped at 90. When the plan never crosses,
  // don't stretch the axis to 90 over empty space — stop at the data's own end.
  const xMax = hasCrossing ? Math.min(fireAge + 5, CAP_AGE) : Math.min(dataMaxAge, CAP_AGE);

  const rows: ChartRow[] = combinedProjection
    .filter((p) => p.age <= xMax + 0.001)
    .map((p) => ({
      age: p.age,
      base: p.base,
      band: [p.conservative, p.optimistic],
      fireTarget: p.fireTarget,
    }));

  const sampled = downsample(rows, 90);

  // The point where the base line crosses its FIRE target — marked with a dot.
  const crossing = hasCrossing ? sampled.find((p) => p.age >= fireAge) ?? null : null;

  return (
    <div className="rounded-xl border border-paper-dim bg-white p-5 shadow-sm">
      <div className="h-72 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={sampled} margin={{ top: 24, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 6" stroke="#f0ebe0" vertical={false} />
            <XAxis
              dataKey="age"
              type="number"
              domain={[Math.floor(currentAge), Math.ceil(xMax)]}
              tickFormatter={(age: number) => Math.round(age).toString()}
              tick={{ fontSize: 12, fill: "#5c6b7a" }}
              axisLine={{ stroke: "#f0ebe0" }}
              tickLine={false}
              minTickGap={28}
              label={{ value: "Age", position: "insideBottom", offset: -2, fontSize: 12, fill: "#5c6b7a" }}
            />
            <YAxis
              tickFormatter={(v: number) => formatCurrencyCompact(v)}
              tick={{ fontSize: 12, fill: "#5c6b7a" }}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <Tooltip content={<ChartTooltip />} />

            {/* Conservative→optimistic range, as a light shaded band rather than two extra lines. */}
            <Area
              type="monotone"
              dataKey="band"
              stroke="none"
              fill={RETURN_PATH_STYLES.base.color}
              fillOpacity={0.12}
              isAnimationActive={false}
            />

            {/* The inflating FIRE target. */}
            <Line
              type="monotone"
              dataKey="fireTarget"
              stroke={FIRE_TARGET_STYLE.color}
              strokeWidth={2}
              strokeDasharray={FIRE_TARGET_STYLE.dashArray}
              dot={false}
              isAnimationActive={false}
            />

            {/* The only bold line: the base-case projection. */}
            <Line
              type="monotone"
              dataKey="base"
              stroke={RETURN_PATH_STYLES.base.color}
              strokeWidth={3}
              dot={false}
              isAnimationActive
              animationDuration={400}
            />

            {/* Vertical "Your goal" line at the target age. */}
            <ReferenceLine
              x={Math.round(targetAge)}
              stroke="#5c6b7a"
              strokeDasharray="4 4"
              label={{
                value: `Your goal: ${Math.round(targetAge)}`,
                position: "insideTopRight",
                fontSize: 11,
                fill: "#5c6b7a",
              }}
            />

            {/* Dot where the base line crosses its target, labeled with the age. */}
            {crossing && (
              <ReferenceDot
                x={crossing.age}
                y={crossing.base}
                r={6}
                fill={RETURN_PATH_STYLES.base.color}
                stroke="#ffffff"
                strokeWidth={2}
                label={{
                  value: String(Math.round(crossing.age)),
                  position: "top",
                  fontSize: 13,
                  fontWeight: 700,
                  fill: "#0f1b2d",
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-sm text-slate">
        The bold line is your expected path; the shaded band spans good and bad markets. These are average paths, not
        guarantees.
      </p>
    </div>
  );
}

function downsample(points: ChartRow[], maxPoints: number): ChartRow[] {
  if (points.length <= maxPoints) return points;
  const step = Math.ceil(points.length / maxPoints);
  const result: ChartRow[] = [];
  for (let i = 0; i < points.length; i += step) {
    result.push(points[i]);
  }
  const last = points[points.length - 1];
  if (result[result.length - 1] !== last) {
    result.push(last);
  }
  return result;
}
