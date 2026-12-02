// The Ledger · Unconfirmed: charges Claude filed without being sure, by payee, grouped by where
// they're filed, confirmed like a triage queue. They already count where they're filed (Eldon,
// 2026-12-03); confirming keeps that or moves them. j/k or ↓/↑ move, Enter confirms as filed (on a
// section's head, all of it), 1–7 a category, m mixed, a each line of a mixed payee as filed,
// Shift+Enter all of them as filed, u undo. Tapping works the same on the phone.
//
// His way through it (2026-12-03): look down the list, fix what's wrong, then confirm the rest.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Category, Confirm, Ledger, SortCharge, SortPayee } from "../data.ts";
import { dayDate, monthName } from "../format.ts";
import { code, fig, reduced } from "./util.ts";
import { M } from "./marks.tsx";

type Item =
  | { kind: "payee"; id: string; p: SortPayee }
  | { kind: "charge"; id: string; p: SortPayee; c: SortCharge }
  | { kind: "section"; id: string; cat: string; ps: SortPayee[] };
type Entry = Item | { kind: "head"; id: string; p: SortPayee; more: number } | { kind: "secmore"; id: string; cat: string; hidden: number };

/** Lines of a mixed payee shown at once; payees per section before its "n more". */
const LINES = 5;
const PER_SECTION = 5;
const MIXED = "mixed";
/** The section for what has no category at all: Claude couldn't file it, or a payment added for later */
const NONE = "none";

interface Done {
  /** Each payee's charges; payee: one answer for the whole payee, so undo takes it back too; unmix: marked mixed by this */
  parts: { ids: number[]; key: string; payee?: boolean; unmix?: boolean }[];
  label: string;
}

/** What confirming these payees as filed sends, and what undo needs. A payee filed in two places is marked mixed, each line kept. */
function planFor(ps: SortPayee[]) {
  const plan: Confirm = { payees: [], charges: [], mixed: [] };
  const parts: Done["parts"] = [];
  let n = 0;
  for (const p of ps) {
    const f = filedOf(p);
    if (!p.mixed && f && f !== MIXED) {
      plan.payees.push({ key: p.key, category: f });
      parts.push({ ids: p.charges.map((c) => c.id), key: p.key, payee: true });
      n += p.n;
      continue;
    }
    const ok = p.charges.filter((c) => c.guess);
    if (!ok.length) continue;
    if (!p.mixed) plan.mixed.push(p.key);
    plan.charges.push(...ok.map((c) => ({ id: c.id, category: c.guess! })));
    parts.push({ ids: ok.map((c) => c.id), key: p.key, unmix: !p.mixed });
    n += ok.length;
  }
  return { plan, parts, n };
}

/** The months a payee's charges are from: "Oct–Nov". */
export const span = (p: SortPayee) => {
  const a = monthName(p.first.slice(0, 7), true), b = monthName(p.last.slice(0, 7), true);
  return a === b ? a : `${a}–${b}`;
};

/** Where a payee is filed: one category, or mixed when its lines are filed in more than one. */
export const filedOf = (p: SortPayee) => (p.mixed || p.guesses.length > 1 ? MIXED : (p.guesses[0]?.category ?? null));

const chargeAmount = (c: SortCharge) => (c.amount == null ? `${c.foreign_currency} ${fig(c.foreign_amount ?? 0, true)}` : fig(c.amount, true));

