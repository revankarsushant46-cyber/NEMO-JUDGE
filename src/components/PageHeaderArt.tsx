"use client";

export type HeaderArtVariant =
  | "overview"
  | "submissions"
  | "evaluation"
  | "leaderboard"
  | "reproducibility"
  | "requirements"
  | "settings";

/**
 * Static, glowing line-art SVG anchored on the right edge of PageHeader (half offscreen),
 * smoothly fading from right to left so it adds depth without competing with the title.
 */
export function PageHeaderArt({ variant }: { variant: HeaderArtVariant }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-[56%] select-none overflow-hidden sm:block"
      style={{
        WebkitMaskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.65) 35%, rgba(0,0,0,0.12) 72%, rgba(0,0,0,0) 100%)",
        maskImage: "linear-gradient(to left, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.65) 35%, rgba(0,0,0,0.12) 72%, rgba(0,0,0,0) 100%)",
      }}
    >
      <div className="absolute -right-24 top-1/2 -translate-y-1/2 lg:-right-20">
        {variant === "overview" && <OverviewArt />}
        {variant === "submissions" && <SubmissionsArt />}
        {variant === "evaluation" && <EvaluationArt />}
        {variant === "leaderboard" && <LeaderboardArt />}
        {variant === "reproducibility" && <ReproducibilityArt />}
        {variant === "requirements" && <RequirementsArt />}
        {variant === "settings" && <SettingsArt />}
      </div>
    </div>
  );
}

/* Command Center: concentric telemetry radar, segmented dial & node markers */
function OverviewArt() {
  return (
    <svg width="420" height="320" viewBox="0 0 420 320" fill="none" className="drop-shadow-[0_0_18px_rgba(194,240,74,0.35)]">
      <g stroke="#C2F04A" strokeLinecap="round">
        <circle cx="260" cy="160" r="142" strokeOpacity="0.16" strokeDasharray="4 8" />
        <circle cx="260" cy="160" r="112" strokeOpacity="0.28" strokeWidth="1.2" />
        <circle cx="260" cy="160" r="82" strokeOpacity="0.22" strokeDasharray="2 6" />
        <circle cx="260" cy="160" r="52" strokeOpacity="0.42" strokeWidth="1.4" />
        {/* Verification progress arc */}
        <path d="M 260 48 A 112 112 0 0 1 364 202" strokeOpacity="0.72" strokeWidth="2.4" />
        <path d="M 260 78 A 82 82 0 0 0 184 190" stroke="#A898E8" strokeOpacity="0.55" strokeWidth="1.8" />
        {/* Radial telemetry spokes */}
        <line x1="80" y1="160" x2="410" y2="160" strokeOpacity="0.12" />
        <line x1="260" y1="12" x2="260" y2="308" strokeOpacity="0.12" />
        <line x1="158" y1="58" x2="362" y2="262" strokeOpacity="0.1" />
        <line x1="362" y1="58" x2="158" y2="262" strokeOpacity="0.1" />
        {/* Dial tick marks */}
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i / 24) * Math.PI * 2;
          const r1 = i % 3 === 0 ? 118 : 122;
          const r2 = 130;
          return (
            <line
              key={i}
              x1={260 + Math.cos(a) * r1}
              y1={160 + Math.sin(a) * r1}
              x2={260 + Math.cos(a) * r2}
              y2={160 + Math.sin(a) * r2}
              strokeOpacity={i % 3 === 0 ? 0.55 : 0.25}
              strokeWidth={i % 3 === 0 ? 1.6 : 1}
            />
          );
        })}
        {/* Data nodes */}
        <circle cx="176" cy="112" r="4.5" fill="#070907" strokeOpacity="0.85" strokeWidth="1.8" />
        <circle cx="208" cy="222" r="3.5" fill="#C2F04A" fillOpacity="0.7" />
        <circle cx="148" cy="160" r="3.5" fill="#A898E8" stroke="#A898E8" fillOpacity="0.65" />
        <circle cx="260" cy="48" r="4.5" fill="#C2F04A" fillOpacity="0.85" />
        <line x1="176" y1="112" x2="260" y2="160" strokeOpacity="0.3" strokeDasharray="3 4" />
        <line x1="208" y1="222" x2="260" y2="160" strokeOpacity="0.3" strokeDasharray="3 4" />
      </g>
    </svg>
  );
}

