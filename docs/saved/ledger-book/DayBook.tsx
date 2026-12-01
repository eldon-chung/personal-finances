// The day book: what's waiting to be posted, by payee. Claude's guess is pencilled in the column
// it would go to; one tap inks the payee's lines there. A payee that's more than one thing is
// posted line by line. Posted lines stay on the page, ticked, as a day book keeps them.

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Category, Ledger, SortPayee } from "../../data.ts";
import { dayDate, monthName } from "../../format.ts";
import { Fig, Printed, Tick, head, markFresh, strike } from "./parts.tsx";

export function DayBook({ ledger, narrow, onBalanced }: { ledger: Ledger; narrow: boolean; onBalanced: () => void }) {
  const cats = ledger.categories;
  // The page as it was opened: posted payees keep their place.
  const [order] = useState<SortPayee[]>(() => ledger.queue);
  const [asked, setAsked] = useState<string | null>(null);
  const [split, setSplit] = useState<Set<string>>(() => new Set(ledger.queue.filter((p) => p.mixed).map((p) => p.key)));
  const live = useMemo(() => new Map(ledger.queue.map((p) => [p.key, p])), [ledger.queue]);
  // Lines unposted again elsewhere (a month's folio) join their payee, or the foot of the page.
  const rows = useMemo(() => {
    const known = new Set(order.map((p) => p.key));
    const merged = order.map((p) => {
      const l = live.get(p.key);
      if (!l) return p;
      const ids = new Set(p.charges.map((c) => c.id));
      const extra = l.charges.filter((c) => !ids.has(c.id));
      return extra.length ? { ...p, charges: [...p.charges, ...extra].sort((a, b) => (a.date < b.date ? -1 : 1)), n: p.n + extra.length } : p;
    });
    return [...merged, ...ledger.queue.filter((p) => !known.has(p.key))];
  }, [order, live, ledger.queue]);
  const catOf = (id: number) => ledger.txn(id)?.category ?? null;

  const waiting = ledger.queue.reduce((a, p) => a + p.n, 0);
  const total = ledger.queue.reduce((a, p) => a + p.total, 0);

  /** The abstract's figures that change re-ink too: where the money went. */
  const touched = (dates: string[], cat: string) => markFresh(...[...new Set(dates.map((d) => d.slice(0, 7)))].flatMap((m) => [`ab:${m}:${cat}`, `ab:${m}:unposted`]));
  const postPayee = (p: SortPayee, cat: string) => {
    const ids = p.charges.filter((c) => !catOf(c.id)).map((c) => c.id);
    touched(p.charges.map((c) => c.date), cat);
    if (ids.length === 0) {
      // Already posted: moved to another column.
      for (const c of p.charges) ledger.sortCharge(c.id, cat);
      markFresh(`p:${p.key}:${cat}`);
      return;
    }
    markFresh(`p:${p.key}:${cat}`, `t:p:${p.key}`);
    ledger.sortPayee(p.key, cat);
  };
  const postCharge = (id: number, cat: string) => {
    const d = ledger.txn(id)?.date;
    if (d) touched([d], cat);
    markFresh(`c:${id}:${cat}`, `t:c:${id}`);
    ledger.sortCharge(id, cat);
  };
  const asPencilled = (p: SortPayee) => {
    ledger.setMixed(p.key, true);
    setSplit((s) => new Set(s).add(p.key));
    for (const c of p.charges) if (!catOf(c.id) && c.guess) postCharge(c.id, c.guess);
  };
  const oneByOne = (p: SortPayee, on: boolean) => {
    ledger.setMixed(p.key, on);
    setSplit((s) => {
      const n = new Set(s);
      if (on) n.add(p.key);
      else n.delete(p.key);
      return n;
    });
  };

  // The day book ruled off when the last line is posted.
  const was = useRef(waiting);
  useLayoutEffect(() => {
    if (was.current > 0 && waiting === 0) onBalanced();
    was.current = waiting;
  }, [waiting, onBalanced]);

  return (
    <div className="daybook">
      <header className="page-head">
        <h2>Day Book</h2>
        <div className="page-sub">
          {waiting > 0 ? (
            <>
              <Printed>Unposted</Printed> <span className="ink">{ledger.queue.length}</span> <Printed>payees</Printed> · <span className="ink">{waiting}</span> <Printed>lines</Printed> · <span className="ink">${(total / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </>
          ) : (
            <span className="ink">Nothing unposted.</span>
          )}
        </div>
      </header>
      <Heads cats={cats} narrow={narrow} first={narrow ? "" : "Particulars"} />
      <div className="lines">
        {rows.map((p) => {
          const lp = live.get(p.key);
          const isSplit = split.has(p.key);
          return isSplit ? (
            <SplitPayee key={p.key} p={p} live={lp} cats={cats} narrow={narrow} catOf={catOf} onPost={postCharge} onUndo={(id) => ledger.unsort([id])} onWhole={() => oneByOne(p, false)} onPencil={() => asPencilled(p)} />
          ) : (
            <PayeeLine key={p.key} p={p} live={lp} cats={cats} narrow={narrow} catOf={catOf} asked={asked === p.key} onAsk={() => setAsked(asked === p.key ? null : p.key)} onPost={(c) => postPayee(p, c)} onUndo={() => ledger.unsort(p.charges.map((c) => c.id))} onSplit={() => oneByOne(p, true)} onPencil={() => asPencilled(p)} />
          );
        })}
      </div>
    </div>
  );
}

/** The printed column heads, kept in view as the page scrolls. */
export function Heads({ cats, narrow, first }: { cats: Category[]; narrow: boolean; first: string }) {
  return (
    <div className={`heads ${narrow ? "narrow" : ""}`}>
      <span className="h-margin" />
      <span className="h-date">
        <Printed>Date</Printed>
      </span>
      {!narrow && (
        <span className="h-part">
          <Printed>{first}</Printed>
        </span>
      )}
      {cats.map((c) => (
        <span key={c.key} className={`h-col ${c.capped ? "capped" : ""}`}>
          <Printed>{head(c.key, c.name, narrow)}</Printed>
        </span>
      ))}
    </div>
  );
}

function period(p: SortPayee) {
  const a = p.first.slice(0, 7), b = p.last.slice(0, 7);
  if (p.n === 1) return dayDate(p.first, false);
  return a === b ? monthName(a, true) : `${monthName(a, true)}–${monthName(b, true)}`;
}

/** Claude's guesses for a payee, summed by the column each charge would go to. */
function pencilled(p: SortPayee) {
  const m = new Map<string, number>();
  for (const c of p.charges) if (c.guess) m.set(c.guess, (m.get(c.guess) ?? 0) + (c.amount ?? 0));
  return m;
}

function PayeeLine(props: {
  p: SortPayee;
  live: SortPayee | undefined;
  cats: Category[];
  narrow: boolean;
  catOf: (id: number) => string | null;
  onPost: (cat: string) => void;
  onUndo: () => void;
  onSplit: () => void;
  onPencil: () => void;
  asked: boolean;
  onAsk: () => void;
}) {
  const { p, live, cats, narrow, catOf } = props;
  const posted = !live;
  // Where its money sits now: inked in one column once posted, else pencilled by Claude's guesses.
  const inked = new Map<string, number>();
  if (posted) for (const c of p.charges) {
    const k = catOf(c.id);
    if (k) inked.set(k, (inked.get(k) ?? 0) + (c.amount ?? 0));
  }
  const pencil = posted ? new Map<string, number>() : pencilled(live!);
  const several = !posted && pencil.size > 1;
  const multi = p.n > 1;
  return (
    <div className={`line payee ${posted ? "posted" : ""} ${several ? "two" : ""} ${props.asked ? "asked" : ""}`}>
      <span className="margin">{posted && <Tick id={`p:${p.key}`} />}</span>
      <span className="date">{period(p)}</span>
      <span className="part" onClick={props.onAsk}>
        <span className="name" title={p.name}>{p.name}</span>
        {multi && <span className="count">{p.n}</span>}
        {narrow && <span className="period">{period(p)}</span>}
        {!posted && multi && (
          <span className="acts">
            {several && (
              <button type="button" className="act" onClick={props.onPencil}>
                as pencilled
              </button>
            )}
            <button type="button" className="act" onClick={props.onSplit}>
              one by one
            </button>
          </span>
        )}
      </span>
      {cats.map((c) => {
        const ink = inked.get(c.key);
        const pen = pencil.get(c.key);
        return (
          <button
            type="button"
            key={c.key}
            className={`cell ${ink != null ? "has-ink" : pen != null ? "has-pencil" : ""}`}
            aria-label={`${p.name}: ${c.name}`}
            onClick={(e) => {
              if (ink != null) strike(e.currentTarget, props.onUndo);
              else props.onPost(c.key);
            }}
          >
            {ink != null ? <Fig cents={ink} hand="ink" id={`p:${p.key}:${c.key}`} /> : pen != null ? <Fig cents={pen} hand="pencil" /> : null}
          </button>
        );
      })}
      {narrow && <span className="rowrule" />}
    </div>
  );
}

function SplitPayee(props: {
  p: SortPayee;
  live: SortPayee | undefined;
  cats: Category[];
  narrow: boolean;
  catOf: (id: number) => string | null;
  onPost: (id: number, cat: string) => void;
  onUndo: (id: number) => void;
  onWhole: () => void;
  onPencil: () => void;
}) {
  const { p, live, cats, catOf } = props;
  const left = live?.n ?? 0;
  const guessed = live ? live.charges.filter((c) => c.guess).length : 0;
  let prev = "";
  return (
    <div className="split">
      <div className="line payee split-head">
        <span className="margin">{!live && <Tick id={`p:${p.key}`} />}</span>
        <span className="date">{period(p)}</span>
        <span className="part">
          <span className="name" title={p.name}>{p.name}</span>
          <span className="count">{left ? `${left} of ${p.n}` : p.n}</span>
          {live && (
            <span className="acts">
              {guessed > 0 && (
                <button type="button" className="act" onClick={props.onPencil}>
                  as pencilled
                </button>
              )}
              <button type="button" className="act" onClick={props.onWhole}>
                as one
              </button>
            </span>
          )}
        </span>
      </div>
      {p.charges.map((c) => {
        const k = catOf(c.id);
        const same = c.date === prev;
        prev = c.date;
        return (
          <div key={c.id} className={`line charge ${k ? "posted" : ""}`}>
            <span className="margin">{k && <Tick id={`c:${c.id}`} />}</span>
            <span className="date">{same ? <span className="ditto">〃</span> : dayDate(c.date, false)}</span>
            <span className="part">
              <span className="ditto">〃</span>
            </span>
            {cats.map((cat) => {
              const ink = k === cat.key;
              const pen = !k && c.guess === cat.key;
              return (
                <button
                  type="button"
                  key={cat.key}
                  className={`cell ${ink ? "has-ink" : pen ? "has-pencil" : ""}`}
                  aria-label={`${dayDate(c.date)}: ${cat.name}`}
                  onClick={(e) => {
                    if (ink) strike(e.currentTarget, () => props.onUndo(c.id));
                    else props.onPost(c.id, cat.key);
                  }}
                >
                  {ink ? <Fig cents={c.amount ?? 0} hand="ink" id={`c:${c.id}:${cat.key}`} /> : pen ? <Fig cents={c.amount ?? 0} hand="pencil" /> : null}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
