// A month's folio: every charge of the month in its column, inked or still in pencil, with the
// columns totalled at the foot. A charge can be moved to another column, or posted, from here.

import { useState } from "react";
import type { Ledger, Txn } from "../../data.ts";
import { dayDate, monthName } from "../../format.ts";
import { Fig, Printed, Tick, head, markFresh, strike } from "./parts.tsx";
import { Heads } from "./DayBook.tsx";

const ACCOUNT: Record<string, string> = { bank: "bank", wallet: "PayLah", cash: "cash" };

export function Folio({ ledger, month, narrow }: { ledger: Ledger; month: string; narrow: boolean }) {
  const txns = ledger.monthTxns(month).slice().reverse();
  const m = ledger.months.find((x) => x.month === month);
  const closed = month < ledger.thisMonth && m?.unsorted.n === 0;
  const [picking, setPicking] = useState<number | null>(null);
  const post = (t: Txn, cat: string) => {
    markFresh(`f:${t.id}:${cat}`, `t:f:${t.id}`, `ab:${month}:${cat}`);
    ledger.sortCharge(t.id, cat);
    setPicking(null);
  };
  let prev = "";
  return (
    <div className="folio">
      <header className="page-head">
        <h2>
          {monthName(month)} <span className="yr">{month.slice(0, 4)}</span>
        </h2>
        <div className="page-sub">
          <span className="ink">{txns.length}</span> <Printed>entries</Printed>
          {m && m.unsorted.n > 0 && (
            <>
              {" "}· <span className="pencil-word">{m.unsorted.n}</span> <Printed>in pencil</Printed>
            </>
          )}
        </div>
      </header>
      {narrow ? (
        <div className="heads cashheads">
          <span className="h-margin" />
          <span className="h-date">
            <Printed>Date</Printed>
          </span>
          <span className="h-part">
            <Printed>Particulars</Printed>
          </span>
          <span className="h-col">
            <Printed>Col.</Printed>
          </span>
          <span className="h-col">
            <Printed>Amount</Printed>
          </span>
        </div>
      ) : (
        <Heads cats={ledger.categories} narrow={narrow} first="Particulars" />
      )}
      <div className="lines">
        {txns.map((t) => {
          const same = t.date === prev;
          prev = t.date;
          const spent = -(t.amount ?? 0);
          const where = t.category ?? t.guess;
          const hand = t.category ? "ink" : "pencil";
          const acct = ACCOUNT[t.account];
          if (narrow)
            return (
              <div key={t.id} className={`fline ${picking === t.id ? "picking" : ""}`}>
                <button type="button" className="line cash" onClick={() => setPicking(picking === t.id ? null : t.id)}>
                  <span className="margin">{t.category && <Tick id={`f:${t.id}`} />}</span>
                  <span className="date">{same ? <span className="ditto">〃</span> : dayDate(t.date, false)}</span>
                  <span className="part">
                    <span className="name">{t.name}</span>
                    {acct && <Printed className="acct-mark">{acct}</Printed>}
                  </span>
                  <span className={`colname ${hand}`}>{where ? head(where, where, true) : ""}</span>
                  <span className="cell amt">{t.amount != null ? <Fig cents={spent} hand={hand} id={`f:${t.id}:${t.category}`} /> : null}</span>
                </button>
                {picking === t.id && (
                  <div className="line pick">
                    <span className="margin" />
                    <span className="date" />
                    {ledger.categories.map((c) => (
                      <button type="button" key={c.key} className={`cell ${where === c.key ? (t.category ? "has-ink" : "has-pencil") : ""}`} onClick={() => post(t, c.key)}>
                        <span className={`pickname ${where === c.key ? hand : ""}`}>{head(c.key, c.name, true)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          return (
            <div key={t.id} className={`line charge ${t.category ? "posted" : ""}`}>
              <span className="margin">{t.category && <Tick id={`f:${t.id}`} />}</span>
              <span className="date">{same ? <span className="ditto">〃</span> : dayDate(t.date, false)}</span>
              <span className="part">
                <span className="name">{t.name}</span>
                {acct && <Printed className="acct-mark">{acct}</Printed>}
                {!where && t.amount != null && <Fig cents={spent} hand="pencil" />}
              </span>
              {ledger.categories.map((c) => {
                const here = where === c.key;
                return (
                  <button
                    type="button"
                    key={c.key}
                    className={`cell ${here ? (t.category ? "has-ink" : "has-pencil") : ""}`}
                    aria-label={`${t.name}: ${c.name}`}
                    onClick={(e) => {
                      if (here && t.category) strike(e.currentTarget, () => ledger.unsort([t.id]));
                      else post(t, c.key);
                    }}
                  >
                    {here && t.amount != null ? <Fig cents={spent} hand={hand} id={`f:${t.id}:${c.key}`} /> : null}
                  </button>
                );
              })}
            </div>
          );
        })}
        {!narrow && m && (
          <div className="line foot">
            <span className="margin" />
            <span className="date" />
            <span className="part">
              <Printed>Total</Printed>
            </span>
            {m.spending.map((s) => (
              <span key={s.category} className="cell num">
                {s.spent ? <Fig cents={s.spent} hand={s.cap != null && s.spent > s.cap ? "red" : "ink"} /> : null}
                {closed && <span className="dbl" />}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