/* Submissions: Git commit DAG graph with parallel feature branch & merge rails */
function SubmissionsArt() {
  return (
    <svg width="440" height="300" viewBox="0 0 440 300" fill="none" className="drop-shadow-[0_0_16px_rgba(194,240,74,0.3)]">
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Horizontal subtle rails */}
        <line x1="20" y1="90" x2="430" y2="90" stroke="#C2F04A" strokeOpacity="0.1" strokeDasharray="3 8" />
        <line x1="20" y1="150" x2="430" y2="150" stroke="#C2F04A" strokeOpacity="0.12" strokeDasharray="3 8" />
        <line x1="20" y1="210" x2="430" y2="210" stroke="#A898E8" strokeOpacity="0.1" strokeDasharray="3 8" />
        {/* Main trunk */}
        <path d="M 60 150 L 390 150" stroke="#C2F04A" strokeOpacity="0.52" strokeWidth="2" />
        {/* Upper branch + merge */}
        <path d="M 110 150 C 145 150, 145 90, 180 90 L 290 90 C 325 90, 325 150, 360 150" stroke="#C2F04A" strokeOpacity="0.48" strokeWidth="1.8" />
        {/* Lower violet AI-audit branch */}
        <path d="M 155 150 C 190 150, 190 210, 225 210 L 320 210 C 350 210, 355 150, 385 150" stroke="#A898E8" strokeOpacity="0.55" strokeWidth="1.8" />
        {/* Secondary branch fork */}
        <path d="M 225 90 C 250 90, 255 46, 285 46 L 395 46" stroke="#C2F04A" strokeOpacity="0.28" strokeWidth="1.3" />
        {/* Hollow commit nodes */}
        {[
          { x: 110, y: 150, c: "#C2F04A", r: 7 },
          { x: 180, y: 90, c: "#C2F04A", r: 6 },
          { x: 245, y: 90, c: "#C2F04A", r: 6 },
          { x: 290, y: 90, c: "#C2F04A", r: 6 },
          { x: 225, y: 150, c: "#C2F04A", r: 7 },
          { x: 300, y: 150, c: "#C2F04A", r: 6 },
          { x: 360, y: 150, c: "#C2F04A", r: 8 },
          { x: 225, y: 210, c: "#A898E8", r: 6 },
          { x: 285, y: 210, c: "#A898E8", r: 6 },
          { x: 320, y: 210, c: "#A898E8", r: 6 },
          { x: 285, y: 46, c: "#C2F04A", r: 4.5 },
          { x: 345, y: 46, c: "#C2F04A", r: 4.5 },
        ].map((n, i) => (
          <g key={i}>
            <circle cx={n.x} cy={n.y} r={n.r + 4} stroke={n.c} strokeOpacity="0.16" strokeWidth="1" />
            <circle cx={n.x} cy={n.y} r={n.r} fill="#070907" stroke={n.c} strokeOpacity="0.88" strokeWidth="2" />
          </g>
        ))}
        {/* Faint SHA bar lines */}
        <line x1="168" y1="68" x2="206" y2="68" stroke="#C2F04A" strokeOpacity="0.25" strokeWidth="2" />
        <line x1="210" y1="234" x2="262" y2="234" stroke="#A898E8" strokeOpacity="0.28" strokeWidth="2" />
      </g>
    </svg>
  );
}

/* Evaluation Workbench: 4-axis rubric radar & calibration scale wireframe */
function EvaluationArt() {
  return (
    <svg width="420" height="320" viewBox="0 0 420 320" fill="none" className="drop-shadow-[0_0_18px_rgba(168,152,232,0.35)]">
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Concentric rubric diamonds */}
        {[128, 96, 64, 34].map((r, i) => (
          <polygon
            key={r}
            points={`260,${160 - r} ${260 + r},160 260,${160 + r} ${260 - r},160`}
            stroke={i % 2 === 0 ? "#A898E8" : "#C2F04A"}
            strokeOpacity={0.18 + i * 0.08}
            strokeWidth={i === 0 ? 1.5 : 1.1}
          />
        ))}
        {/* Axis spokes */}
        <line x1="112" y1="160" x2="408" y2="160" stroke="#A898E8" strokeOpacity="0.24" />
        <line x1="260" y1="16" x2="260" y2="304" stroke="#A898E8" strokeOpacity="0.24" />
        {/* Tilted balance/calibration beam */}
        <line x1="136" y1="126" x2="384" y2="194" stroke="#C2F04A" strokeOpacity="0.34" strokeDasharray="5 6" strokeWidth="1.2" />
        {/* Sample geometric overlay polygons */}
        <polygon points="260,64 334,160 260,236 184,160" stroke="#C2F04A" strokeOpacity="0.62" strokeWidth="2" fill="#C2F04A" fillOpacity="0.06" />
        <polygon points="260,88 344,160 260,214 198,160" stroke="#A898E8" strokeOpacity="0.7" strokeWidth="1.6" strokeDasharray="5 4" fill="#A898E8" fillOpacity="0.06" />
        {/* Outer nodes */}
        <circle cx="260" cy="64" r="5" fill="#070907" stroke="#C2F04A" strokeWidth="2" />
        <circle cx="334" cy="160" r="5" fill="#070907" stroke="#C2F04A" strokeWidth="2" />
        <circle cx="260" cy="236" r="5" fill="#070907" stroke="#C2F04A" strokeWidth="2" />
        <circle cx="184" cy="160" r="5" fill="#070907" stroke="#C2F04A" strokeWidth="2" />
      </g>
    </svg>
  );
}

