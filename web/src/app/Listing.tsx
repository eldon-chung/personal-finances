// The Ledger · Awaiting listing: what's unsorted, by payee, worked through like a triage queue.
// j/k or ↓/↑ move, Enter takes Claude's guess, 1–7 a category, m mixed, a Claude's guesses for
// every line of a mixed payee, u undo. Tapping works the same on the phone.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Category, Ledger, SortCharge, SortPayee } from "../data.ts";
import { dayDate, monthName } from "../format.ts";
import { fig, reduced } from "./util.ts";
import { M } from "./marks.tsx";

type Item = { kind: "payee"; id: string; p: SortPayee } | { kind: "charge"; id: string; p: SortPayee; c: SortCharge };

/** Payees shown before "n more"; lines of a mixed payee shown at once. */
const PAYEES = 14;
const LINES = 5;
const MIXED = "mixed";

interface Done {
  ids: number[];
  key: string;
  label: string;
  /** One answer for the whole payee, so undo takes back his answer for it too */
  payee?: boolean;
}

/** The months a payee's waiting charges are from: "Oct–Nov". */
export const span = (p: SortPayee) => {
  const a = monthName(p.first.slice(0, 7), true), b = monthName(p.last.slice(0, 7), true);
  return a === b ? a : `${a}–${b}`;
};

