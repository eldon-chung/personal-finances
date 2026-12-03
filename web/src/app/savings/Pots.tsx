// The pots, set on the page: each one's name, what's wanted, and for a set-aside the month it's
// needed every year; the goals in the order they fill. A change is saved on leaving the field,
// as the limits are. Removing takes two taps, as removing an entry does.

import "./savings.css";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Field } from "../Limits.tsx";
import { goals, MONTHS, setAsides, type Plan, type PotActions, type PotKind, type PotState } from "./plan.ts";

const monthOfYear = (x: PotState) => (x.due ? Number(x.due.slice(5, 7)) : 6);

function Name({ value, onSet }: { value: string; onSet: (name: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <input
      className="sv-name"
      aria-label="Name"
      maxLength={40}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => (text.trim() && text.trim() !== value ? onSet(text.trim()) : setText(value))}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setText(value);
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

function MonthPick({ value, onSet }: { value: number; onSet: (m: number) => void }) {
  return (
    <select className="sv-month" aria-label="Needed by" value={value} onChange={(e) => onSet(Number(e.target.value))}>
      {MONTHS.map((m, i) => (
        <option key={m} value={i + 1}>
          {m}
        </option>
      ))}
    </select>
  );
}

function Remove({ onRemove }: { onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <button className={"bs-link bs-rx" + (sure ? " bs-sure" : "")} onClick={() => (sure ? onRemove() : setSure(true))} onBlur={() => setSure(false)}>
      {sure ? "Sure?" : "Remove"}
    </button>
  );
}

function Row({ x, first, act }: { x: PotState; first: boolean; act: PotActions }) {
  return (
    <div className="sv-edit-row">
      <Name value={x.name} onSet={(name) => act.change(x.key, { name })} />
      <Field label="Wanted" value={x.target} placeholder={null} required onSet={(v) => v != null && v !== x.target && act.change(x.key, { target: v })} />
      <span className="sv-edit-by">
        {x.kind === "set-aside" ? (
          <MonthPick value={monthOfYear(x)} onSet={(month) => act.change(x.key, { month })} />
        ) : first ? (
          <span className="sv-edit-first">First</span>
        ) : (
          <button className="bs-link" onClick={() => act.up(x.key)} title="Fill this one before the one above">
            ↑ Move up
          </button>
        )}
      </span>
      <span className="sv-edit-x">
        <Remove onRemove={() => act.remove(x.key)} />
      </span>
    </div>
  );
}

/** A new pot: its name and amount, and a set-aside's month. (typed: as if typed in, for the Guide.) */
function Adding({ kind, act, typed }: { kind: PotKind; act: PotActions; typed?: [string, string] }) {
  const [name, setName] = useState(typed?.[0] ?? "");
  const [amount, setAmount] = useState(typed?.[1] ?? "");
  const [month, setMonth] = useState(6);
  const dollars = Number(amount.replace(/[$,\s]/g, ""));
  const ready = !!name.trim() && !!amount.trim() && Number.isFinite(dollars) && dollars >= 0;
  const add = async () => {
    if (!ready) return;
    if (await act.add(kind, name.trim(), Math.round(dollars * 100), month)) {
      setName("");
      setAmount("");
    }
  };
  const enter = (e: KeyboardEvent) => e.key === "Enter" && void add();
  return (
    <div className="sv-edit-row sv-edit-add">
      <input className="sv-name" aria-label="Name" maxLength={40} placeholder={kind === "goal" ? "A new goal" : "A new set-aside"} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={enter} />
      <label className="bs-field">
        <span>$</span>
        <input inputMode="decimal" aria-label="Wanted" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={enter} />
      </label>
      <span className="sv-edit-by">{kind === "set-aside" ? <MonthPick value={month} onSet={setMonth} /> : <span className="sv-edit-first">Last</span>}</span>
      <span className="sv-edit-x">
        <button className="bs-link" disabled={!ready} onClick={() => void add()}>
          Add
        </button>
      </span>
    </div>
  );
}

/** only: one kind, and typed: a new one as if typed in (both for the Guide's shots). */
export function Pots({ p, act, only, typed }: { p: Plan; act: PotActions; only?: PotKind; typed?: [string, string] }) {
  const groups = (
    [
      ["set-aside", "Set aside", "Every year, filled first", "By", setAsides(p)],
      ["goal", "Saving for", "From what's left, in this order", "Order", goals(p)],
    ] as [PotKind, string, string, string, PotState[]][]
  ).filter(([kind]) => !only || kind === only);
  return (
    <section className="sv-pots">
      <header className="bs-head">
        <h2>Pots</h2>
        <span className="bs-head-fig">Changes are saved as you go</span>
      </header>
      {groups.map(([kind, name, note, by, xs]) => (
        <div key={kind} className="sv-edit">
          <div className="sv-edit-row sv-edit-head">
            <span>
              {name} <small>{note}</small>
            </span>
            <span className="r">Wanted</span>
            <span>{by}</span>
            <span />
          </div>
          {xs.map((x, i) => (
            <Row key={x.key} x={x} first={i === 0} act={act} />
          ))}
          <Adding kind={kind} act={act} typed={typed} />
        </div>
      ))}
    </section>
  );
}

/** For the Guide's shots: changes go nowhere. */
export const noActions: PotActions = { add: async () => false, change: () => {}, up: () => {}, remove: () => {} };
