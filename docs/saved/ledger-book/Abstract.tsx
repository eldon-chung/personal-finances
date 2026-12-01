// The abstract: each account (category) a row, each month a column, the budget in red ink at the
// head. A month is ruled off with a double line once nothing in it is unposted; this month stays
// open. Over a budget is written in red.

import { gsap } from "gsap";
import { useLayoutEffect, useRef, useState } from "react";
import type { Category, Ledger } from "../../data.ts";
import { monthName } from "../../format.ts";
import { Printed, Whole, head, markFresh, reduced, whole } from "./parts.tsx";

export function Abstract({ ledger, narrow, open, onOpen, balancedAt }: { ledger: Ledger; narrow: boolean; open: string | null; onOpen: (m: string | null) => void; balancedAt: number }) {
  const shown = ledger.months.slice(0, narrow ? 4 : 5).reverse();
  const now = ledger.thisMonth;
  const cur = ledger.months.find((m) => m.month === now);
  const capped = ledger.categories.filter((c) => c.capped);
  const others = ledger.categories.filter((c) => !c.capped);
  const closed = (m: string) => m < now && (ledger.months.find((x) => x.month === m)?.unsorted.n ?? 1) === 0;
  const year = now.slice(0, 4);

  // A month that has just had its last line posted is ruled off; when the day book empties, all of them.
  const box = useRef<HTMLDivElement>(null);
  const prev = useRef<Record<string, number>>({});
  useLayoutEffect(() => {
    const before = prev.current;
    const drawn: Element[] = [];
    for (const m of shown) {
      const n = m.unsorted.n;
      if ((before[m.month] ?? 0) > 0 && n === 0 && m.month < now) {
        const el = box.current?.querySelector(`[data-dbl="${m.month}"]`);
        if (el) drawn.push(el);
      }
    }
    prev.current = Object.fromEntries(shown.map((m) => [m.month, m.unsorted.n]));
    if (!drawn.length || reduced() || balancedAt) return;
    gsap.fromTo(drawn, { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: "power2.inOut", stagger: 0.12 });
  });
  useLayoutEffect(() => {
    if (!balancedAt || reduced() || !box.current) return;
    const all = box.current.querySelectorAll("[data-dbl]");
    gsap.fromTo(all, { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power2.inOut", stagger: 0.16, delay: 0.2 });
  }, [balancedAt]);

  const spentIn = (month: string, cat: string) => ledger.months.find((m) => m.month === month)?.spending.find((s) => s.category === cat)?.spent ?? 0;
  const waitIn = (month: string, cat: string) => ledger.months.find((m) => m.month === month)?.waiting[cat] ?? 0;

  const monthCell = (month: string, cat: Category, two: boolean) => {
    const spent = spentIn(month, cat.key);
    const cap = cat.capped ? ledger.caps[cat.key] ?? null : null;
    const over = cap != null && spent > cap;
    const wait = waitIn(month, cat.key);
    return (
      <span key={month} className={`cell num ${month === now ? "now" : ""} ${month === open ? "open" : ""}`}>
        <span className="l1">{spent ? <Whole cents={spent} hand={over ? "red" : "ink"} id={`ab:${month}:${cat.key}`} /> : <span className="nil">—</span>}</span>
        {two && <span className="l2">{wait > 0 ? <span className="whole pencil hint">+{whole(wait)}</span> : null}</span>}
      </span>
    );
  };

  return (
    <div className="abstract" ref={box} style={{ ["--n" as string]: shown.length }}>
      <header className="page-head">
        <h2>Abstract</h2>
        <div className="page-sub">
          <span className="ink">{year}</span>
        </div>
      </header>
      <div className="heads ab">
        <span className="h-acct">
          <Printed>Account</Printed>
        </span>
        <span className="h-col budget">
          <Printed className="red">Budget</Printed>
        </span>
        {shown.map((m) => (
          <button type="button" key={m.month} className={`h-col month ${m.month === now ? "now" : ""} ${m.month === open ? "open" : ""}`} onClick={() => onOpen(m.month === open ? null : m.month)}>
            <Printed>{monthName(m.month, true)}</Printed>
          </button>
        ))}
        <span className="h-col left">
          <Printed>Left</Printed>
        </span>
      </div>
      {capped.map((c) => {
        const cap = ledger.caps[c.key] ?? null;
        const spent = cur ? spentIn(cur.month, c.key) : 0;
        const left = cap == null ? null : cap - spent;
        return (
          <div key={c.key} className="line ab capped tall">
            <span className="acct">{narrow ? head(c.key, c.name, false) : c.name}</span>
            <Budget ledger={ledger} cat={c} />
            {shown.map((m) => monthCell(m.month, c, true))}
            <span className="cell num leftc">
              <span className="l1">{left == null ? null : <Whole cents={left} hand={left < 0 ? "red" : "ink"} paren={left < 0} id={`left:${c.key}:${cap}`} />}</span>
              <span className="l2" />
            </span>
          </div>
        );
      })}
      {others.map((c, i) => (
        <div key={c.key} className={`line ab other ${i === 0 ? "first" : ""}`}>
          <span className="acct">{c.name}</span>
          <span className="cell budget" />
          {shown.map((m) => monthCell(m.month, c, false))}
          <span className="cell leftc" />
        </div>
      ))}
      <div className="line ab unposted">
        <span className="acct pencil-word">Unposted</span>
        <span className="cell budget" />
        {shown.map((m) => (
          <span key={m.month} className="cell num">
            <span className="l1">{m.unsorted.spent ? <Whole cents={m.unsorted.spent} hand="pencil" /> : null}</span>
          </span>
        ))}
        <span className="cell leftc" />
      </div>
      <div className="line ab total">
        <span className="acct">
          <Printed>Total</Printed>
        </span>
        <span className="cell num budget">
          <span className="l1">{capped.some((c) => ledger.caps[c.key] != null) ? <Whole cents={capped.reduce((a, c) => a + (ledger.caps[c.key] ?? 0), 0)} hand="red" /> : null}</span>
        </span>
        {shown.map((m) => (
          <span key={m.month} className="cell num">
            <span className="l1">
              <Whole cents={m.total} hand="ink" />
            </span>
            {closed(m.month) && <span className="dbl" data-dbl={m.month} />}
          </span>
        ))}
        <span className="cell leftc" />
      </div>
    </div>
  );
}

/** The budget, in red ink: pencilled at the suggested start until he writes his own. */
function Budget({ ledger, cat }: { ledger: Ledger; cat: Category }) {
  const cap = ledger.caps[cat.key] ?? null;
  const sug = ledger.suggestedCap(cat.key);
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState("");
  const begin = () => {
    const v = cap ?? sug;
    setVal(v == null ? "" : String(Math.round(v / 100)));
    setEditing(true);
  };
  const commit = () => {
    setEditing(false);
    const t = val.trim().replace(/[$,\s]/g, "");
    if (t === "") return ledger.setCap(cat.key, null);
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) return;
    const cents = Math.round(n * 100);
    if (cents === cap) return;
    markFresh(`cap:${cat.key}:${cents}`);
    ledger.setCap(cat.key, cents);
  };
  return (
    <span className="cell num budget">
      <span className="l1">
        {editing ? (
          <input
            className="pen"
            inputMode="decimal"
            autoFocus
            aria-label={`${cat.name} budget`}
            value={val}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setVal(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setEditing(false);
            }}
          />
        ) : (
          <button type="button" className="write" onClick={begin} aria-label={`${cat.name} budget`}>
            {cap != null ? <Whole cents={cap} hand="red" id={`cap:${cat.key}:${cap}`} /> : sug != null ? <Whole cents={sug} hand="pencil" /> : <span className="nil">—</span>}
          </button>
        )}
      </span>
      <span className="l2">{cap == null && sug != null && !editing ? <span className="avg">avg.</span> : null}</span>
    </span>
  );
}
