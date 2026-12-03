// A · Ledger book: the tabled clerk's book (docs/saved/ledger-book/), opened at its savings
// pages. The left page is the abstract of what he kept each month; the right, the funds: a column
// for each pot, its name written in at the head with what's wanted, and a line for each month with
// what went in and what's in it. Figures from statements are inked; figures at his pace are in
// pencil, labelled at the foot. A fund that fills is ruled off.

import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/400-italic.css";
import "@fontsource-variable/eb-garamond/wght.css";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "./book.css";
import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { fig, reduced } from "../util.ts";
import { dayMon, goals, mon, monthOf, setAsides, type MonthSaved, type Plan, type PlanMonth, type PotState } from "./plan.ts";

function useNarrow(q = "(max-width: 760px)") {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

/** A seeded stream, so a page's wear is the same every visit. */
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** A thumbed corner, toned edges and a little foxing, seeded per page. */
function wear(seed: string): CSSProperties {
  const r = seeded(seed);
  return {
    ["--thumb-x" as string]: `${88 + r() * 8}%`,
    ["--thumb-y" as string]: `${90 + r() * 7}%`,
    ["--thumb-r" as string]: `${150 + r() * 90}px`,
    ["--thumb-a" as string]: (0.05 + r() * 0.05).toFixed(3),
    ["--tone" as string]: (0.1 + r() * 0.08).toFixed(3),
    ["--fox-x" as string]: `${10 + r() * 70}%`,
    ["--fox-y" as string]: `${10 + r() * 70}%`,
  };
}

type Hand = "ink" | "pencil" | "red";

/** A figure written whole, as an abstract has them. */
function W({ cents, hand, sub }: { cents: number; hand: Hand; sub?: boolean }) {
  return (
    <span className={`whole ${hand} ${sub ? "sub" : ""}`}>
      {cents < 0 ? "−" : ""}
      {fig(cents)}
    </span>
  );
}

function Printed({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`printed ${className}`}>{children}</span>;
}

const ABSTRACT: [string, string, keyof MonthSaved][] = [
  ["Came in", "In", "in"],
  ["Spent", "Spent", "out"],
  ["Kept", "Kept", "kept"],
  ["moomoo", "moomoo", "invest"],
  ["In UOB", "In UOB", "left"],
];

const SHORT: Record<string, string> = { holiday: "Holiday", family: "Family", vacuum: "Vacuum", washer: "Washer" };

export function Book({ p }: { p: Plan }) {
  const narrow = useNarrow();
  const ref = useRef<HTMLDivElement>(null);
  const lw = useMemo(() => wear("savings:left"), []);
  const rw = useMemo(() => wear("savings:right"), []);
  const kept = p.months.filter((m) => m.full);
  const pots = [...setAsides(p), ...goals(p)];
  const avg = (k: keyof MonthSaved) => Math.round(kept.reduce((a, m) => a + (m[k] as number), 0) / Math.max(1, kept.length));

  // The one moment: a fund that fills is ruled off, the double rule drawn across.
  useLayoutEffect(() => {
    if (reduced() || !ref.current) return;
    const els = ref.current.querySelectorAll(".dbl.draw");
    const t = gsap.fromTo(els, { clipPath: "inset(-3px 100% -3px 0)" }, { clipPath: "inset(-3px 0% -3px 0)", duration: 0.45, ease: "power2.inOut", stagger: 0.18, delay: 0.3 });
    return () => {
      t.progress(1).kill();
    };
  }, [p.settings.start]);

  const hand = (m: PlanMonth): Hand => (m.projected ? "pencil" : "ink");
  const after = (x: PotState, i: number) => x.kind === "goal" && (p.schedule[i - 1]?.balance[x.key] ?? 0) >= x.target;

  return (
    <div className={`sv-book ${narrow ? "is-narrow" : ""}`} ref={ref}>
      <div className="book">
        <span className="corner tl" />
        <span className="corner tr" />
        <span className="corner bl" />
        <span className="corner br" />

        <section className="page left" style={lw}>
          <header className="page-head">
            <h2>Savings</h2>
            <div className="page-sub">
              <Printed>Abstract, by the month</Printed>
            </div>
          </header>
          <div className="heads ab">
            <span className="h-margin" />
            <span className="h-date">
              <Printed>{narrow ? "Mo." : "Month"}</Printed>
            </span>
            {ABSTRACT.map(([long, short, k]) => (
              <span key={k} className="h-col">
                <Printed>{narrow ? short : long}</Printed>
              </span>
            ))}
          </div>
          {kept.map((m) => (
            <div key={m.month} className="line ab">
              <span className="margin" />
              <span className="date">{mon(m.month)}</span>
              {ABSTRACT.map(([, , k]) => {
                const v = m[k] as number;
                return (
                  <span key={k} className="cell">
                    <W cents={v} hand={v < 0 ? "red" : "ink"} />
                  </span>
                );
              })}
            </div>
          ))}
          {kept.length > 0 && (
            <div className="line ab foot">
              <span className="margin" />
              <span className="date">
                <Printed>Avg.</Printed>
              </span>
              {ABSTRACT.map(([, , k]) => (
                <span key={k} className="cell total">
                  <W cents={avg(k)} hand={avg(k) < 0 ? "red" : "ink"} />
                  <span className="dbl" />
                </span>
              ))}
            </div>
          )}
          <div className="line blank" />
          {p.balance && (
            <>
              <div className="heads bank">
                <span className="h-margin" />
                <span className="h-part">
                  <Printed>UOB account, {dayMon(p.balance.asOf)}</Printed>
                </span>
                <span className="h-col">
                  <Printed>Amount</Printed>
                </span>
              </div>
              {(
                [
                  ["Balance", p.balance.amount, ""],
                  ["Set aside", p.balance.setAside, setAsides(p).map((x) => x.name).join(", ")],
                  ["Saving for", p.balance.goals, goals(p).map((x) => x.name).join(", ")],
                ] as [string, number, string][]
              ).map(([name, v, of]) => (
                <div key={name} className="line bank">
                  <span className="margin" />
                  <span className="part">
                    <span className="name">{name}</span>
                    {of && !narrow && <span className="of">{of}</span>}
                  </span>
                  <span className="cell">
                    <W cents={v} hand="ink" />
                  </span>
                </div>
              ))}
              <div className="line bank foot">
                <span className="margin" />
                <span className="part">
                  <span className="name">Not set aside</span>
                </span>
                <span className="cell total">
                  <W cents={p.balance.rest} hand={p.balance.rest < 0 ? "red" : "ink"} />
                  <span className="dbl" />
                </span>
              </div>
            </>
          )}
          <div className="filler" />
          <footer className="key">
            <span>
              <span className="whole ink">1,234</span> <Printed>From statements</Printed>
            </span>
            <span>
              <span className="whole pencil">1,234</span> <Printed>At your pace</Printed>
            </span>
          </footer>
        </section>

        <section className="page right" style={rw}>
          <header className="page-head">
            <h2>Funds</h2>
            <div className="page-sub">
              <Printed>From {monthOf(p.settings.start)}</Printed> <span className="yr">{p.settings.start.slice(0, 4)}</span>
            </div>
          </header>
          <div className="heads funds">
            <span className="h-margin" />
            <span className="h-date">
              <Printed>{narrow ? "Mo." : "Month"}</Printed>
            </span>
            {pots.map((x, i) => (
              <span key={x.key} className={`h-col written ${i === setAsides(p).length ? "split" : ""}`}>
                <span className="hand">{narrow ? (SHORT[x.key] ?? x.name) : x.name}</span>
              </span>
            ))}
            <span className="h-col">
              <Printed>Left over</Printed>
            </span>
          </div>
          <div className="line funds want">
            <span className="margin" />
            <span className="date">
              <Printed>{narrow ? "Want" : "Wanted"}</Printed>
            </span>
            {pots.map((x, i) => (
              <span key={x.key} className={`cell ${i === setAsides(p).length ? "split" : ""}`}>
                <W cents={x.target} hand="ink" />
              </span>
            ))}
            <span className="cell" />
          </div>
          <div className="line funds want by">
            <span className="margin" />
            <span className="date">
              <Printed>By</Printed>
            </span>
            {pots.map((x, i) => (
              <span key={x.key} className={`cell word ${i === setAsides(p).length ? "split" : ""}`}>
                {x.due ? <span className="hand-word ink">{narrow ? mon(x.due) : monthOf(x.due)}</span> : <Printed>{i === setAsides(p).length ? "first" : "then"}</Printed>}
              </span>
            ))}
            <span className="cell" />
          </div>
          {p.schedule.map((m, i) => (
            <div key={m.month} className={`line funds month ${m.projected ? "proj" : ""} ${p.schedule[i - 1] && !p.schedule[i - 1]!.projected && m.projected ? "first-proj" : ""}`}>
              <span className="margin" />
              <span className={`date ${hand(m)}`}>
                <span className="mo">{mon(m.month)}</span>
                {(i === 0 || m.month.endsWith("-01")) && <span className="y">{m.month.slice(0, 4)}</span>}
              </span>
              {pots.map((x, j) => {
                const split = j === setAsides(p).length ? "split" : "";
                if (after(x, i)) return <span key={x.key} className={`cell done ${split}`} />;
                const v = m.balance[x.key] ?? 0;
                const put = m.put[x.key] ?? 0;
                const full = x.full === m.month;
                const due = x.due === m.month;
                const short = due && v < x.target;
                return (
                  <span key={x.key} className={`cell two ${split}`}>
                    <span className="l1">{put > 0 ? <W cents={put} hand={hand(m)} /> : <span className={`nil ${hand(m)}`}>–</span>}</span>
                    <span className="l2">
                      {full ? (
                        <span className={`hand-word ${hand(m)}`}>Full</span>
                      ) : short ? (
                        <span className="hand-word red">short {fig(x.target - v)}</span>
                      ) : (
                        v > 0 && <W cents={v} hand={hand(m)} sub />
                      )}
                    </span>
                    {(full || due) && <span className={`dbl ${m.projected ? "pencil" : ""} draw`} />}
                  </span>
                );
              })}
              <span className="cell two">
                <span className="l1">{m.rest > 0 ? <W cents={m.rest} hand={hand(m)} /> : <span className={`nil ${hand(m)}`}>–</span>}</span>
                <span className="l2" />
              </span>
            </div>
          ))}
          <div className="filler" />
        </section>
      </div>
    </div>
  );
}
