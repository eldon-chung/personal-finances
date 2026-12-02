// The Ledger · a category's month: this month's running total against the last three full months
// and the limit, with each one's figure by any day beside it (hover, or tap and drag on the
// phone). From Limits, whose figures open it: the chart needs the room (Eldon, 2026-12-03, of round
// 5's small chart: "overlapping text on the months … too hard to see between them").
//
// Round 6 tries three (the proof strip picks): A, lines, each month drawn and labelled its own way;
// B, the last three as one range with their average; C, side by side, this month against each.

import { useEffect, useState } from "react";
import type { Ledger } from "../data.ts";
import { daysIn } from "../clock.ts";
import { monthName } from "../format.ts";
import { fig } from "./util.ts";
import { daily, lastFull, running } from "./series.ts";
import { useLook } from "./proof.tsx";
import { useWidth, Versus } from "./Limits.tsx";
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

/** The axis: round steps (1, 2, 2.5 or 5 times a power of ten dollars) up past the top. */
function ticks(top: number, n = 4): number[] {
  const raw = top / n / 100;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  const step = ([1, 2, 2.5, 5, 10].find((k) => k * p >= raw) ?? 10) * p * 100;
  const out = [0];
  while (out.at(-1)! < top) out.push(out.at(-1)! + step);
  return out;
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
function spread(items: { key: string; text: string; y: number; cls?: string }[], f: Frame, gap = 15) {
  const out = items.map((x) => ({ ...x, at: x.y })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < out.length; i++) out[i]!.at = Math.max(out[i]!.at, out[i - 1]!.at + gap);
  // Pushed off the bottom: back up
  const over = (out.at(-1)?.at ?? 0) - (f.h - f.b);
  if (over > 0) for (const x of out) x.at -= over;
  return out;
}

function Axes({ f, tk, yLabels = true }: { f: Frame; tk: number[]; yLabels?: boolean }) {
  const xs = [1, 5, 10, 15, 20, 25, f.D];
  return (
    <g aria-hidden>
      {tk.map((v) => (
        <g key={v}>
          <line className={v ? "bs-mc-grid" : "bs-mc-base"} x1={f.l} x2={f.w - f.r} y1={yOf(f, v)} y2={yOf(f, v)} />
          {yLabels ? (
            <text className="bs-mc-y" x={f.l - 6} y={yOf(f, v) + 4} textAnchor="end">
              {fig(v)}
            </text>
          ) : null}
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

function Limit({ f, cap }: { f: Frame; cap: number | null }) {
  if (cap == null) return null;
  return (
    <g>
      <line className="bs-mc-cap" x1={f.l} x2={f.w - f.r} y1={yOf(f, cap)} y2={yOf(f, cap)} />
      <text className="bs-mc-caplabel" x={f.l + 6} y={yOf(f, cap) - 6}>
        Limit {fig(cap)}
      </text>
    </g>
  );
}

/** A line's key, drawn as the line is. */
function Swatch({ k }: { k: string }) {
  return (
    <svg className="bs-mc-sw" width="26" height="10" aria-hidden>
      {k === "band" ? <rect className="bs-mc-band" x="0" y="1" width="26" height="8" /> : <line className={"bs-mc-line " + k} x1="1" x2="25" y1="5" y2="5" />}
    </svg>
  );
}

export function MonthChart({ l, cat, cap, day }: { l: Ledger; cat: string; cap: number | null; day: number }) {
  const look = useLook("chart");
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
  const avg = Array.from({ length: D }, (_, i) => (past.length ? past.reduce((a, s) => a + by(s.run, i + 1), 0) / past.length : 0));
  const tk = ticks(Math.max(cap ?? 0, spent, ...past.map((s) => s.total), 100));
  const Y = tk.at(-1)!;
  const narrow = w > 0 && w < 520;
  const over = cap != null && spent > cap;

  const dayAt = (e: React.PointerEvent<SVGSVGElement>, f: Frame) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(1, Math.min(f.D, Math.round(((e.clientX - r.left - f.l) / (f.w - f.l - f.r)) * f.D)));
  };
  const track = (f: Frame) => ({
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => setAt(dayAt(e, f)),
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => (e.pointerType === "mouse" || e.buttons) && setAt(dayAt(e, f)),
    onPointerLeave: (e: React.PointerEvent<SVGSVGElement>) => e.pointerType === "mouse" && setAt(day),
  });
  const dim = (k: string) => (hi && hi !== k ? " dim" : "");
  const thisName = monthName(l.thisMonth, true);

  /** Where the cursor is, and this month's line to it. */
  const cursor = (f: Frame, lines: { k: string; v: number }[]) => (
    <g aria-hidden>
      <line className="bs-mc-cursor" x1={xOf(f, at)} x2={xOf(f, at)} y1={f.t - 4} y2={f.h - f.b} />
      <text className="bs-mc-cursorlabel" x={xOf(f, at)} y={f.t - 7} textAnchor={at > f.D - 3 ? "end" : at < 3 ? "start" : "middle"}>
        {at === day ? `Today, ${at} ${thisName}` : `${at} ${thisName}`}
      </text>
      {lines.map((x) => (
        <circle key={x.k} className={"bs-mc-dot " + x.k + dim(x.k)} cx={xOf(f, at)} cy={yOf(f, x.v)} r={x.k === "now" ? 3.6 : 2.6} />
      ))}
    </g>
  );
  const nowLine = (f: Frame) => (
    <g className={dim("now")}>
      <path className={"bs-mc-line now" + (over ? " over" : "")} d={pathOf(f, now)} />
      <circle className={"bs-mc-end" + (over ? " over" : "")} cx={xOf(f, day)} cy={yOf(f, spent)} r={3.4} />
    </g>
  );
  const ends = (f: Frame, items: { key: string; text: string; y: number; cls?: string }[]) =>
    spread(items, f).map((x) => (
      <g key={x.key} className={dim(x.key)}>
        <line className="bs-mc-leader" x1={f.w - f.r + 1} x2={f.w - f.r + 6} y1={x.y} y2={x.at} />
        <text className={"bs-mc-endlabel " + (x.cls ?? "")} x={f.w - f.r + 8} y={x.at + 4}>
          {x.text}
        </text>
      </g>
    ));

  /** Figures by the cursor's day. */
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
  const readout = (rows: React.ReactNode) => (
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
        {rows}
        {cap != null ? row("cap", "Limit", fig((cap * Math.min(at, days)) / days), fig(cap), "cap") : null}
      </tbody>
    </table>
  );

  let body: React.ReactNode = null;
  if (w && look !== "c") {
    // On a phone, the lines' ends say only the month: the table under it has the figures
    const f: Frame = { w, h: narrow ? 230 : 300, l: narrow ? 40 : 48, r: narrow ? 40 : 84, t: 22, b: 22, D, Y };
    const end = (name: string, v: number) => (narrow ? name : `${name} ${fig(v)}`);
    if (look === "a") {
      body = (
        <>
          <svg width={w} height={f.h} className="bs-mc-svg" {...track(f)}>
            <Axes f={f} tk={tk} />
            <Limit f={f} cap={cap} />
            {[...past].reverse().map((s) => (
              <path key={s.m} className={"bs-mc-line " + s.k + dim(s.k)} d={pathOf(f, s.run)} />
            ))}
            {ends(f, past.map((s) => ({ key: s.k, text: end(monthName(s.m, true), s.total), y: yOf(f, s.total) })))}
            {nowLine(f)}
            {cursor(f, [...past.map((s) => ({ k: s.k, v: by(s.run, at) })), ...(at <= day ? [{ k: "now", v: by(now, at) }] : [])])}
          </svg>
          <M at="chart" />
        </>
      );
    } else {
      // B: the last three months as one range, lowest to highest by each day, and their average
      const hiRun = Array.from({ length: D }, (_, i) => Math.max(...past.map((s) => by(s.run, i + 1))));
      const loRun = Array.from({ length: D }, (_, i) => Math.min(...past.map((s) => by(s.run, i + 1))));
      const band =
        pathOf(f, hiRun) +
        "L" +
        [...loRun.map((v, i) => [i + 1, v] as const)]
          .reverse()
          .concat([[0, 0]])
          .map(([d, v]) => `${xOf(f, d).toFixed(1)},${yOf(f, v).toFixed(1)}`)
          .join("L") +
        "Z";
      const top = past.reduce((a, s) => (s.total > a.total ? s : a), past[0]!);
      const bottom = past.reduce((a, s) => (s.total < a.total ? s : a), past[0]!);
      body = past.length ? (
        <>
          <svg width={w} height={f.h} className="bs-mc-svg" {...track(f)}>
            <Axes f={f} tk={tk} />
            <path className={"bs-mc-band" + dim("band")} d={band} />
            <Limit f={f} cap={cap} />
            <path className={"bs-mc-line avg" + dim("avg")} d={pathOf(f, avg)} />
            {ends(f, [
              { key: "band", text: end(monthName(top.m, true), top.total), y: yOf(f, top.total) },
              ...(bottom !== top ? [{ key: "band2", text: end(monthName(bottom.m, true), bottom.total), y: yOf(f, bottom.total) }] : []),
              { key: "avg", text: end("Avg", avg.at(-1) ?? 0), y: yOf(f, avg.at(-1) ?? 0), cls: "avg" },
            ])}
            {nowLine(f)}
            {cursor(f, [{ k: "avg", v: avg[at - 1] ?? 0 }, ...(at <= day ? [{ k: "now", v: by(now, at) }] : [])])}
          </svg>
          <M at="chart" />
        </>
      ) : null;
    }
  }

  const months = `${monthName(past[0]?.m ?? l.thisMonth, true)}–${monthName(past.at(-1)?.m ?? l.thisMonth, true)}`;
  return (
    <section className={"bs-cat-part bs-mc look-" + look} id="cat-month">
      <h3 className="bs-sub-head">
        {monthName(l.thisMonth)}, day by day
        <small>
          {" "}
          against {months}
          {cap != null ? " and the limit" : ""}
        </small>
      </h3>
      {look === "c" ? (
        <SideBySide l={l} past={past} now={now} cap={cap} day={day} D={D} Y={Y} tk={tk} thisName={thisName} />
      ) : (
        <div className="bs-mc-body">
          <div className="bs-mc-plot" ref={ref}>
            {body}
          </div>
          {readout(
            look === "a"
              ? [...past].reverse().map((s) => row(s.k, monthName(s.m), fig(by(s.run, at)), fig(s.total)))
              : past.length
                ? [
                    row("band", `${months}, range`, `${fig(Math.min(...past.map((s) => by(s.run, at))))}–${fig(Math.max(...past.map((s) => by(s.run, at))))}`, `${fig(Math.min(...past.map((s) => s.total)))}–${fig(Math.max(...past.map((s) => s.total)))}`),
                    row("avg", "Their average", fig(avg[at - 1] ?? 0), fig(avg.at(-1) ?? 0)),
                  ]
                : null,
          )}
        </div>
      )}
    </section>
  );
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** C: one small chart for each of the last three months, this month drawn over each, same scale. */
function SideBySide({ past, now, cap, day, D, Y, tk, thisName }: { l: Ledger; past: Series[]; now: number[]; cap: number | null; day: number; D: number; Y: number; tk: number[]; thisName: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const spent = now.at(-1) ?? 0;
  const narrow = w > 0 && w < 620;
  const pw = narrow ? w : Math.floor((w - 2 * 24) / 3);
  return (
    <div className="bs-mc-sbs" ref={ref}>
      {w
        ? past.map((s, i) => {
            const f: Frame = { w: pw, h: narrow ? 150 : 190, l: i === 0 || narrow ? 40 : 8, r: 8, t: 10, b: 20, D, Y };
            const then = by(s.run, day);
            return (
              <figure key={s.m} className="bs-mc-panel">
                <figcaption>
                  <b>{monthName(s.m)}</b>
                  <span className="num">{fig(s.total)}</span>
                </figcaption>
                <svg width={pw} height={f.h} aria-hidden>
                  <Axes f={f} tk={tk} yLabels={i === 0 || narrow} />
                  <Limit f={f} cap={cap} />
                  <path className={"bs-mc-line " + s.k} d={pathOf(f, s.run)} />
                  <line className="bs-mc-cursor" x1={xOf(f, day)} x2={xOf(f, day)} y1={f.t} y2={f.h - f.b} />
                  <path className={"bs-mc-line now" + (cap != null && spent > cap ? " over" : "")} d={pathOf(f, now)} />
                  <circle className="bs-mc-dot" cx={xOf(f, day)} cy={yOf(f, then)} r={2.6} />
                  <circle className="bs-mc-end" cx={xOf(f, day)} cy={yOf(f, spent)} r={3.4} />
                </svg>
                <p className="bs-mc-by num">
                  By the {ordinal(day)}: <b>{fig(then)}</b>
                  <span className="bs-mc-vs">
                    {thisName} {fig(spent)} <Versus now={spent} usual={then} />
                  </span>
                </p>
                {i === 0 ? <M at="chart" /> : null}
              </figure>
            );
          })
        : null}
    </div>
  );
}