export function Listing({ l }: { l: Ledger }) {
  const root = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState(0);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<Done[]>([]);
  const [want, setWant] = useState<{ key: string; kind: Item["kind"] } | null>(null);
  const cats = l.categories;
  const nameOf = (k: string | null | undefined) => (k === MIXED ? "Mixed" : k === NONE ? "Not filed" : (cats.find((c) => c.key === k)?.name ?? ""));

  /** What's on the page, in order. */
  const rows = useMemo(() => {
    const out: Entry[] = [];
    const add = (p: SortPayee) => {
      if (!p.mixed) out.push({ kind: "payee", id: `p:${p.key}`, p });
      else {
        out.push({ kind: "head", id: `h:${p.key}`, p, more: Math.max(0, p.charges.length - LINES) });
        for (const c of p.charges.slice(0, LINES)) out.push({ kind: "charge", id: `c:${c.id}`, p, c });
      }
    };
    // One section per category it's filed under, in the categories' order; mixed, then not filed, last
    const order = [...cats.map((c) => c.key), MIXED, NONE];
    const by = new Map<string, SortPayee[]>();
    for (const p of l.queue) {
      const k = filedOf(p) ?? NONE;
      by.set(k, [...(by.get(k) ?? []), p]);
    }
    for (const k of order) {
      const ps = by.get(k);
      if (!ps?.length) continue;
      out.push({ kind: "section", id: `s:${k}`, cat: k, ps });
      for (const p of opened.has(k) ? ps : ps.slice(0, PER_SECTION)) add(p);
      if (!opened.has(k) && ps.length > PER_SECTION) out.push({ kind: "secmore", id: `m:${k}`, cat: k, hidden: ps.length - PER_SECTION });
    }
    return out;
  }, [l.queue, opened, cats]);

  const items = rows.filter((r): r is Item => r.kind !== "head" && r.kind !== "secmore" && !leaving.has(r.id));
  const at = Math.min(sel, items.length - 1);
  const cur = items[at];
  const curKey = cur && cur.kind !== "section" ? cur.p.key : null;

  // After undo or a change of mixed, select the row that came back.
  useEffect(() => {
    if (!want) return;
    const i = items.findIndex((x) => x.kind !== "section" && x.p.key === want.key && x.kind === want.kind);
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

  // The bigger moment: the last payee confirmed.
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

  /** Strikes the rows through and closes them up, then commits. */
  function leave(ids: string[], commit: () => void) {
    const els = ids.map((id) => root.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)).filter((e): e is HTMLElement => !!e);
    if (!els.length || reduced()) return commit();
    setLeaving((s) => new Set([...s, ...ids]));
    gsap
      .timeline({
        onComplete: () => {
          commit();
          setLeaving((s) => {
            const n = new Set(s);
            for (const id of ids) n.delete(id);
            return n;
          });
        },
      })
      .fromTo(els.flatMap((e) => [...e.querySelectorAll(".bs-strike")]), { scaleX: 0 }, { scaleX: 1, duration: 0.24, ease: "power2.out", stagger: 0.03 })
      .to(els, { height: 0, paddingTop: 0, paddingBottom: 0, opacity: 0, duration: 0.22, ease: "power1.in" }, "+=0.08");
  }

  function answer(it: Item, cat: string) {
    if (it.kind === "section") return;
    if (it.kind === "payee") {
      const ids = it.p.charges.map((c) => c.id);
      setDone((d) => [...d, { parts: [{ ids, key: it.p.key, payee: true }], label: `${it.p.name} → ${nameOf(cat)}${ids.length > 1 ? ` (${ids.length})` : ""}` }]);
      leave([it.id], () => l.sortPayee(it.p.key, cat));
    } else {
      setDone((d) => [...d, { parts: [{ ids: [it.c.id], key: it.p.key }], label: `${it.p.name}, ${dayDate(it.c.date, false)} → ${nameOf(cat)}` }]);
      leave([it.id], () => l.sortCharge(it.c.id, cat));
    }
  }

  /** Payees as filed, in one go: a section, a mixed payee's lines, or all of them. */
  function confirmAs(ps: SortPayee[], label: (n: number, payees: number) => string) {
    const { plan, parts, n } = planFor(ps);
    if (!n) return;
    setDone((d) => [...d, { parts, label: label(n, parts.length) }]);
    const keys = new Set(parts.map((x) => x.key));
    const ids = rows.filter((r) => r.kind !== "secmore" && (r.kind === "section" ? r.ps.every((p) => keys.has(p.key)) : keys.has(r.p.key))).map((r) => r.id);
    leave(ids, () => l.confirm(plan));
  }

  const confirmSection = (s: Extract<Item, { kind: "section" }>) =>
    confirmAs(s.ps, (n, ps) => `${nameOf(s.cat)}: ${ps} ${ps === 1 ? "payee" : "payees"}, ${n} ${n === 1 ? "line" : "lines"}`);
  const takeFiled = (p: SortPayee) => confirmAs([p], (n) => `${p.name}: ${n} as filed`);
  const confirmAll = () => confirmAs(l.queue, (n, ps) => `All as filed: ${ps} ${ps === 1 ? "payee" : "payees"}, ${n} ${n === 1 ? "line" : "lines"}`);

  function undo() {
    const last = done.at(-1);
    if (!last) return;
    setDone((d) => d.slice(0, -1));
    l.unsort(
      last.parts.flatMap((x) => x.ids),
      last.parts.filter((x) => x.payee).map((x) => x.key),
      last.parts.filter((x) => x.unmix).map((x) => x.key),
    );
    const key = last.parts[0]!.key;
    const p = l.queue.find((x) => x.key === key);
    setWant({ key, kind: p?.mixed ? "charge" : "payee" });
  }

  function toggleMixed(p: SortPayee) {
    l.setMixed(p.key, !p.mixed);
    setWant({ key: p.key, kind: p.mixed ? "payee" : "charge" });
  }

  /** Where it's filed: a category, or "mixed" when a payee's lines are filed in more than one. */
  const guessOf = (it: Item) => (it.kind === "payee" ? filedOf(it.p) : it.kind === "charge" ? it.c.guess : it.cat);

  // Keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
      const k = e.key;
      if (k === "u") return void undo();
      if (k === "Enter" && e.shiftKey) {
        e.preventDefault();
        return confirmAll();
      }
      if (!cur) return;
      if (k === "j" || k === "ArrowDown") setSel(Math.min(at + 1, items.length - 1));
      else if (k === "k" || k === "ArrowUp") setSel(Math.max(at - 1, 0));
      else if (cur.kind === "section") {
        if (k === "Enter") confirmSection(cur);
        else return;
      } else if (k === "Enter") {
        const g = guessOf(cur);
        if (g === MIXED) toggleMixed(cur.p);
        else if (g) answer(cur, g);
      } else if (/^[1-9]$/.test(k) && cats[Number(k) - 1]) answer(cur, cats[Number(k) - 1]!.key);
      else if (k === "m") toggleMixed(cur.p);
      else if (k === "a" && cur.p.mixed) takeFiled(cur.p);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const lines = l.queue.reduce((a, p) => a + p.n, 0);
  const allOf = useMemo(() => planFor(l.queue), [l.queue]);
  // On a wide screen the answers sit in a bar above the list, so moving the selection moves
  // nothing; on a phone they open under the tapped row.
  const [wide, setWide] = useState(() => matchMedia("(min-width: 761px)").matches);
  useEffect(() => {
    const m = matchMedia("(min-width: 761px)");
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const last = done.at(-1);
  const pick = (id: string) => {
    const i = items.findIndex((x) => x.id === id);
    if (i >= 0) setSel(i);
  };

  const choicesFor = (it: Item) =>
    it.kind === "section" ? (
      <SectionBar s={it} name={nameOf(it.cat)} onConfirm={() => confirmSection(it)} />
    ) : (
      <Choices cats={cats} guess={guessOf(it)} onPick={(c) => answer(it, c)} mixed={it.p.mixed} onMixed={() => toggleMixed(it.p)} />
    );

  const payeeRow = (r: Extract<Item, { kind: "payee" }>, on: boolean) => (
    <div key={r.id} className={"bs-item" + (on ? " on" : "")} data-item={r.id}>
      <div className="bs-lrow" onClick={() => pick(r.id)}>
        <span className="bs-strike" />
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
          ) : null}
        </span>
      </div>
      {on && !wide ? choicesFor(r) : null}
    </div>
  );

  /** The page's rows. */
  const body: React.ReactNode[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    if (r.kind === "section") {
      const on = cur?.id === r.id;
      const n = r.ps.reduce((a, p) => a + p.n, 0);
      const total = r.ps.reduce((a, p) => a + p.total, 0);
      const can = planFor(r.ps).n;
      body.push(
        <div key={r.id} className={"bs-sec" + (on ? " on" : "")} data-item={r.id}>
          <div className="bs-sec-head" onClick={() => pick(r.id)}>
            <span className="bs-strike" />
            <span className="bs-sec-name">
              {r.cat !== MIXED && r.cat !== NONE ? <span className="bs-code">{code(r.cat)}</span> : null} {nameOf(r.cat)}
            </span>
            <span className="num bs-sec-figs">
              {r.ps.length} {r.ps.length === 1 ? "payee" : "payees"} · {n} {n === 1 ? "line" : "lines"} · {fig(total, true)}
            </span>
            {can ? (
              <button
                className="bs-sec-all"
                onClick={(e) => {
                  e.stopPropagation();
                  confirmSection(r);
                }}
              >
                {on ? <kbd>↵</kbd> : null}
                {r.cat === MIXED ? `All ${can} lines as filed` : `All ${r.ps.length} as ${nameOf(r.cat)}`}
                <M at="secall" />
              </button>
            ) : null}
          </div>
        </div>,
      );
      continue;
    }
    if (r.kind === "secmore") {
      body.push(
        <button key={r.id} className="bs-sec-more" onClick={() => setOpened((o) => new Set(o).add(r.cat))}>
          {r.hidden} more in {nameOf(r.cat)}
        </button>,
      );
      continue;
    }
    if (r.kind === "head") {
      body.push(
        <div key={r.id} data-item={r.id} className={"bs-lrow bs-mixhead" + (curKey === r.p.key ? " on" : "")}>
          <span className="bs-strike" />
          <span className="bs-name">
            {r.p.name} <i className="bs-mixed">mixed</i>
          </span>
          <span className="r num">{r.p.n}</span>
          <span className="r num">{fig(r.p.total, true)}</span>
          <span className="bs-mixacts">
            {r.p.charges.some((c) => c.guess) ? (
              <button className="bs-link" onClick={() => takeFiled(r.p)}>
                <kbd>a</kbd> As filed ({r.p.charges.filter((c) => c.guess).length})
              </button>
            ) : null}
            <button className="bs-link" onClick={() => toggleMixed(r.p)}>
              <kbd>m</kbd> One answer
            </button>
          </span>
        </div>,
      );
      continue;
    }
    if (r.kind === "payee") {
      body.push(payeeRow(r, cur?.id === r.id));
      continue;
    }
    const on = cur?.id === r.id;
    const isLast = r.p.charges.indexOf(r.c) === Math.min(LINES, r.p.charges.length) - 1;
    body.push(
      <div key={r.id} className={"bs-item bs-line" + (on ? " on" : "")} data-item={r.id}>
        <div className="bs-lrow" onClick={() => pick(r.id)}>
          <span className="bs-strike" />
          <span className="bs-name bs-day">{dayDate(r.c.date)}</span>
          <span className="r num" />
          <span className="r num">{chargeAmount(r.c)}</span>
          <span className="bs-dates" />
          <span className="bs-guess">{nameOf(r.c.guess)}</span>
        </div>
        {on && !wide ? choicesFor(r) : null}
        {isLast && r.p.charges.length > LINES ? <div className="bs-more-lines">{r.p.charges.length - LINES} more lines</div> : null}
      </div>,
    );
  }

  return (
    <section className="bs-listing" ref={root} id="listing">
      <header className="bs-head">
        <h2>Unconfirmed</h2>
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
                {cur.kind === "section" ? (
                  <>
                    <b>{nameOf(cur.cat)}, all</b>
                    <span className="num">
                      {cur.ps.length} {cur.ps.length === 1 ? "payee" : "payees"} · {fig(cur.ps.reduce((a, p) => a + p.total, 0), true)}
                    </span>
                  </>
                ) : (
                  <>
                    <b>{cur.p.name}</b>
                    {cur.kind === "charge" ? (
                      <span className="num">
                        {dayDate(cur.c.date)} · {chargeAmount(cur.c)}
                      </span>
                    ) : (
                      <span className="num">
                        {cur.p.n} {cur.p.n === 1 ? "line" : "lines"} · {fig(cur.p.total, true)}
                      </span>
                    )}
                  </>
                )}
              </div>
              {choicesFor(cur)}
            </div>
          ) : null}
          <div className="bs-lrow bs-lcols" aria-hidden>
            <span>Payee</span>
            <span className="r">Lines</span>
            <span className="r">$</span>
            <span className="bs-dates">Dates</span>
            <span>Filed</span>
          </div>
          {body}
          {allOf.n ? (
            <div className="bs-all">
              <button className="bs-all-btn" onClick={confirmAll}>
                <kbd>⇧↵</kbd>
                Confirm all {allOf.n} as filed
                <M at="all" />
              </button>
              <span className="bs-all-figs num">
                {allOf.parts.length} {allOf.parts.length === 1 ? "payee" : "payees"}
                {allOf.n < lines ? ` · ${lines - allOf.n} not filed` : ""}
              </span>
            </div>
          ) : null}
        </>
      ) : (
        <div className="bs-end" ref={endRef}>
          <div className="bs-end-rule" />
          <p className="bs-end-line">
            All confirmed. <span className="bs-end-mark" />
          </p>
        </div>
      )}
    </section>
  );
}

/** What Enter does on a section. */
function SectionBar({ s, name, onConfirm }: { s: Extract<Item, { kind: "section" }>; name: string; onConfirm: () => void }) {
  const n = planFor(s.ps).n;
  return (
    <div className="bs-choices bs-sec-bar" onClick={(e) => e.stopPropagation()}>
      {!n ? (
        <span className="bs-sec-note">One by one</span>
      ) : s.cat === MIXED ? (
        <button className="bs-choice guess" onClick={onConfirm}>
          <kbd>↵</kbd>All {n} lines as filed
        </button>
      ) : (
        <button className="bs-choice guess" onClick={onConfirm}>
          <kbd>↵</kbd>All {s.ps.length} as {name}
        </button>
      )}
    </div>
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
