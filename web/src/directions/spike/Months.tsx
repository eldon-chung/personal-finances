// Each month is a till receipt lying on the desk: the three capped categories, then the others
// in lighter print, what's still unsorted, the total. Old ones have yellowed and faded. Picking
// one puts its receipts on the spindles and unrolls it to every charge.

import type { Category, Ledger, Month, Txn } from "../../data.ts";
import { dayDate, figure, monthName } from "../../format.ts";
import { Dash, Paper, Row } from "./Paper.tsx";

const SHORT: Record<string, string> = { food: "FOOD", groceries: "GROC", discretionary: "DISC", transport: "TRNS", fixed: "FIXD", health: "HLTH", tax: "TAX" };

export function monthsOld(month: string, now: string): number {
  const [y1, m1] = month.split("-").map(Number) as [number, number];
  const [y2, m2] = now.split("-").map(Number) as [number, number];
  return (y2 - y1) * 12 + (m2 - m1);
}

export function Months({ ledger, selected, open, onPick }: { ledger: Ledger; selected: string; open: string | null; onPick: (m: string) => void }) {
  const months = [...ledger.months].reverse();
  return (
    <div className="sp-months">
      {months.map((m) => (
        <MonthSlip key={m.month} m={m} cats={ledger.categories} age={Math.min(1, monthsOld(m.month, ledger.thisMonth) / 4)} now={m.month === ledger.thisMonth} selected={m.month === selected} open={m.month === open} txns={m.month === open ? ledger.monthTxns(m.month) : []} onPick={() => onPick(m.month)} />
      ))}
    </div>
  );
}

function MonthSlip({ m, cats, age, now, selected, open, txns, onPick }: { m: Month; cats: Category[]; age: number; now: boolean; selected: boolean; open: boolean; txns: Txn[]; onPick: () => void }) {
  const capped = m.spending.filter((s) => s.capped);
  const others = m.spending.filter((s) => !s.capped);
  return (
    <Paper seed={"month:" + m.month} age={age} className={`sp-receipt sp-month ${selected ? "sp-month--sel" : ""} ${open ? "sp-month--open" : ""}`} teeth={30}>
      <button type="button" className="sp-month-hit" onClick={onPick} aria-expanded={open}>
        <div className="sp-big sp-center">{monthName(m.month).toUpperCase()}</div>
        <div className="sp-center sp-faint">{now ? "SO FAR" : m.month.slice(0, 4)}</div>
        <Dash />
        {capped.map((s) => {
          const over = s.cap != null && s.spent > s.cap;
          return (
            <Row
              key={s.category}
              className={over ? "sp-redline" : ""}
              l={
                <>
                  <span className="sp-wide">{s.name.toUpperCase()}</span>
                  <span className="sp-narrow">{SHORT[s.category] ?? s.name.toUpperCase()}</span>
                </>
              }
              r={(over ? "*" : "") + figure(s.spent)}
            />
          );
        })}
        {others.map((s) => (
          <Row
            key={s.category}
            className="sp-faint"
            l={
              <>
                <span className="sp-wide">{s.name.toUpperCase()}</span>
                <span className="sp-narrow">{SHORT[s.category] ?? s.name.toUpperCase()}</span>
              </>
            }
            r={figure(s.spent)}
          />
        ))}
        <Dash />
        {m.unsorted.n > 0 && (
          <>
            <Row l="UNSORTED" r={figure(m.unsorted.spent)} />
            <Row className="sp-faint" l={`${m.unsorted.n} IN TRAY`} />
          </>
        )}
        <Dash double />
        <Row className="sp-total" l="TOTAL" r={figure(m.total)} />
      </button>
      {open && (
        <div className="sp-roll">
          <Dash />
          {txns.length === 0 && <div className="sp-center sp-faint">NOTHING YET</div>}
          {txns.map((t) => (
            <div key={t.id} className={`sp-line ${t.category ? "" : "sp-faint"}`}>
              <span className="sp-d">{dayDate(t.date, false).toUpperCase()}</span>
              <span className="sp-n">{t.name.toUpperCase()}</span>
              <span className="sp-a">{t.amount == null ? t.foreign_currency : figure(-t.amount)}</span>
              <span className="sp-c">{t.category ? (SHORT[t.category] ?? "") : t.guess ? (SHORT[t.guess] ?? "").toLowerCase() + "?" : "?"}</span>
            </div>
          ))}
          <Dash double />
          <div className="sp-center sp-faint">{cats.length ? `${txns.length} LINES` : ""}</div>
        </div>
      )}
    </Paper>
  );
}