/* Leaderboard: stepped 3-tier podium columns, rising rank trajectory & crest arc */
function LeaderboardArt() {
  return (
    <svg width="440" height="320" viewBox="0 0 440 320" fill="none" className="drop-shadow-[0_0_20px_rgba(194,240,74,0.34)]">
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Baseline & tier grid rails */}
        <line x1="60" y1="262" x2="410" y2="262" stroke="#C2F04A" strokeOpacity="0.24" strokeWidth="1.4" />
        <line x1="90" y1="210" x2="400" y2="210" stroke="#9AA396" strokeOpacity="0.1" strokeDasharray="4 7" />
        <line x1="120" y1="158" x2="400" y2="158" stroke="#9AA396" strokeOpacity="0.1" strokeDasharray="4 7" />
        <line x1="150" y1="106" x2="400" y2="106" stroke="#9AA396" strokeOpacity="0.08" strokeDasharray="4 7" />

        {/* Glowing crest laurel arc behind #1 podium */}
        <path d="M 188 188 A 92 92 0 1 1 356 188" stroke="#C2F04A" strokeOpacity="0.18" strokeDasharray="3 6" strokeWidth="1.2" />
        <path d="M 212 160 A 64 64 0 0 1 332 160" stroke="#A898E8" strokeOpacity="0.28" strokeWidth="1.4" />

        {/* #2 podium column */}
        <rect x="132" y="168" width="66" height="94" rx="6" fill="#A898E8" fillOpacity="0.06" stroke="#A898E8" strokeOpacity="0.58" strokeWidth="1.6" />
        <line x1="148" y1="186" x2="182" y2="186" stroke="#A898E8" strokeOpacity="0.45" strokeWidth="1.6" />
        <text x="165" y="220" textAnchor="middle" fill="#A898E8" fillOpacity="0.65" fontSize="22" fontFamily="monospace" fontWeight="600">2</text>

        {/* #1 podium column (center hero) */}
        <rect x="218" y="114" width="78" height="148" rx="7" fill="#C2F04A" fillOpacity="0.08" stroke="#C2F04A" strokeOpacity="0.88" strokeWidth="2" />
        <line x1="236" y1="134" x2="278" y2="134" stroke="#C2F04A" strokeOpacity="0.6" strokeWidth="2" />
        <text x="257" y="190" textAnchor="middle" fill="#C2F04A" fillOpacity="0.9" fontSize="30" fontFamily="monospace" fontWeight="700">1</text>

        {/* #3 podium column */}
        <rect x="316" y="194" width="66" height="68" rx="6" fill="#C2F04A" fillOpacity="0.03" stroke="#C2F04A" strokeOpacity="0.34" strokeWidth="1.4" />
        <text x="349" y="236" textAnchor="middle" fill="#9AA396" fillOpacity="0.55" fontSize="20" fontFamily="monospace" fontWeight="600">3</text>

        {/* Geometric crown wireframe above #1 */}
        <path
          d="M 237 94 L 241 72 L 257 84 L 273 72 L 277 94 Z"
          fill="#C2F04A"
          fillOpacity="0.14"
          stroke="#C2F04A"
          strokeOpacity="0.88"
          strokeWidth="1.7"
        />
        <circle cx="241" cy="70" r="2.8" fill="#C2F04A" fillOpacity="0.9" />
        <circle cx="257" cy="62" r="3.4" fill="#C2F04A" />
        <circle cx="273" cy="70" r="2.8" fill="#C2F04A" fillOpacity="0.9" />
        <line x1="257" y1="66" x2="257" y2="82" stroke="#C2F04A" strokeOpacity="0.45" strokeDasharray="2 3" />

        {/* Rising momentum trajectory line */}
        <path d="M 88 238 L 165 154 L 257 98 L 349 178" stroke="#C2F04A" strokeOpacity="0.42" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="88" cy="238" r="3.5" fill="#070907" stroke="#A898E8" strokeWidth="1.6" />
        <circle cx="165" cy="154" r="4" fill="#070907" stroke="#A898E8" strokeWidth="1.8" />
        <circle cx="349" cy="178" r="3.5" fill="#070907" stroke="#C2F04A" strokeOpacity="0.6" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

/* Reproducibility Lab: stacked isometric sandbox layers */
function ReproducibilityArt() {
  const layer = (y: number, stroke: string, opacity: number, dash?: string) => (
    <g key={y} stroke={stroke} strokeOpacity={opacity} strokeWidth="1.5" strokeDasharray={dash}>
      <polygon points={`260,${y - 42} 366,${y} 260,${y + 42} 154,${y}`} fill={stroke} fillOpacity="0.03" />
    </g>
  );
  return (
    <svg width="420" height="320" viewBox="0 0 420 320" fill="none" className="drop-shadow-[0_0_16px_rgba(240,188,77,0.28)]">
      <g strokeLinecap="round" strokeLinejoin="round">
        {layer(108, "#C2F04A", 0.55)}
        {layer(158, "#F0BC4D", 0.42, "4 5")}
        {layer(208, "#A898E8", 0.36)}
        <line x1="154" y1="108" x2="154" y2="208" stroke="#C2F04A" strokeOpacity="0.28" strokeDasharray="3 5" />
        <line x1="366" y1="108" x2="366" y2="208" stroke="#C2F04A" strokeOpacity="0.28" strokeDasharray="3 5" />
        <line x1="260" y1="150" x2="260" y2="250" stroke="#F0BC4D" strokeOpacity="0.32" />
        <circle cx="154" cy="108" r="4" fill="#070907" stroke="#C2F04A" strokeWidth="1.8" />
        <circle cx="260" cy="150" r="4" fill="#070907" stroke="#F0BC4D" strokeWidth="1.8" />
        <circle cx="154" cy="208" r="4" fill="#070907" stroke="#A898E8" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

/* Requirements & Rubrics: architectural checklist matrix */
function RequirementsArt() {
  return (
    <svg width="420" height="300" viewBox="0 0 420 300" fill="none" className="drop-shadow-[0_0_16px_rgba(194,240,74,0.28)]">
      <g strokeLinecap="round" strokeLinejoin="round">
        {[64, 118, 172, 226].map((y, i) => (
          <g key={y}>
            <rect x="130" y={y} width="24" height="24" rx="5" stroke={i === 1 ? "#F0BC4D" : i === 3 ? "#A898E8" : "#C2F04A"} strokeOpacity="0.58" strokeWidth="1.6" />
            {i !== 3 && (
              <path
                d={`M 137 ${y + 12} L 141 ${y + 16} L 148 ${y + 8}`}
                stroke={i === 1 ? "#F0BC4D" : "#C2F04A"}
                strokeOpacity="0.82"
                strokeWidth="1.8"
              />
            )}
            <line x1="170" y1={y + 8} x2={310 + (i % 2) * 44} y2={y + 8} stroke="#C2F04A" strokeOpacity={0.32 - i * 0.04} strokeWidth="1.8" />
            <line x1="170" y1={y + 18} x2={260 + (i % 3) * 26} y2={y + 18} stroke="#9AA396" strokeOpacity="0.2" strokeWidth="1.2" />
          </g>
        ))}
        <rect x="110" y="42" width="290" height="226" rx="14" stroke="#C2F04A" strokeOpacity="0.14" strokeDasharray="5 7" />
      </g>
    </svg>
  );
}

/* Settings: interlocking hex API topology & concentric precision rings */
function SettingsArt() {
  const hex = (r: number) =>
    Array.from({ length: 6 })
      .map((_, i) => {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        return `${260 + Math.cos(a) * r},${160 + Math.sin(a) * r}`;
      })
      .join(" ");
  return (
    <svg width="420" height="320" viewBox="0 0 420 320" fill="none" className="drop-shadow-[0_0_16px_rgba(168,152,232,0.3)]">
      <g strokeLinecap="round" strokeLinejoin="round">
        <polygon points={hex(124)} stroke="#A898E8" strokeOpacity="0.24" strokeWidth="1.3" strokeDasharray="4 6" />
        <polygon points={hex(86)} stroke="#C2F04A" strokeOpacity="0.4" strokeWidth="1.5" />
        <polygon points={hex(48)} stroke="#A898E8" strokeOpacity="0.65" strokeWidth="1.8" />
        <circle cx="260" cy="160" r="18" stroke="#C2F04A" strokeOpacity="0.7" strokeWidth="1.6" />
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          return (
            <line
              key={i}
              x1={260 + Math.cos(a) * 48}
              y1={160 + Math.sin(a) * 48}
              x2={260 + Math.cos(a) * 124}
              y2={160 + Math.sin(a) * 124}
              stroke="#A898E8"
              strokeOpacity="0.25"
            />
          );
        })}
      </g>
    </svg>
  );
}
