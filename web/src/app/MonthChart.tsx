// The Ledger · a category's month: this month's running total against the last three full months
// and the limit, with each one's figure by any day beside it (hover, or tap and drag on the
// phone). From Limits, whose figures open it: the chart needs the room (Eldon, 2026-12-03, of round
// 5's small chart: "overlapping text on the months … too hard to see between them").
//
// Lines, his pick of round 6's three (2026-12-03): each month drawn its own way and labelled at its
// end. The scale has a figure every round step, with finer marks between, like a ruler (his ask).

import { useEffect, useState } from "react";
import type { Ledger } from "../data.ts";
import { daysIn } from "../clock.ts";
import { monthName } from "../format.ts";
import { fig } from "./util.ts";
import { daily, lastFull, running } from "./series.ts";
import { useWidth } from "./Limits.tsx";
import { M } from "./marks.tsx";

interface Series {
  m: string;
  run: number[];
  total: number;
  /** Its line: p0 the latest full month, p1 the one before, p2 the one before that */
  k: string;
}

/** A running total by day d (1-based): 0 before the 1st, its total after its last day. */
const by = (run: number[], d: number) => (d <= 0 || !run.length ? 0 : run[Math.min(d, run.length) - 1]!);

/**
 * The scale: a figure every round step (1, 2, 2.5 or 5 times a power of ten dollars), about six of
 * them, up past the top; and the finer marks between (fifths, or quarters of a 2).
 */
function scale(top: number, n = 6): { ticks: number[]; subs: number[] } {
  const raw = top / n / 100;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  const k = [1, 2, 2.5, 5, 10].find((k) => k * p >= raw) ?? 10;
  const step = k * p * 100;
  const ticks = [0];
  while (ticks.at(-1)! < top) ticks.push(ticks.at(-1)! + step);
  const parts = k === 2 ? 4 : 5;
  const subs: number[] = [];
  for (const t of ticks.slice(0, -1)) for (let i = 1; i < parts; i++) subs.push(t + (step * i) / parts);
  return { ticks, subs };
}

interface Frame {
  w: number;
  h: number;
  /** Room left, right, above and below the plot */
  l: number;
  r: number;
  t: number;
  b: number;
  /** Days across, and the top of the scale */
  D: number;
  Y: number;
}
const xOf = (f: Frame, d: number) => f.l + (d / f.D) * (f.w - f.l - f.r);
const yOf = (f: Frame, v: number) => f.t + (1 - v / f.Y) * (f.h - f.t - f.b);
const pathOf = (f: Frame, run: number[]) =>
  "M" + [[0, 0] as const, ...run.map((v, i) => [i + 1, v] as const)].map(([d, v]) => `${xOf(f, d).toFixed(1)},${yOf(f, v).toFixed(1)}`).join("L");

/** Labels at the right edge, each near its line's end, pushed apart so none overlap. */
function spread(items: { key: string; text: string; y: number }[], f: Frame, gap = 15) {
  const out = items.map((x) => ({ ...x, at: x.y })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < out.length; i++) out[i]!.at = Math.max(out[i]!.at, out[i - 1]!.at + gap);
  // Pushed off the bottom: back up
  const over = (out.at(-1)?.at ?? 0) - (f.h - f.b);
  if (over > 0) for (const x of out) x.at -= over;
  return out;
}

function Axes({ f, ticks, subs }: { f: Frame; ticks: number[]; subs: number[] }) {
  const xs = [1, 5, 10, 15, 20, 25, f.D];
  return (
    <g aria-hidden>
      <line className="bs-mc-axis" x1={f.l} x2={f.l} y1={yOf(f, 0)} y2={yOf(f, f.Y)} />
      {subs.map((v) => (
        <line key={v} className="bs-mc-sub" x1={f.l - 4} x2={f.l} y1={yOf(f, v)} y2={yOf(f, v)} />
      ))}
      {ticks.map((v) => (
        <g key={v}>
          <line className={v ? "bs-mc-grid" : "bs-mc-base"} x1={v ? f.l - 7 : f.l} x2={f.w - f.r} y1={yOf(f, v)} y2={yOf(f, v)} />
          <text className="bs-mc-y" x={f.l - 10} y={yOf(f, v) + 4} textAnchor="end">
            {fig(v)}
          </text>
        </g>
      ))}
      {xs.map((d) => (
        <text key={d} className="bs-mc-x" x={xOf(f, d)} y={f.h - 5} textAnchor="middle">
          {d}
        </text>
      ))}
    </g>
  );
}

