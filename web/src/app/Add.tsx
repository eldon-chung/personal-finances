// The Ledger · adding a payment the texts don't cover (PayLah, cash), typed as on the bot:
// "12.50 chicken rice", "4.20 kopi cash". The day is typed in words; the category can wait.

import { useEffect, useRef, useState } from "react";
import type { Ledger } from "../data.ts";
import { today as todayOf } from "../clock.ts";
import { dayDate } from "../format.ts";
import { fig, readDay, readLine } from "./util.ts";

/** onAdded: the day and category of what was added, so the Register can show it. */
export function AddEntry({ l, focus, onAdded }: { l: Ledger; focus: number; onAdded?: (date: string, category: string | null) => void }) {
  const today = todayOf();
  const [line, setLine] = useState("");
  const [dayText, setDayText] = useState("");
  const [account, setAccount] = useState<"wallet" | "cash">("wallet");
  const [cat, setCat] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  // On a phone only the line shows until it's used, so the register isn't pushed a screen down.
  const [used, setUsed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // "Add" in the nav brings the line into view and focuses it.
  useEffect(() => {
    if (!focus) return;
    setUsed(true);
    box.current?.scrollIntoView({ block: "nearest" });
    input.current?.focus();
  }, [focus]);

  const parsed = readLine(line);
  const day = readDay(dayText, today);
  const ok = parsed && !("error" in parsed) ? parsed : null;
  const acct = ok?.account ?? account;
  const nameOf = (k: string | null) => l.categories.find((c) => c.key === k)?.name;

  async function add() {
    setTried(true);
    if (!ok || !day || busy) return;
    setBusy(true);
    try {
      await l.addEntry({ date: day, amount: ok.amount, payee: ok.payee, category: cat ?? undefined, account: acct });
      setSaid({ text: `Added ${ok.payee}, ${fig(ok.amount, true)}${cat ? ` · ${nameOf(cat)}` : ""}${day !== today ? ` · ${dayDate(day)}` : ""}` });
      onAdded?.(day, cat);
      setLine("");
      setCat(null);
      setTried(false);
      input.current?.focus();
    } catch (e) {
      setSaid({ text: (e as Error).message, bad: true });
    } finally {
      setBusy(false);
    }
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void add();
    }
  };

  // In the category cells, 1–7 pick and 0 leaves it unsorted.
  const onCatKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") return onEnter(e);
    if (e.key === "0") setCat(null);
    else if (/^[1-9]$/.test(e.key) && l.categories[Number(e.key) - 1]) setCat(l.categories[Number(e.key) - 1]!.key);
    else return;
    e.preventDefault();
  };

  const problem = tried && parsed && "error" in parsed ? parsed.error : tried && !parsed ? "How much? Try “12.50 chicken rice”." : null;

  return (
    <div className={"bs-add" + (used ? "" : " compact")} ref={box} id="add">
      <h3 className="bs-add-head">Add a payment</h3>
      <input
        ref={input}
        className="bs-add-line"
        value={line}
        placeholder="12.50 chicken rice"
        aria-label="Amount and what it was for"
        autoComplete="off"
        enterKeyHint="done"
        onFocus={() => setUsed(true)}
        onChange={(e) => {
          setLine(e.target.value);
          setSaid(null);
        }}
        onKeyDown={onEnter}
      />
      <div className="bs-add-row">
        <label className="bs-add-day">
          <span>Day</span>
          <input value={dayText} placeholder="today" aria-label="Day" autoComplete="off" onChange={(e) => setDayText(e.target.value)} onKeyDown={onEnter} />
          <small className={"num" + (day ? "" : " bad")}>{day ? dayDate(day) : "Try “fri” or “24 nov”"}</small>
        </label>
        <div className="bs-add-acct" role="radiogroup" aria-label="Paid by">
          {(["wallet", "cash"] as const).map((a) => (
            <button key={a} role="radio" aria-checked={acct === a} className={acct === a ? "on" : ""} onClick={() => setAccount(a)}>
              {a === "wallet" ? "PayLah" : "Cash"}
            </button>
          ))}
        </div>
      </div>
      <div className="bs-add-cats" role="radiogroup" aria-label="Category" onKeyDown={onCatKey}>
        {l.categories.map((c, i) => (
          <button key={c.key} role="radio" aria-checked={cat === c.key} className={"bs-choice" + (cat === c.key ? " picked" : "")} onClick={() => setCat(cat === c.key ? null : c.key)}>
            <kbd>{i + 1}</kbd>
            {c.name}
          </button>
        ))}
        <button role="radio" aria-checked={cat === null} className={"bs-choice bs-choice-un" + (cat === null ? " picked" : "")} onClick={() => setCat(null)}>
          <kbd>0</kbd>Later
        </button>
      </div>
      <div className="bs-add-go">
        <span className={"bs-add-said" + (problem || said?.bad ? " bad" : "")} aria-live="polite">
          {problem ?? said?.text ?? (ok ? `${fig(ok.amount, true)} · ${ok.payee} · ${acct === "cash" ? "Cash" : "PayLah"}${cat ? ` · ${nameOf(cat)}` : ""}` : "")}
        </span>
        <button className="bs-add-btn" onClick={() => void add()} disabled={busy}>
          <kbd>↵</kbd> Add
        </button>
      </div>
    </div>
  );
}
