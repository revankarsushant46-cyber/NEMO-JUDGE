"use client";

import { useEffect, useRef } from "react";

type Vec3 = [number, number, number];
type Edge = [number, number];

function rotX([x, y, z]: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [x, y * c - z * s, y * s + z * c];
}
function rotY([x, y, z]: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
}
function rotZ([x, y, z]: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c, z];
}

function project(v: Vec3, cx: number, cy: number, scale: number, fov = 4.6): [number, number, number] {
  const z = v[2] + fov;
  const p = fov / Math.max(0.6, z);
  return [cx + v[0] * scale * p, cy + v[1] * scale * p, p];
}

/**
 * Left wing geometry — Deterministic Audit & Verification Shield / Commit-Graph Lattice
 * A faceted 3D hexagonal shield/prism with an inner check-star lattice, radial precision
 * compass rings, and orbiting git-commit nodes.
 */
function makeAuditInstrument() {
  const verts: Vec3[] = [];
  const edges: Edge[] = [];

  // 3 stacked hexagonal prism rings forming an architectural verification shield
  const ringZ = [-0.55, 0, 0.55];
  const ringR = [0.68, 0.96, 0.68];
  ringZ.forEach((z, layer) => {
    const r = ringR[layer];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      verts.push([Math.cos(a) * r, Math.sin(a) * r, z]);
    }
  });
  // Ring edges + vertical/diagonal structural truss
  for (let layer = 0; layer < 3; layer++) {
    const base = layer * 6;
    for (let i = 0; i < 6; i++) {
      edges.push([base + i, base + ((i + 1) % 6)]);
      if (layer < 2) {
        const next = base + 6;
        edges.push([base + i, next + i]);
        edges.push([base + i, next + ((i + 1) % 6)]);
      }
    }
  }
  // Center apex points (top/bottom front/back) for diamond verification core
  const topIdx = verts.length;
  verts.push([0, 0, 1.05]);
  const botIdx = verts.length;
  verts.push([0, 0, -1.05]);
  for (let i = 0; i < 6; i++) {
    edges.push([topIdx, 12 + i]);
    edges.push([botIdx, i]);
  }

  // Concentric precision audit dial ring with tick marks
  const dialSegs = 72;
  const dialRing: Vec3[] = Array.from({ length: dialSegs }, (_, i) => {
    const a = (i / dialSegs) * Math.PI * 2;
    return [Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0];
  });
  const outerRing: Vec3[] = Array.from({ length: dialSegs }, (_, i) => {
    const a = (i / dialSegs) * Math.PI * 2;
    return [Math.cos(a) * 1.48, Math.sin(a) * 1.48, 0];
  });

  // Orbiting git-commit chain (a 3D curved DAG of verified commits)
  const commitNodes: Vec3[] = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [Math.cos(a) * 1.48, Math.sin(a) * 1.48, Math.sin(a * 2) * 0.22];
  });

  return { verts, edges, dialRing, outerRing, commitNodes };
}

/**
 * Right wing geometry — Nemotron Evidence & Evaluation Neural Graph
 * A 3D multi-ring geodesic neural sphere with weighted rubric spokes and glowing
 * signal pulses traveling between connected evidence nodes.
 */
function makeNeuralEvidenceGraph() {
  const verts: Vec3[] = [];
  const edges: Edge[] = [];

  // Fibonacci-sphere distributed nodes representing evidence records & model neurons
  const count = 28;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    verts.push([Math.cos(theta) * radius * 1.08, y * 1.08, Math.sin(theta) * radius * 1.08]);
  }
  // Connect nearby nodes into a crisp geodesic neural mesh
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
      if (d < 0.92) edges.push([i, j]);
    }
  }

  // Inner 4-axis rubric diamond core (matching RUB-01..RUB-04)
  const coreVerts: Vec3[] = [
    [0, -0.58, 0], [0.58, 0, 0], [0, 0.58, 0], [-0.58, 0, 0],
    [0, 0, 0.58], [0, 0, -0.58],
  ];
  const coreEdges: Edge[] = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 0], [4, 1], [4, 2], [4, 3],
    [5, 0], [5, 1], [5, 2], [5, 3],
    [0, 2], [1, 3],
  ];

  // Sweeping orbital evidence rings
  const makeRing = (rad: number, tiltX: number, tiltZ: number, segs = 72): Vec3[] =>
    Array.from({ length: segs }, (_, i) => {
      const a = (i / segs) * Math.PI * 2;
      return rotZ(rotX([Math.cos(a) * rad, Math.sin(a) * rad, 0], tiltX), tiltZ);
    });

  return {
    verts,
    edges,
    coreVerts,
    coreEdges,
    ringA: makeRing(1.34, 1.15, 0.25),
    ringB: makeRing(1.48, -0.92, -0.42),
  };
}

