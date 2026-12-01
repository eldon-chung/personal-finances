// A receipt spike: a brushed-steel rod on a weighted cast base. A capped category's rod is cut to
// its cap; the month's receipts are impaled on it, each as thick as its amount (a long receipt is
// folded concertina), so the stack's height is what was spent. Past the tip, receipts can't be
// impaled and pile loose on top. Claude's guesses for what's still in the tray show as an outline.

import { useMemo, useRef, type PointerEvent } from "react";
import { rng } from "./seed.ts";

export const VB_W = 160;
const PH = 330; // the rod's whole range, in units
const TOP = 34;
const Y0 = TOP + PH; // the base's top face
export const VB_H = Y0 + 30;
const CX = VB_W / 2;
const SLIP_W = 112;
const DEPTH = 12;

export interface Slip {
  id: number;
  /** Cents spent */
  amount: number;
}

interface Props {
  category: string;
  slips: Slip[];
  /** Net cents spent (refunds off) */
  spent: number;
  cap: number | null;
  suggested: number | null;
  waiting: number;
  marks: { label: string; value: number; approx: boolean }[];
  showMarks: boolean;
  /** Cents at the top of the rod's range */
  scale: number;
  fresh: Set<number>;
  onCap?: (cents: number) => void;
  /** Uncapped spindles are plainer: no tip */
  plain?: boolean;
}

const ev = (v: number, scale: number) => Y0 - 3 - (v / scale) * PH;

