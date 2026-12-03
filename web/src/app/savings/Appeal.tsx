// B · Appeal: each pot as a newspaper appeal's totaliser. The ink is what's in it from statements;
// hatched above it, what his pace adds month by month, each month's level marked at the side. The
// set-asides and the goals stand side by side; what he kept and the bank balance follow as tables.

import { gsap } from "gsap";
import { useLayoutEffect, useRef } from "react";
import { fig, reduced } from "../util.ts";
import { Bank, Kept, scaleSteps } from "./parts.tsx";
import { goals, mon, monYear, monthOf, setAsides, type Plan, type PotState } from "./plan.ts";

export function Appeal({ p }: { p: Plan }) {
  const ref = useRef<HTMLDivElement>(null);
  // The one moment: the columns rise to their levels when the page opens. (A clip that grows from
  // the bulb up: a transform on SVG lands in the wrong place in Firefox.)
  useLayoutEffect(() => {
    if (reduced() || !ref.current) return;
    const els = ref.current.querySelectorAll(".sv-rise-clip");
    const t = gsap.from(els, { attr: { y: BOT + 4, height: 0 }, duration: 0.9, ease: "power2.out", stagger: 0.1 });
    return () => {
      t.progress(1).kill();
    };
  }, [p.settings.start]);
  return (
    <div className="sv-appeal" ref={ref}>
      <div className="sv-totals">
        <section className="sv-group">
          <header className="bs-head">
            <h2>Set aside</h2>
            <span className="bs-head-fig">First, each month</span>
          </header>
          <div className="sv-tubes">
            {setAsides(p).map((x) => (
              <Totaliser key={x.key} p={p} x={x} />
            ))}
          </div>
        </section>
        <section className="sv-group">
          <header className="bs-head">
            <h2>Saving for</h2>
            <span className="bs-head-fig">From what's left, in order</span>
          </header>
          <div className="sv-tubes">
            {goals(p).map((x) => (
              <Totaliser key={x.key} p={p} x={x} />
            ))}
          </div>
        </section>
      </div>
      <p className="sv-key">
        <span className="sv-key-item">
          <span className="sv-key-ink" /> In it, from statements
        </span>
        <span className="sv-key-item">
          <span className="sv-key-hatch" /> At your pace{p.pace != null ? <>, {fig(p.pace)} a month</> : null}
        </span>
      </p>
      <div className="sv-two">
        <Kept p={p} />
        <Bank p={p} />
      </div>
    </div>
  );
}

const H = 300, TOP = 16, BOT = 252, BULB = 17, TX = 58, TW = 22;

/** One pot's totaliser: a scale every round step with finer marks, the tube, and the months' levels. */
function Totaliser({ p, x }: { p: Plan; x: PotState }) {
  const y = (c: number) => BOT - (Math.min(c, x.target) / x.target) * (BOT - TOP);
  const { step, minor } = scaleSteps(x.target);
  // Each month's level, up to the month it's full or (a set-aside) needed.
  const marks: { month: string; v: number; projected: boolean }[] = [];
  for (const m of p.schedule) {
    const v = m.balance[x.key] ?? 0;
    marks.push({ month: m.month, v, projected: m.projected });
    if (v >= x.target || (x.due && m.month >= x.due)) break;
  }
  const reach = Math.max(x.saved, ...marks.map((m) => m.v));
  // Month labels from the top down, skipping any that would sit on the one above.
  const shown: typeof marks = [];
  let last = -1e9;
  for (const m of [...marks].reverse()) {
    if (m.v <= 0) continue;
    const at = y(m.v);
    if (at - last >= 13) {
      shown.push(m);
      last = at;
    }
  }
  const ticks: number[] = [];
  for (let c = 0; c <= x.target + 1; c += minor) ticks.push(c);
  const r = TW / 2, cx = TX + r;
  const tube = `M ${TX} ${BOT + 4} V ${TOP - 6 + r} A ${r} ${r} 0 0 1 ${TX + TW} ${TOP - 6 + r} V ${BOT + 4}`;
  const full = x.full;
  const foot =
    x.kind === "set-aside"
      ? x.short > 0
        ? { text: `Short ${fig(x.short)} in ${monthOf(x.due!)}`, cls: "sv-neg" }
        : full
          ? { text: `Ready ${monYear(full)}`, cls: x.fullProjected ? "sv-proj" : "" }
          : { text: "Not ready at this pace", cls: "sv-neg" }
      : full
        ? { text: `Full ${monYear(full)}`, cls: x.fullProjected ? "sv-proj" : "" }
        : { text: "Not full at this pace", cls: "sv-neg" };
  const id = `hatch-${x.key}`;
  return (
    <figure className="sv-tube">
      <figcaption>
        <b>{x.name}</b>
        <span className="num sv-tube-fig">
          <span className="sv-tube-now">{fig(x.saved)}</span> of {fig(x.target)}
        </span>
        <span className="sv-tube-by num">{x.due ? `by ${monthOf(x.due)}` : " "}</span>
      </figcaption>
      <svg viewBox={`0 0 150 ${H}`} width={150} height={H} role="img" aria-label={`${x.name}: ${fig(x.saved)} of ${fig(x.target)}`}>
        <defs>
          <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" className="sv-hatch" />
          </pattern>
        </defs>
        {ticks.map((c) => {
          const major = c % step === 0;
          return (
            <g key={c}>
              <line x1={major ? TX - 12 : TX - 6} x2={TX - 2} y1={y(c)} y2={y(c)} className={major ? "sv-tk" : "sv-tk-m"} />
              {major && (
                <text x={TX - 15} y={y(c) + 4} className="sv-tk-l" textAnchor="end">
                  {fig(c)}
                </text>
              )}
            </g>
          );
        })}
        <clipPath id={`rise-${x.key}`}>
          <rect className="sv-rise-clip" x={TX - 2} y={TOP - 8} width={TW + 4} height={BOT + 12 - TOP} />
        </clipPath>
        <g clipPath={`url(#rise-${x.key})`}>
          {reach > x.saved && <rect x={TX} y={y(reach)} width={TW} height={y(x.saved) - y(reach)} fill={`url(#${id})`} />}
          {x.saved > 0 && <rect x={TX} y={y(x.saved)} width={TW} height={BOT + 4 - y(x.saved)} className="sv-ink" />}
        </g>
        {/* The bulb is inked once there's something in it */}
        <rect x={TX + 3} y={BOT - 2} width={TW - 6} height={12} className={x.saved > 0 ? "sv-ink" : "sv-empty"} />
        <circle cx={cx} cy={BOT + BULB + 6} r={BULB} className={x.saved > 0 ? "sv-ink" : "sv-empty"} />
        <path d={tube} className="sv-glass" />
        <line x1={TX - 14} x2={TX + TW + 8} y1={y(x.target)} y2={y(x.target)} className="sv-target" />
        {shown.map((m) => (
          <g key={m.month} className={m.projected ? "sv-proj" : ""}>
            <line x1={TX + TW + 2} x2={TX + TW + 9} y1={y(m.v)} y2={y(m.v)} className="sv-tk" />
            <text x={TX + TW + 12} y={y(m.v) + 4} className="sv-mon">
              {mon(m.month)}
            </text>
          </g>
        ))}
      </svg>
      <span className={"sv-tube-foot num " + foot.cls}>{foot.text}</span>
    </figure>
  );
}