/**
 * Large, domain-relevant 3D glowing wireframes anchored on the left and right
 * edges of the hero (half offscreen) and smoothly masked into the center copy.
 * Toggle SHOW_HERO_WIREFRAMES in src/app/page.tsx to revert cleanly in one line.
 */
export function HeroWireframes() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const audit = makeAuditInstrument();
    const neural = makeNeuralEvidenceGraph();
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    let raf = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawWire = (
      verts: Vec3[],
      edges: Edge[],
      transform: (v: Vec3) => Vec3,
      cx: number,
      cy: number,
      scale: number,
      rgb: string,
      alpha: number,
      nodeRadius: number,
      lineWidth = 1.15,
      pulsePhase?: number
    ) => {
      const pts = verts.map((v) => project(transform(v), cx, cy, scale));
      ctx.save();
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
      ctx.shadowColor = `rgba(${rgb}, 0.85)`;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (const [a, b] of edges) {
        ctx.moveTo(pts[a][0], pts[a][1]);
        ctx.lineTo(pts[b][0], pts[b][1]);
      }
      ctx.stroke();

      // Vertex nodes
      ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, alpha * 1.9)})`;
      ctx.shadowBlur = 16;
      for (const [x, y, p] of pts) {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.4, nodeRadius * p), 0, Math.PI * 2);
        ctx.fill();
      }

      // Optional luminous signal pulses traveling along edges (evidence/neural flow)
      if (pulsePhase !== undefined && edges.length > 0) {
        const pulseCount = Math.min(10, Math.ceil(edges.length / 7));
        for (let k = 0; k < pulseCount; k++) {
          const edgeIdx = (k * 7 + Math.floor(pulsePhase * 0.45)) % edges.length;
          const [a, b] = edges[edgeIdx];
          const u = (pulsePhase + k * 0.37) % 1;
          const px = pts[a][0] + (pts[b][0] - pts[a][0]) * u;
          const py = pts[a][1] + (pts[b][1] - pts[a][1]) * u;
          ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * Math.sin(u * Math.PI)})`;
          ctx.shadowColor = `rgba(${rgb}, 1)`;
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(px, py, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const drawRing = (
      ring: Vec3[],
      transform: (v: Vec3) => Vec3,
      cx: number,
      cy: number,
      scale: number,
      rgb: string,
      alpha: number,
      pulseIndex: number,
      ticks = false
    ) => {
      const pts = ring.map((v) => project(transform(v), cx, cy, scale));
      ctx.save();
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
      ctx.shadowColor = `rgba(${rgb}, 0.75)`;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.stroke();

      // Precision instrument tick marks (audit dial feel)
      if (ticks) {
        ctx.strokeStyle = `rgba(${rgb}, ${alpha * 1.45})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 3) {
          const [x, y] = pts[i];
          const dx = x - cx, dy = y - cy;
          const len = Math.hypot(dx, dy) || 1;
          const tickLen = i % 9 === 0 ? 11 : 5;
          ctx.moveTo(x, y);
          ctx.lineTo(x + (dx / len) * tickLen, y + (dy / len) * tickLen);
        }
        ctx.stroke();
      }

      // Traveling comet head & tail
      const idx = Math.floor(pulseIndex) % pts.length;
      const tail = 12;
      for (let i = 0; i < tail; i++) {
        const p = pts[(idx - i + pts.length) % pts.length];
        const f = 1 - i / tail;
        ctx.fillStyle = `rgba(${rgb}, ${f * 0.85})`;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 1.5 + f * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawSweepingRadar = (cx: number, cy: number, radius: number, angle: number, rgb: string) => {
      ctx.save();
      const spread = 0.52;
      for (let i = 0; i < 6; i++) {
        const a0 = angle - spread * (i / 6);
        const a1 = angle - spread * ((i + 1) / 6);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - i / 6) * 0.16})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, a1, a0);
        ctx.stroke();
      }
      // Sweep line from center to outer dial
      const lx = cx + Math.cos(angle) * radius;
      const ly = cy + Math.sin(angle) * radius;
      const grad = ctx.createLinearGradient(cx, cy, lx, ly);
      grad.addColorStop(0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.5, `rgba(${rgb}, 0.12)`);
      grad.addColorStop(1, `rgba(${rgb}, 0.48)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.restore();
    };

    const render = (ms: number) => {
      const t = reducedMotion ? 0.65 : ms * 0.00032;
      ctx.clearRect(0, 0, width, height);

      // Massive scale anchored directly at left (x=0) and right (x=width) edges so ~half is offscreen
      const scale = Math.max(210, Math.min(340, height * 0.46, width * 0.23));
      const leftX = -width * 0.015;
      const rightX = width * 1.015;
      const cy = height * 0.49;

      const lime = "194, 240, 74";
      const violet = "168, 152, 232";

      // === LEFT WING: 3D Verification Shield / Commit-Graph Audit Instrument ===
      const leftFloatY = cy + Math.sin(t * 0.9) * 12;
      const leftTransform = (v: Vec3) => rotZ(rotX(rotY(v, t * 0.55), 0.38 + Math.sin(t * 0.4) * 0.14), t * 0.18);

      drawSweepingRadar(leftX, leftFloatY, scale * 1.24, t * 1.45, lime);
      drawRing(audit.outerRing, (v) => rotY(rotX(v, 0.28), t * 0.22), leftX, leftFloatY, scale, lime, 0.24, (t * 24) % 72, true);
      drawRing(audit.dialRing, (v) => rotX(rotY(v, -0.34), t * 0.16), leftX, leftFloatY, scale, lime, 0.3, (t * 16 + 36) % 72, false);
      drawWire(audit.verts, audit.edges, leftTransform, leftX, leftFloatY, scale * 0.98, lime, 0.36, 3.2, 1.2, t * 1.2);

      // Commit DAG node chain orbiting the left shield
      const commitPts = audit.commitNodes.map((v) => project(rotZ(rotX(rotY(v, t * 0.36), 0.35), 0.2), leftX, leftFloatY, scale));
      ctx.save();
      ctx.strokeStyle = `rgba(${lime}, 0.28)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      commitPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      for (const [x, y, p] of commitPts) {
        ctx.fillStyle = "#070907";
        ctx.strokeStyle = `rgba(${lime}, 0.85)`;
        ctx.lineWidth = 1.6;
        ctx.shadowColor = `rgba(${lime}, 0.8)`;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(3, 4.5 * p), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // === RIGHT WING: 3D Nemotron Neural Evidence Graph & 4-Axis Rubric Core ===
      const rightFloatY = cy - Math.sin(t * 0.85) * 12;
      const rightTransform = (v: Vec3) => rotZ(rotY(rotX(v, -t * 0.42 + 0.25), -t * 0.62), 0.18);

      drawRing(neural.ringA, (v) => rotX(rotY(v, t * 0.45), t * 0.28), rightX, rightFloatY, scale * 1.02, violet, 0.28, (t * 28) % 72, true);
      drawRing(neural.ringB, (v) => rotZ(rotY(v, -t * 0.38), -0.22), rightX, rightFloatY, scale * 1.04, violet, 0.2, (t * 18 + 24) % 72, false);
      drawWire(neural.verts, neural.edges, rightTransform, rightX, rightFloatY, scale, violet, 0.34, 3.0, 1.1, t * 1.5);
      // Bright inner 4-axis rubric diamond (RUB-01..RUB-04)
      drawWire(
        neural.coreVerts,
        neural.coreEdges,
        (v) => rotX(rotY(v, t * 0.9), -t * 0.5),
        rightX,
        rightFloatY,
        scale,
        lime,
        0.48,
        3.2,
        1.3
      );

      if (!reducedMotion) raf = requestAnimationFrame(render);
    };

    resize();
    raf = requestAnimationFrame(render);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-0 hidden h-[680px] select-none overflow-hidden md:block"
      aria-hidden="true"
      style={{
        // Wide, silky fade into the center text column so both giant half-offscreen structures dissolve seamlessly
        WebkitMaskImage:
          "linear-gradient(to right, black 0%, rgba(0,0,0,0.92) 12%, rgba(0,0,0,0.45) 26%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0) 46%, rgba(0,0,0,0) 54%, rgba(0,0,0,0.08) 62%, rgba(0,0,0,0.45) 74%, rgba(0,0,0,0.92) 88%, black 100%)",
        maskImage:
          "linear-gradient(to right, black 0%, rgba(0,0,0,0.92) 12%, rgba(0,0,0,0.45) 26%, rgba(0,0,0,0.08) 38%, rgba(0,0,0,0) 46%, rgba(0,0,0,0) 54%, rgba(0,0,0,0.08) 62%, rgba(0,0,0,0.45) 74%, rgba(0,0,0,0.92) 88%, black 100%)",
      }}
    >
      <div
        className="h-full w-full"
        style={{
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 72%, transparent 100%)",
          maskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 72%, transparent 100%)",
        }}
      >
        <canvas ref={canvasRef} className="h-full w-full" />
      </div>
    </div>
  );
}