export function Spindle({ category, slips, spent, cap, suggested, waiting, marks, showMarks, scale, fresh, onCap, plain }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const y = (v: number) => ev(v, scale);

  const layout = useMemo(() => {
    const pos = slips.filter((s) => s.amount > 0);
    const gross = pos.reduce((a, s) => a + s.amount, 0);
    const f = gross > 0 ? Math.max(0, spent) / gross : 0;
    let cum = 0;
    return pos.map((s) => {
      const v0 = cum;
      cum += s.amount * f;
      const r = rng("slip:" + s.id);
      // 58mm and 80mm rolls, impaled a little off-centre, curling at the torn ends
      const w = r() < 0.3 ? SLIP_W * 0.78 : SLIP_W * (0.92 + r() * 0.1);
      return { ...s, v0, v1: cum, w, dx: (r() - 0.5) * 12, cl: 0.6 + r() * 4.5, cr: 0.6 + r() * 4.5, tone: r(), rot: (r() - 0.5) * 26, odx: (r() - 0.5) * 34 };
    });
  }, [slips, spent]);

  const tipV = cap ?? null;
  const impaled = layout.filter((s) => tipV == null || s.v0 < tipV);
  // Past the tip nothing is impaled: the receipts heap up, leaning one way and sliding.
  const loose = useMemo(() => {
    const ls = layout.filter((s) => tipV != null && s.v0 >= tipV);
    const r = rng("heap:" + category + ":" + ls.length);
    const lean = r() < 0.5 ? -1 : 1;
    let drift = 0;
    return ls.map((s, i) => {
      drift += lean * (1.5 + r() * 5) * (i === 0 ? 0 : 1);
      drift = Math.max(-30, Math.min(30, drift)) + (r() - 0.5) * 8;
      return { ...s, odx: drift, rot: lean * (3 + r() * 14) * (r() < 0.25 ? -1 : 1) };
    });
  }, [layout, tipV, category]);
  const topV = impaled.at(-1)?.v1 ?? 0;
  const top = impaled.at(-1);
  const yTip = tipV != null ? y(tipV) : y(scale * 0.985);
  const yStack = y(Math.max(0, spent));

  const drag = (e: PointerEvent<SVGRectElement>) => {
    if (!onCap || !svg.current) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const move = (m: globalThis.PointerEvent) => {
      const pt = svg.current!.createSVGPoint();
      pt.x = m.clientX;
      pt.y = m.clientY;
      const p = pt.matrixTransform(svg.current!.getScreenCTM()!.inverse());
      const v = ((Y0 - 3 - p.y) / PH) * scale;
      onCap(Math.max(1000, Math.min(scale, Math.round(v / 1000) * 1000)));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  // Month marks, kept apart so their labels don't collide
  const markYs = useMemo(() => {
    const ms = marks.map((m) => ({ ...m, y: y(m.value), ly: y(m.value) })).sort((a, b) => b.y - a.y);
    for (let i = 1; i < ms.length; i++) if (ms[i - 1]!.ly - ms[i]!.ly < 13) ms[i]!.ly = ms[i - 1]!.ly - 13;
    return ms;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, scale]);

  const edge = (s: (typeof layout)[number], yb: number, yt: number) => {
    const x0 = CX - s.w / 2 + s.dx, x1 = CX + s.w / 2 + s.dx, mx = CX + s.dx;
    return `M${x0},${yb - s.cl} Q${mx},${yb + 2.2} ${x1},${yb - s.cr} L${x1},${yt - s.cr} Q${mx},${yt + 2.2} ${x0},${yt - s.cl} Z`;
  };
  const face = (s: (typeof layout)[number], yt: number) => {
    const x0 = CX - s.w / 2 + s.dx, x1 = CX + s.w / 2 + s.dx, mx = CX + s.dx;
    return `M${x0},${yt - s.cl} Q${mx},${yt + 2.2} ${x1},${yt - s.cr} L${x1 - 4},${yt - s.cr - DEPTH} Q${mx},${yt - DEPTH + 1.6} ${x0 + 4},${yt - s.cl - DEPTH} Z`;
  };
  const print = (s: (typeof layout)[number], yt: number) => {
    const r = rng("print:" + s.id);
    return [0.28, 0.5, 0.72].map((f, i) => {
      const w = 14 + r() * s.w * 0.3;
      const x = CX + s.dx - s.w * 0.36 + r() * 8;
      return <line key={i} x1={x} x2={x + w} y1={yt - DEPTH * f + 0.6} y2={yt - DEPTH * f + 0.6} className="sp-sv-print" />;
    });
  };

  const slipEl = (s: (typeof layout)[number], isTop: boolean, isLoose: boolean) => {
    const yb = y(s.v0);
    let yt = y(s.v1);
    if (yb - yt < 1.5) yt = yb - 1.5;
    const thick = yb - yt;
    const folds: number[] = [];
    if (thick > 7) for (let f = yb - 3.2; f > yt + 1.5; f -= 3.2) folds.push(f);
    const fill = `oklch(${(0.9 + s.tone * 0.05).toFixed(3)} 0.012 92)`;
    const g = (
      <g key={s.id} className={fresh.has(s.id) ? "sp-new" : undefined} transform={isLoose ? `translate(${s.odx} 0) rotate(${s.rot} ${CX + s.dx} ${(yb + yt) / 2})` : undefined}>
        <path d={edge(s, yb, yt)} fill={fill} className="sp-sv-edge" />
        {folds.map((f, i) => (
          <path key={i} d={`M${CX - s.w / 2 + s.dx + 1},${f - s.cl * 0.9} Q${CX + s.dx},${f + 2.2} ${CX + s.w / 2 + s.dx - 1},${f - s.cr * 0.9}`} className={i % 2 ? "sp-sv-fold2" : "sp-sv-fold"} />
        ))}
        {(isTop || isLoose) && (
          <>
            <path d={face(s, yt)} className="sp-sv-face" />
            {print(s, yt)}
          </>
        )}
      </g>
    );
    return g;
  };

  const yHole = top ? y(top.v1) - DEPTH / 2 : Y0 - 2;
  const hasRod = !plain;

  return (
    <svg ref={svg} viewBox={`0 0 ${VB_W} ${VB_H}`} className="sp-sv" role="img" aria-label={category}>
      <defs>
        <linearGradient id={`steel-${category}`} x1="0" x2="1">
          <stop offset="0" stopColor="oklch(0.52 0.008 250)" />
          <stop offset="0.28" stopColor="oklch(0.86 0.005 250)" />
          <stop offset="0.44" stopColor="oklch(0.97 0.003 250)" />
          <stop offset="0.62" stopColor="oklch(0.7 0.006 250)" />
          <stop offset="1" stopColor="oklch(0.46 0.008 250)" />
        </linearGradient>
        <radialGradient id={`iron-${category}`} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="oklch(0.42 0.006 250)" />
          <stop offset="0.6" stopColor="oklch(0.27 0.006 250)" />
          <stop offset="1" stopColor="oklch(0.21 0.006 250)" />
        </radialGradient>
        <linearGradient id={`ironside-${category}`} x1="0" x2="1">
          <stop offset="0" stopColor="oklch(0.17 0.005 250)" />
          <stop offset="0.35" stopColor="oklch(0.3 0.006 250)" />
          <stop offset="1" stopColor="oklch(0.15 0.005 250)" />
        </linearGradient>
        <filter id="sp-soft" x="-30%" y="-100%" width="160%" height="300%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      {/* contact shadow, base */}
      <ellipse cx={CX + 5} cy={Y0 + 16} rx={68} ry={10} fill="oklch(0.12 0.02 160 / 0.6)" filter="url(#sp-soft)" />
      <path d={`M${CX - 58},${Y0 + 2} L${CX - 58},${Y0 + 12} A58 11 0 0 0 ${CX + 58},${Y0 + 12} L${CX + 58},${Y0 + 2} Z`} fill={`url(#ironside-${category})`} />
      <ellipse cx={CX} cy={Y0 + 2} rx={58} ry={11} fill={`url(#iron-${category})`} />
      <ellipse cx={CX} cy={Y0 + 2} rx={57} ry={10.3} fill="none" stroke="oklch(0.62 0.005 250 / 0.4)" strokeWidth="0.8" />
      <ellipse cx={CX} cy={Y0 + 1} rx={9} ry={2.4} fill="oklch(0.16 0.005 250)" />

      {/* history marks: past months, where the cap might go */}
      {showMarks &&
        markYs.map((m) => (
          <g key={m.label} className="sp-sv-mark">
            <line x1={26} x2={CX + SLIP_W / 2 + 4} y1={m.y} y2={m.y} />
            <text x={0} y={m.ly + 4}>
              {m.label}
            </text>
          </g>
        ))}

      {/* the rod, behind the paper */}
      {hasRod && (
        <g>
          <rect x={CX - 3.3} y={yTip} width={6.6} height={Y0 - yTip} fill={`url(#steel-${category})`} />
          {tipV != null ? <path d={`M${CX - 3.3},${yTip + 0.5} L${CX - 0.3},${yTip - 17} L${CX + 0.3},${yTip - 17} L${CX + 3.3},${yTip + 0.5} Z`} fill={`url(#steel-${category})`} /> : <rect x={CX - 3.3} y={yTip - 2} width={6.6} height={4} rx={2.4} fill={`url(#steel-${category})`} />}
        </g>
      )}
      {/* where Claude's suggestion would cut it */}
      {hasRod && tipV == null && suggested != null && (
        <g className="sp-sv-suggest">
          <line x1={CX - 20} x2={CX + 20} y1={y(suggested)} y2={y(suggested)} />
          <text x={CX + 24} y={y(suggested) + 4}>
            {Math.round(suggested / 100).toLocaleString("en-SG")}
          </text>
        </g>
      )}

      <g className="sp-stack">
        {impaled.map((s) => slipEl(s, s === top, false))}
        {hasRod && top && <ellipse cx={CX} cy={yHole} rx={3.4} ry={1.3} fill="oklch(0.25 0.01 250 / 0.7)" />}
        {hasRod && top && (tipV == null || topV < tipV) && <rect x={CX - 3.3} y={yTip} width={6.6} height={Math.max(0, yHole - yTip)} fill={`url(#steel-${category})`} />}
        {hasRod && tipV != null && topV < tipV && <path d={`M${CX - 3.3},${yTip + 0.5} L${CX - 0.3},${yTip - 17} L${CX + 0.3},${yTip - 17} L${CX + 3.3},${yTip + 0.5} Z`} fill={`url(#steel-${category})`} />}
        {loose.map((s) => slipEl(s, false, true))}
      </g>

      {/* what's still in the tray that Claude thinks is this */}
      {waiting > 0 && (
        <g className="sp-sv-wait">
          <rect x={CX - SLIP_W / 2} y={yStack - (waiting / scale) * PH - 2} width={SLIP_W} height={Math.max(2, (waiting / scale) * PH)} />
        </g>
      )}

      {/* the tip can be dragged to set the cap */}
      {onCap && tipV != null && <rect x={CX - 26} y={yTip - 28} width={52} height={36} className="sp-sv-grip" onPointerDown={drag} />}
      <rect data-top x={0} y={yStack} width={0} height={0} />
    </svg>
  );
}

/** Where the top of the stack sits, as a fraction of the spindle's height, for the flight. */
export function stackTop(spent: number, scale: number): number {
  return ev(Math.max(0, spent), scale) / VB_H;
}