export function Listing({ l }: { l: Ledger }) {
  const root = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState(0);
  const [all, setAll] = useState(false);
  const [done, setDone] = useState<Done[]>([]);
  const [want, setWant] = useState<{ key: string; kind: "payee" | "charge" } | null>(null);
  const cats = l.categories;
  const nameOf = (k: string | null | undefined) => cats.find((c) => c.key === k)?.name ?? "";

  const shown = all ? l.queue : l.queue.slice(0, PAYEES);
  const rest = l.queue.slice(shown.length);

  /** What's on the page, in order: payees, or a mixed payee's first lines. */
  const rows = useMemo(() => {
    const out: (Item | { kind: "head"; id: string; p: SortPayee; more: number })[] = [];
    for (const p of shown) {
      if (!p.mixed) out.push({ kind: "payee", id: `p:${p.key}`, p });
      else {
        out.push({ kind: "head", id: `h:${p.key}`, p, more: Math.max(0, p.charges.length - LINES) });
        for (const c of p.charges.slice(0, LINES)) out.push({ kind: "charge", id: `c:${c.id}`, p, c });
      }
    }
    return out;
  }, [shown]);
  const items = rows.filter((r): r is Item => r.kind !== "head" && !leaving.has(r.id));
  const at = Math.min(sel, items.length - 1);
  const cur = items[at];

  // After undo or a change of mixed, select the row that came back.
  useEffect(() => {
    if (!want) return;
    const i = items.findIndex((x) => x.p.key === want.key && x.kind === want.kind);
    if (i >= 0) {
      setSel(i);
      setWant(null);
    }
  }, [want, items]);

  // The selected row stays in view, without jumping when it already is.
  useLayoutEffect(() => {
    if (!cur) return;
    const el = root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(cur.id)}"]`);
    if (el && document.activeElement?.tagName !== "INPUT") {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: "nearest" });
    }
  }, [cur?.id]);

  // The bigger moment: the last payee listed.
  const had = useRef(l.queue.length);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = had.current;
    had.current = l.queue.length;
    if (before > 0 && l.queue.length === 0 && endRef.current && !reduced()) {
      const e = endRef.current;
      gsap
        .timeline()
        .fromTo(e.querySelector(".bs-end-rule"), { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "power2.inOut" })
        .fromTo(e.querySelector(".bs-end-line"), { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.45, ease: "power1.out" }, "-=0.15")
        .fromTo(e.querySelector(".bs-end-mark"), { scale: 0, rotate: -45 }, { scale: 1, rotate: 0, duration: 0.35, ease: "back.out(3)" }, "-=0.1");
    }
  }, [l.queue.length]);

  function leave(id: string, commit: () => void) {
    const el = root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`);
    if (!el || reduced()) return commit();
    setLeaving((s) => new Set(s).add(id));
    const strike = el.querySelector(".bs-strike");
    gsap
      .timeline({
        onComplete: () => {
          commit();
          setLeaving((s) => {
            const n = new Set(s);
            n.delete(id);
            return n;
          });
        },
      })
      .fromTo(strike, { scaleX: 0 }, { scaleX: 1, duration: 0.24, ease: "power2.out" })
      .to(el, { height: 0, paddingTop: 0, paddingBottom: 0, opacity: 0, duration: 0.22, ease: "power1.in" }, "+=0.08");
  }

  function answer(it: Item, cat: string) {
    if (it.kind === "payee") {
      const ids = it.p.charges.map((c) => c.id);
      setDone((d) => [...d, { ids, key: it.p.key, payee: true, label: `${it.p.name} → ${nameOf(cat)}${ids.length > 1 ? ` (${ids.length})` : ""}` }]);
      leave(it.id, () => l.sortPayee(it.p.key, cat));
    } else {
      setDone((d) => [...d, { ids: [it.c.id], key: it.p.key, label: `${it.p.name}, ${dayDate(it.c.date, false)} → ${nameOf(cat)}` }]);
      leave(it.id, () => l.sortCharge(it.c.id, cat));
    }
  }

  function takeGuesses(p: SortPayee) {
    const ok = p.charges.filter((c) => c.guess);
    if (!ok.length) return;
    setDone((d) => [...d, { ids: ok.map((c) => c.id), key: p.key, label: `${p.name}: Claude's ${ok.length}` }]);
    const commit = () => {
      for (const c of ok) l.sortCharge(c.id, c.guess!);
    };
    leave(`h:${p.key}`, commit);
  }

  function undo() {
    const last = done.at(-1);
    if (!last) return;
    setDone((d) => d.slice(0, -1));
    l.unsort(last.ids, last.payee ? last.key : undefined);
    const p = l.queue.find((x) => x.key === last.key);
    setWant({ key: last.key, kind: p?.mixed ? "charge" : "payee" });
  }

  function toggleMixed(p: SortPayee) {
    l.setMixed(p.key, !p.mixed);
    setWant({ key: p.key, kind: p.mixed ? "payee" : "charge" });
  }

  /** Claude's answer: a category, or "mixed" when its guesses for a payee's lines differ. */
  const guessOf = (it: Item) => (it.kind === "payee" ? (it.p.guesses.length > 1 ? MIXED : (it.p.guesses[0]?.category ?? null)) : it.c.guess);

  // Keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
      const k = e.key;
      if (k === "u") return void undo();
      if (!cur) return;
      if (k === "j" || k === "ArrowDown") setSel(Math.min(at + 1, items.length - 1));
      else if (k === "k" || k === "ArrowUp") setSel(Math.max(at - 1, 0));
      else if (k === "Enter") {
        const g = guessOf(cur);
        if (g === MIXED) toggleMixed(cur.p);
        else if (g) answer(cur, g);
      } else if (/^[1-9]$/.test(k) && cats[Number(k) - 1]) answer(cur, cats[Number(k) - 1]!.key);
      else if (k === "m") toggleMixed(cur.p);
      else if (k === "a" && cur.p.mixed) takeGuesses(cur.p);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const lines = l.queue.reduce((a, p) => a + p.n, 0);
  // On a wide screen the answers sit in a bar above the table, so moving the selection moves
  // nothing; on a phone they open under the tapped row.
  const [wide, setWide] = useState(() => matchMedia("(min-width: 761px)").matches);
  useEffect(() => {
    const m = matchMedia("(min-width: 761px)");
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const last = done.at(-1);

  return (
    <section className="bs-listing" ref={root} id="listing">
      <header className="bs-head">
        <h2>Awaiting listing</h2>
        <span className="bs-head-fig">
          {l.queue.length ? (
            <>
              {l.queue.length} payees · {lines} lines
            </>
          ) : null}
        </span>
      </header>
      <div className="bs-last" aria-live="polite">
        {last ? (
          <>
            <span className="bs-last-text">{last.label}</span>
            <button className="bs-link" onClick={undo}>
              <kbd>u</kbd> Undo
            </button>
          </>
        ) : null}
      </div>

      {l.queue.length || leaving.size ? (
        <>
          {wide && cur ? (
            <div className="bs-bar">
              <div className="bs-bar-what">
                <b>{cur.p.name}</b>
                {cur.kind === "charge" ? (
                  <span className="num">
                    {dayDate(cur.c.date)} · {cur.c.amount == null ? `${cur.c.foreign_currency} ${fig(cur.c.foreign_amount ?? 0, true)}` : fig(cur.c.amount, true)}
                  </span>
                ) : (
                  <span className="num">
                    {cur.p.n} {cur.p.n === 1 ? "line" : "lines"} · {fig(cur.p.total, true)}
                  </span>
                )}
              </div>
              <Choices cats={cats} guess={guessOf(cur)} onPick={(c) => answer(cur, c)} mixed={cur.p.mixed} onMixed={() => toggleMixed(cur.p)} />
            </div>
          ) : null}
          <div className="bs-lrow bs-lcols" aria-hidden>
            <span>Payee</span>
            <span className="r">Lines</span>
            <span className="r">$</span>
            <span className="bs-dates">Dates</span>
            <span>Claude</span>
          </div>
          {rows.map((r) => {
            if (r.kind === "head")
              return (
                <div key={r.id} data-item={r.id} className={"bs-lrow bs-mixhead" + (cur?.p.key === r.p.key ? " on" : "")}>
                  <span className="bs-strike" />
                  <span className="bs-name">
                    {r.p.name} <i className="bs-mixed">mixed</i>
                  </span>
                  <span className="r num">{r.p.n}</span>
                  <span className="r num">{fig(r.p.total, true)}</span>
                  <span className="bs-mixacts">
                    {r.p.charges.some((c) => c.guess) ? (
                      <button className="bs-link" onClick={() => takeGuesses(r.p)}>
                        <kbd>a</kbd> Claude's {r.p.charges.filter((c) => c.guess).length}
                      </button>
                    ) : null}
                    <button className="bs-link" onClick={() => toggleMixed(r.p)}>
                      <kbd>m</kbd> One answer
                    </button>
                  </span>
                </div>
              );
            const on = cur?.id === r.id;
            const g = guessOf(r);
            const isLast = r.kind === "charge" && r.p.charges.indexOf(r.c) === Math.min(LINES, r.p.charges.length) - 1;
            return (
              <div key={r.id} className={"bs-item" + (on ? " on" : "") + (r.kind === "charge" ? " bs-line" : "")} data-item={r.id}>
                <div
                  className="bs-lrow"
                  onClick={() => {
                    const i = items.findIndex((x) => x.id === r.id);
                    if (i >= 0) setSel(i);
                  }}
                >
                  <span className="bs-strike" />
                  {r.kind === "payee" ? (
                    <>
                      <span className="bs-name" title={r.p.payee}>
                        {r.p.name}
                      </span>
                      <span className="r num">{r.p.n}</span>
                      <span className="r num">{fig(r.p.total, true)}</span>
                      <span className="bs-dates">{span(r.p)}</span>
                      <span className="bs-guess">
                        {r.p.guesses.length > 1 ? (
                          <>
                            <span className="bs-wide">{r.p.guesses.slice(0, 2).map((x) => `${nameOf(x.category)} ${x.n}`).join(" · ")}</span>
                            <span className="bs-narrow">Mixed</span>
                          </>
                        ) : (
                          nameOf(g)
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="bs-name bs-day">{dayDate(r.c.date)}</span>
                      <span className="r num" />
                      <span className="r num">{r.c.amount == null ? `${r.c.foreign_currency} ${fig(r.c.foreign_amount ?? 0, true)}` : fig(r.c.amount, true)}</span>
                      <span className="bs-dates" />
                      <span className="bs-guess">{nameOf(g)}</span>
                    </>
                  )}
                </div>
                {on && !wide ? <Choices cats={cats} guess={g} onPick={(c) => answer(r, c)} mixed={r.p.mixed} onMixed={() => toggleMixed(r.p)} /> : null}
                {isLast && r.kind === "charge" && r.p.charges.length > LINES ? (
                  <div className="bs-more-lines">{r.p.charges.length - LINES} more lines</div>
                ) : null}
              </div>
            );
          })}
          {rest.length ? (
            <button className="bs-more" onClick={() => setAll(true)}>
              {rest.length} more payees · {rest.reduce((a, p) => a + p.n, 0)} lines
            </button>
          ) : null}
        </>
      ) : (
        <div className="bs-end" ref={endRef}>
          <div className="bs-end-rule" />
          <p className="bs-end-line">
            All listed. <span className="bs-end-mark" />
          </p>
        </div>
      )}
    </section>
  );
}

export function Choices({ cats, guess, onPick, mixed, onMixed }: { cats: Category[]; guess: string | null; onPick: (c: string) => void; mixed: boolean; onMixed?: () => void }) {
  return (
    <div className="bs-choices" onClick={(e) => e.stopPropagation()}>
      {cats.map((c, i) => (
        <button key={c.key} className={"bs-choice" + (c.key === guess ? " guess" : "")} onClick={() => onPick(c.key)}>
          <kbd>{c.key === guess ? "↵" : i + 1}</kbd>
          {c.name}
          {c.key === guess ? <M at="guess" /> : <M at="pick" when={i === 0 || (i === 1 && cats[0]!.key === guess)} />}
        </button>
      ))}
      {!mixed && onMixed ? (
        <button className={"bs-choice bs-choice-mixed" + (guess === MIXED ? " guess" : "")} onClick={onMixed}>
          <kbd>{guess === MIXED ? "↵" : "m"}</kbd>Mixed
          <M at="mixed" />
        </button>
      ) : null}
    </div>
  );
}
