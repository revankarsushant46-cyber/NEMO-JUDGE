"use client";

import { cn } from "./ui";

const TONE_COLOR = {
  accent: "#C2F04A",
  ok: "#9CE05A",
  warn: "#F0BC4D",
  bad: "#F47B6E",
  violet: "#A898E8",
  neutral: "#6A7366",
};

/** Crisp SVG radial progress ring with optional glow. */
export function RadialGauge({
  value,
  max,
  size = 96,
  stroke = 8,
  tone = "accent",
  label,
  sublabel,
  className,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  tone?: keyof typeof TONE_COLOR;
  label?: React.ReactNode;
  sublabel?: string;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const dash = c * pct;
  const color = TONE_COLOR[tone];

  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1E251D" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-all duration-700 ease-out"
          style={pct > 0 ? { filter: `drop-shadow(0 0 6px ${color}55)` } : undefined}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="mono font-semibold leading-none text-ink" style={{ fontSize: size >= 96 ? 20 : size >= 64 ? 14 : 11 }}>
          {label ?? `${Math.round(pct * 100)}%`}
        </span>
        {sublabel && <span className="mt-1 text-[10px] uppercase tracking-[0.08em] text-faint">{sublabel}</span>}
      </div>
    </div>
  );
}

/**
 * 4-axis rubric radar chart comparing judge points (lime) and optional
 * AI suggestions (dashed violet). Uses real values only; unassessed axes plot at 0
 * with hollow dots so missing data is visibly distinguishable.
 */
export function RubricRadar({
  axes,
  size = 240,
}: {
  axes: { label: string; short: string; max: number; judge?: number; suggested?: number }[];
  size?: number;
}) {
  const n = axes.length;
  if (n < 3) return null;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const angleFor = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i: number, ratio: number) => {
    const a = angleFor(i);
    return [cx + Math.cos(a) * radius * ratio, cy + Math.sin(a) * radius * ratio] as const;
  };
  const polygon = (ratios: number[]) => ratios.map((r, i) => pt(i, r).join(",")).join(" ");

  const hasJudge = axes.some((a) => a.judge !== undefined);
  const hasSuggested = axes.some((a) => a.suggested !== undefined);

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {/* Concentric grid rings */}
        {[0.25, 0.5, 0.75, 1].map((lv) => (
          <polygon
            key={lv}
            points={polygon(axes.map(() => lv))}
            fill={lv === 1 ? "rgba(255,255,255,0.015)" : "none"}
            stroke="#263025"
            strokeWidth={lv === 1 ? 1.2 : 1}
          />
        ))}
        {/* Spokes */}
        {axes.map((_, i) => {
          const [x, y] = pt(i, 1);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#263025" strokeWidth={1} />;
        })}
        {/* AI suggestion polygon */}
        {hasSuggested && (
          <polygon
            points={polygon(axes.map((a) => (a.suggested !== undefined ? Math.max(0, Math.min(1, a.suggested / a.max)) : 0)))}
            fill="rgba(168, 152, 232, 0.14)"
            stroke="#A898E8"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}
        {/* Judge score polygon */}
        {hasJudge && (
          <polygon
            points={polygon(axes.map((a) => (a.judge !== undefined ? Math.max(0, Math.min(1, a.judge / a.max)) : 0)))}
            fill="rgba(194, 240, 74, 0.18)"
            stroke="#C2F04A"
            strokeWidth={2}
            style={{ filter: "drop-shadow(0 0 8px rgba(194,240,74,0.35))" }}
          />
        )}
        {/* Vertex dots + labels */}
        {axes.map((a, i) => {
          const [lx, ly] = pt(i, 1.24);
          const judgeRatio = a.judge !== undefined ? Math.max(0, Math.min(1, a.judge / a.max)) : null;
          const [jx, jy] = pt(i, judgeRatio ?? 0);
          return (
            <g key={a.short}>
              {judgeRatio !== null && <circle cx={jx} cy={jy} r={3.5} fill="#C2F04A" stroke="#070907" strokeWidth={1.5} />}
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#9AA396"
                fontSize={10.5}
                className="font-mono"
              >
                {a.short}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" /> Judge score
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 border-t-2 border-dashed border-violet" /> AI suggestion
        </span>
      </div>
    </div>
  );
}
