// E · the day book: what's waiting to be posted, by payee, worked through like C's triage.
// Claude's guess is pencilled in; an answer inks it over with a tick, and the line closes up.
// j/k or ↓/↑ move, Enter takes the pencil, 1–7 a column, m one by one, a every line as
// pencilled, u undo. Tapping works the same on the phone.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Category, Ledger, SortCharge, SortPayee } from "../../data.ts";
import { dayDate, monthName } from "../../format.ts";
import { Money, RuleOff, Tick, reduced } from "./parts.tsx";
import { fig, short } from "./util.ts";

type Item = { kind: "payee"; id: string; p: SortPayee } | { kind: "charge"; id: string; p: SortPayee; c: SortCharge };

/** Payees shown before "n more"; lines of a mixed payee shown at once. */
const PAYEES = 14;
const LINES = 5;
const MIXED = "mixed";

interface Done {
  ids: number[];
  key: string;
  label: string;
}

const span = (p: SortPayee) => {
  const a = monthName(p.first.slice(0, 7), true), b = monthName(p.last.slice(0, 7), true);
  return a === b ? a : `${a}–${b}`;
};

export function DayBook({ l, narrow }: { l: Ledger; narrow: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [posting, setPosting] = useState<Record<string, string>>({});
  const [sel, setSel] = useState(0);
  const [all, setAll] = useState(false);
  const [done, setDone] = useState<Done[]>([]);
  const [want, setWant] = useState<{ key: string; kind: "payee" | "charge" } | null>(null);
  const cats = l.categories;
  const nameOf = (k: string | null | undefined) => cats.find((c) => c.key === k)?.name ?? "";
  /** In the narrow Claude column on a phone, the stationer's short heads. */
  const label = (k: string | null | undefined) => (narrow && k ? short(k, nameOf(k)) : nameOf(k));

  const shown = all ? l.queue : l.queue.slice(0, PAYEES);
  const rest = l.queue.slice(shown.length);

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

  useEffect(() => {
    if (!want) return;
    const i = items.findIndex((x) => x.p.key === want.key && x.kind === want.kind);
    if (i >= 0) {
      setSel(i);
      setWant(null);
    }
  }, [want, items]);

  // The selected line stays in view, without jumping when it already is.
  useLayoutEffect(() => {
    if (!cur) return;
    const el = root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(cur.id)}"]`);
    if (el && document.activeElement?.tagName !== "INPUT") {
      const r = el.getBoundingClientRect();
      if (r.top < (narrow ? 0 : 120) || r.bottom > innerHeight) el.scrollIntoView({ block: "nearest" });
    }
  }, [cur?.id]);

  // The bigger moment: the last payee posted, and the day book is ruled off.
  const had = useRef(l.queue.length);
  const [ruledAt, setRuledAt] = useState(0);
  useEffect(() => {
    const before = had.current;
    had.current = l.queue.length;
    if (before > 0 && l.queue.length === 0) setRuledAt(Date.now());
  }, [l.queue.length]);

  /** Inks the answer over the pencil, ticks the margin, then closes the line up. */
  function post(id: string, cat: string, commit: () => void) {
    if (reduced()) return commit();
    setLeaving((s) => new Set(s).add(id));
    setPosting((p) => ({ ...p, [id]: label(cat) }));
    requestAnimationFrame(() => {
      const el = root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`);
      if (!el) return commit();
      const ink = el.querySelector(".db-posted");
      const pencil = el.querySelector(".db-guess-text");
      gsap
        .timeline({
          onComplete: () => {
            commit();
            setLeaving((s) => {
              const n = new Set(s);
              n.delete(id);
              return n;
            });
            setPosting((p) => {
              const n = { ...p };
              delete n[id];
              return n;
            });
          },
        })
        .fromTo(ink, { clipPath: "inset(-40% 100% -40% 0)" }, { clipPath: "inset(-40% 0% -40% 0)", duration: 0.3, ease: "power1.inOut" })
        .to(pencil, { opacity: 0, duration: 0.2 }, 0.05)
        .to(el, { height: 0, opacity: 0, duration: 0.22, ease: "power1.in" }, "+=0.32");
    });
  }

  function answer(it: Item, cat: string) {
    if (it.kind === "payee") {
      const ids = it.p.charges.map((c) => c.id);
      setDone((d) => [...d, { ids, key: it.p.key, label: `${it.p.name}, ${ids.length} → ${nameOf(cat)}` }]);
      post(it.id, cat, () => l.sortPayee(it.p.key, cat));
    } else {
      setDone((d) => [...d, { ids: [it.c.id], key: it.p.key, label: `${it.p.name}, ${dayDate(it.c.date, false)} → ${nameOf(cat)}` }]);
      post(it.id, cat, () => l.sortCharge(it.c.id, cat));
    }
  }

  function takeGuesses(p: SortPayee) {
    const ok = p.charges.filter((c) => c.guess);
    if (!ok.length) return;
    setDone((d) => [...d, { ids: ok.map((c) => c.id), key: p.key, label: `${p.name}, ${ok.length} as pencilled` }]);
    for (const c of ok) l.sortCharge(c.id, c.guess!);
  }

  function undo() {
    const last = done.at(-1);
    if (!last) return;
    setDone((d) => d.slice(0, -1));
    l.unsort(last.ids);
    const p = l.queue.find((x) => x.key === last.key);
    setWant({ key: last.key, kind: p?.mixed ? "charge" : "payee" });
  }

  function toggleMixed(p: SortPayee) {
    l.setMixed(p.key, !p.mixed);
    setWant({ key: p.key, kind: p.mixed ? "payee" : "charge" });
  }

  /** Claude's pencil: a column, or "mixed" when its guesses for a payee's lines differ. */
  const guessOf = (it: Item) => (it.kind === "payee" ? (it.p.guesses.length > 1 ? MIXED : (it.p.guesses[0]?.category ?? null)) : it.c.guess);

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
  const total = l.queue.reduce((a, p) => a + p.total, 0);
  const last = done.at(-1);

  return (
    <section className="daybook" ref={root} id="daybook">
      <header className="page-head">
        <h2>Day Book</h2>
        <div className="page-sub">
          {l.queue.length ? (
            <>
              <span className="printed">Unposted</span> <span className="num">{l.queue.length}</span> <span className="printed">payees ·</span> <span className="num">{lines}</span> <span className="printed">lines ·</span>{" "}
              <span className="num">${fig(total, true)}</span>
            </>
          ) : (
            <span className="printed">All posted</span>
          )}
        </div>
      </header>
      <div className="db-last" aria-live="polite">
        {last ? (
          <>
            <span className="db-last-text">
              <Tick /> {last.label}
            </span>
            <button className="act" onClick={undo}>
              <kbd>u</kbd> Undo
            </button>
          </>
        ) : null}
      </div>

      {l.queue.length || leaving.size ? (
        <>
          {!narrow && cur ? (
            <div className="slip db-bar">
              <div className="db-bar-what">
                <b>{cur.p.name}</b>
                {cur.kind === "charge" ? (
                  <span className="num">
                    {dayDate(cur.c.date)} · {cur.c.amount == null ? `${cur.c.foreign_currency} ${fig(cur.c.foreign_amount ?? 0, true)}` : `$${fig(cur.c.amount, true)}`}
                  </span>
                ) : (
                  <span className="num">
                    {cur.p.n} {cur.p.n === 1 ? "line" : "lines"} · ${fig(cur.p.total, true)}
                  </span>
                )}
              </div>
              <Choices cats={cats} guess={guessOf(cur)} onPick={(c) => answer(cur, c)} mixed={cur.p.mixed} onMixed={() => toggleMixed(cur.p)} />
            </div>
          ) : null}
          <div className="db-row db-cols" aria-hidden>
            <span className="db-margin" />
            <span className="printed">Particulars</span>
            <span className="printed r">Lines</span>
            <span className="printed r db-amt-h">$</span>
            <span className="printed db-dates">Dates</span>
            <span className="printed">Claude</span>
          </div>
          {rows.map((r) => {
            if (r.kind === "head")
              return (
                <div key={r.id} data-item={r.id} className={"db-row db-mixhead" + (cur?.p.key === r.p.key ? " on" : "")}>
                  <span className="db-margin" />
                  <span className="db-name">{r.p.name}</span>
                  <span className="r num">{r.p.n}</span>
                  <span className="db-amt">
                    <Money cents={r.p.total} hand="ink" />
                  </span>
                  <span className="db-mixacts">
                    {r.p.charges.some((c) => c.guess) ? (
                      <button className="act" onClick={() => takeGuesses(r.p)}>
                        <kbd>a</kbd> {r.p.charges.filter((c) => c.guess).length} as pencilled
                      </button>
                    ) : null}
                    <button className="act" onClick={() => toggleMixed(r.p)}>
                      <kbd>m</kbd> One answer
                    </button>
                  </span>
                </div>
              );
            const on = cur?.id === r.id;
            const g = guessOf(r);
            const posted = posting[r.id];
            const isLast = r.kind === "charge" && r.p.charges.indexOf(r.c) === Math.min(LINES, r.p.charges.length) - 1;
            return (
              <div key={r.id} className={"db-item" + (on ? " on" : "") + (r.kind === "charge" ? " db-line" : "")} data-item={r.id}>
                <div
                  className="db-row"
                  onClick={() => {
                    const i = items.findIndex((x) => x.id === r.id);
                    if (i >= 0) setSel(i);
                  }}
                >
                  <span className="db-margin">{posted ? <Tick draw /> : on ? <Pointer /> : null}</span>
                  {r.kind === "payee" ? (
                    <>
                      <span className="db-name" title={r.p.payee}>
                        {r.p.name}
                      </span>
                      <span className="r num">{r.p.n}</span>
                      <span className="db-amt">
                        <Money cents={r.p.total} hand="ink" />
                      </span>
                      <span className="db-dates">{span(r.p)}</span>
                    </>
                  ) : (
                    <>
                      <span className="db-name db-day">{dayDate(r.c.date)}</span>
                      <span className="r num ditto">〃</span>
                      <span className="db-amt">{r.c.amount == null ? <span className="num">{`${r.c.foreign_currency} ${fig(r.c.foreign_amount ?? 0, true)}`}</span> : <Money cents={r.c.amount} hand="ink" />}</span>
                      <span className="db-dates" />
                    </>
                  )}
                  <span className="db-guess">
                    <span className="db-guess-text pencil">
                      {r.kind === "payee" && r.p.guesses.length > 1 ? (
                        <>
                          <span className="db-wide">{r.p.guesses.slice(0, 2).map((x) => `${nameOf(x.category)} ${x.n}`).join(" · ")}</span>
                          <span className="db-narrow">Mixed</span>
                        </>
                      ) : (
                        label(g)
                      )}
                    </span>
                    {posted ? <span className="db-posted">{posted}</span> : null}
                  </span>
                </div>
                {on && narrow && !posted ? <Choices cats={cats} guess={g} onPick={(c) => answer(r, c)} mixed={r.p.mixed} onMixed={() => toggleMixed(r.p)} slip /> : null}
                {isLast && r.kind === "charge" && r.p.charges.length > LINES ? <div className="db-row db-more-lines">{r.p.charges.length - LINES} more lines</div> : null}
              </div>
            );
          })}
          {rest.length ? (
            <button className="db-row db-more" onClick={() => setAll(true)}>
              <span className="db-margin" />
              <span>
                {rest.length} more payees · {rest.reduce((a, p) => a + p.n, 0)} lines
              </span>
            </button>
          ) : null}
        </>
      ) : (
        <div className="db-end">
          <p className="db-end-line">Nothing to post.</p>
          <RuleOff animate={Date.now() - ruledAt < 3000} />
        </div>
      )}
    </section>
  );
}

/** The clerk's pencilled pointer in the margin, at the line being worked. */
function Pointer() {
  return (
    <svg className="pointer" viewBox="0 0 16 12" aria-hidden>
      <path d="M1.5 6.2 C5 6 9 6.1 13.6 6 M9.4 2.2 C10.8 3.6 12.3 4.9 13.8 6 C12.2 7.1 10.8 8.4 9.6 9.9" />
    </svg>
  );
}

function Choices({ cats, guess, onPick, mixed, onMixed, slip }: { cats: Category[]; guess: string | null; onPick: (c: string) => void; mixed: boolean; onMixed: () => void; slip?: boolean }) {
  return (
    <div className={"db-choices" + (slip ? " slip" : "")} onClick={(e) => e.stopPropagation()}>
      {cats.map((c, i) => (
        <button key={c.key} className={"db-choice" + (c.key === guess ? " guess" : "")} onClick={() => onPick(c.key)}>
          <kbd>{c.key === guess ? "↵" : i + 1}</kbd>
          <span>{c.name}</span>
        </button>
      ))}
      {!mixed ? (
        <button className={"db-choice db-choice-mixed" + (guess === MIXED ? " guess" : "")} onClick={onMixed}>
          <kbd>{guess === MIXED ? "↵" : "m"}</kbd>
          <span>One by one</span>
        </button>
      ) : null}
    </div>
  );
}