/** A line's key, drawn as the line is. */
function Swatch({ k }: { k: string }) {
  return (
    <svg className="bs-mc-sw" width="26" height="10" aria-hidden>
      <line className={"bs-mc-line " + k} x1="1" x2="25" y1="5" y2="5" />
    </svg>
  );
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

export function MonthChart({ l, cat, cap, day }: { l: Ledger; cat: string; cap: number | null; day: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState(day);
  const [hi, setHi] = useState<string | null>(null);
  useEffect(() => setAt(day), [day, cat]);

  const days = daysIn(l.thisMonth);
  const fulls = lastFull(l);
  const past: Series[] = fulls.map((m, i) => {
    const run = running(daily(l, m, cat));
    return { m, run, total: run.at(-1) ?? 0, k: `p${fulls.length - 1 - i}` };
  });
  const now = running(daily(l, l.thisMonth, cat)).slice(0, day);
  const spent = now.at(-1) ?? 0;
  const D = Math.max(days, ...past.map((s) => s.run.length));
  const narrow = w > 0 && w < 520;
  const { ticks, subs } = scale(Math.max(cap ?? 0, spent, ...past.map((s) => s.total), 100), narrow ? 5 : 6);
  const Y = ticks.at(-1)!;
  const over = cap != null && spent > cap;
  const thisName = monthName(l.thisMonth, true);
  const dim = (k: string) => (hi && hi !== k ? " dim" : "");

  // On a phone, the lines' ends say only the month: the table under it has the figures
  const f: Frame = { w, h: narrow ? 240 : 320, l: narrow ? 46 : 54, r: narrow ? 40 : 84, t: 22, b: 22, D, Y };
  const end = (name: string, v: number) => (narrow ? name : `${name} ${fig(v)}`);
  const dayAt = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(1, Math.min(f.D, Math.round(((e.clientX - r.left - f.l) / (f.w - f.l - f.r)) * f.D)));
  };

  const row = (k: string, name: string, v: string, whole: string, cls = "") => (
    <tr key={k} className={cls + (hi === k ? " on" : "")} onPointerEnter={() => setHi(k)} onPointerLeave={() => setHi(null)}>
      <th scope="row">
        <Swatch k={k} />
        {name}
      </th>
      <td className="num">{v}</td>
      <td className="num bs-mc-whole">{whole}</td>
    </tr>
  );

  return (
    <section className="bs-cat-part bs-mc" id="cat-month">
      <h3 className="bs-sub-head">
        {monthName(l.thisMonth)}, day by day
        <small>
          {" "}
          against {monthName(past[0]?.m ?? l.thisMonth, true)}–{monthName(past.at(-1)?.m ?? l.thisMonth, true)}
          {cap != null ? " and the limit" : ""}
        </small>
      </h3>
      <div className="bs-mc-body">
        <div className="bs-mc-plot" ref={ref}>
          {w ? (
            <svg
              width={w}
              height={f.h}
              className="bs-mc-svg"
              onPointerDown={(e) => setAt(dayAt(e))}
              onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && setAt(dayAt(e))}
              onPointerLeave={(e) => e.pointerType === "mouse" && setAt(day)}
            >
              <Axes f={f} ticks={ticks} subs={subs} />
              {cap != null ? (
                <g className={dim("cap")}>
                  <line className="bs-mc-cap" x1={f.l} x2={f.w - f.r} y1={yOf(f, cap)} y2={yOf(f, cap)} />
                  <text className="bs-mc-caplabel" x={f.l + 6} y={yOf(f, cap) - 6}>
                    Limit {fig(cap)}
                  </text>
                </g>
              ) : null}
              {[...past].reverse().map((s) => (
                <path key={s.m} className={"bs-mc-line " + s.k + dim(s.k)} d={pathOf(f, s.run)} />
              ))}
              {spread(past.map((s) => ({ key: s.k, text: end(monthName(s.m, true), s.total), y: yOf(f, s.total) })), f).map((x) => (
                <g key={x.key} className={dim(x.key)}>
                  <line className="bs-mc-leader" x1={f.w - f.r + 1} x2={f.w - f.r + 6} y1={x.y} y2={x.at} />
                  <text className="bs-mc-endlabel" x={f.w - f.r + 8} y={x.at + 4}>
                    {x.text}
                  </text>
                </g>
              ))}
              <g className={dim("now")}>
                <path className={"bs-mc-line now" + (over ? " over" : "")} d={pathOf(f, now)} />
                <circle className={"bs-mc-end" + (over ? " over" : "")} cx={xOf(f, day)} cy={yOf(f, spent)} r={3.4} />
              </g>
              <g aria-hidden>
                <line className="bs-mc-cursor" x1={xOf(f, at)} x2={xOf(f, at)} y1={f.t - 4} y2={f.h - f.b} />
                <text className="bs-mc-cursorlabel" x={xOf(f, at)} y={f.t - 7} textAnchor={at > f.D - 3 ? "end" : at < 3 ? "start" : "middle"}>
                  {at === day ? `Today, ${at} ${thisName}` : `${at} ${thisName}`}
                </text>
                {past.map((s) => (
                  <circle key={s.k} className={"bs-mc-dot" + dim(s.k)} cx={xOf(f, at)} cy={yOf(f, by(s.run, at))} r={2.6} />
                ))}
                {at <= day ? <circle className={"bs-mc-dot now" + dim("now")} cx={xOf(f, at)} cy={yOf(f, by(now, at))} r={3.6} /> : null}
              </g>
            </svg>
          ) : null}
          <M at="chart" />
        </div>
        <table className="bs-table bs-mc-read">
          <thead>
            <tr>
              <th />
              <th className="num">By the {ordinal(at)}</th>
              <th className="num bs-mc-whole">Month</th>
            </tr>
          </thead>
          <tbody>
            {row("now", `${thisName}, this month`, at <= day ? fig(by(now, at), true) : "–", "to date", "now")}
            {[...past].reverse().map((s) => row(s.k, monthName(s.m), fig(by(s.run, at)), fig(s.total)))}
            {cap != null ? row("cap", "Limit", fig((cap * Math.min(at, days)) / days), fig(cap), "cap") : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
