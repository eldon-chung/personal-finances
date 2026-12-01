// The in-tray: what's waiting, a payee's receipts stapled into one bundle. The top bundle is in
// hand, printed in full; a tape names each spindle it could go on, Claude's guess first. A payee
// that is more than one thing is unstapled, and its receipts go on one by one.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Category, Ledger, SortPayee } from "../../data.ts";
import { dayDate, figure, monthName } from "../../format.ts";
import { today } from "../../clock.ts";
import { Dymo, DymoButton, tapeOf } from "./Dymo.tsx";
import { Dash, Paper, Row } from "./Paper.tsx";
import { rng } from "./seed.ts";

interface Props {
  ledger: Ledger;
  /** Sends the receipt in hand to a spindle */
  onSpike: (from: HTMLElement, category: string, ids: number[]) => void;
}

interface Done {
  key: string;
  ids: number[];
}

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const span = (p: SortPayee) => {
  const a = p.first.slice(0, 7), b = p.last.slice(0, 7);
  return (a === b ? monthName(a, true) : `${monthName(a, true)}–${monthName(b, true)}`).toUpperCase();
};

const short = (name: string) => name.toUpperCase();

export function Tray({ ledger, onSpike }: Props) {
  const { queue, categories } = ledger;
  const [later, setLater] = useState<string[]>([]);
  const [pick, setPick] = useState<string | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [session, setSession] = useState({ receipts: 0, payees: new Set<string>() });
  const hand = useRef<HTMLDivElement>(null);

  const order = useMemo(() => {
    const now = queue.filter((p) => !later.includes(p.key));
    const back = later.map((k) => queue.find((p) => p.key === k)).filter((p): p is SortPayee => !!p);
    return [...now, ...back];
  }, [queue, later]);

  const current = (pick && order.find((p) => p.key === pick)) || order[0] || null;
  const rest = order.filter((p) => p !== current);
  const charge = current?.mixed ? current.charges[0] : null;
  const guess = charge ? charge.guess : current ? (guessesOf(current)[0]?.category ?? null) : null;
  const splitNow = !!current && !current.mixed && split(current);

  const cats: Category[] = useMemo(() => {
    const g = categories.find((c) => c.key === guess);
    return g ? [g, ...categories.filter((c) => c !== g)] : categories;
  }, [categories, guess]);

  const spike = (category: string) => {
    if (!current || !hand.current) return;
    const ids = charge ? [charge.id] : current.charges.map((c) => c.id);
    onSpike(hand.current, category, ids);
    if (charge) ledger.sortCharge(charge.id, category);
    else ledger.sortPayee(current.key, category);
    setDone((d) => [...d.slice(-30), { key: current.key, ids }]);
    setSession((s) => ({ receipts: s.receipts + ids.length, payees: new Set([...s.payees, current.key]) }));
    if (!charge || current.charges.length === 1) setPick(null);
  };

  const undo = () => {
    const last = done.at(-1);
    if (!last) return;
    ledger.unsort(last.ids);
    setDone((d) => d.slice(0, -1));
    setSession((s) => ({ ...s, receipts: Math.max(0, s.receipts - last.ids.length) }));
    setLater((l) => l.filter((k) => k !== last.key));
    setPick(last.key);
  };

  const staple = () => current && ledger.setMixed(current.key, !current.mixed);
  const putBack = () => {
    if (!current) return;
    setLater((l) => [...l.filter((k) => k !== current.key), current.key]);
    setPick(null);
  };

  // Keys: Enter for the guess, 1–7 for a spindle, u to unstaple, z to undo, l for later.
  const keys = useRef({ spike, undo, staple, putBack, guess, categories, splitNow });
  keys.current = { spike, undo, staple, putBack, guess, categories, splitNow };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = keys.current;
      if (e.key === "Enter" && t.tagName !== "BUTTON") {
        e.preventDefault();
        if (k.splitNow) k.staple();
        else if (k.guess) k.spike(k.guess);
      }
      else if (/^[1-9]$/.test(e.key) && k.categories[Number(e.key) - 1]) k.spike(k.categories[Number(e.key) - 1]!.key);
      else if (e.key === "z") k.undo();
      else if (e.key === "u") k.staple();
      else if (e.key === "l") k.putBack();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  // The next bundle slides up into hand.
  const shownKey = current ? `${current.key}:${charge?.id ?? "all"}` : "none";
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!hand.current || reduced()) return;
    gsap.fromTo(hand.current, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, delay: 0.12, ease: "power2.out" });
  }, [shownKey]);

  const left = order.reduce((a, p) => a + p.n, 0);

  return (
    <section className="sp-traywrap" aria-label="To sort">
      <div className="sp-tray">
        <div className="sp-tray-floor">
          {rest.slice(0, 3).map((p, i) => (
            <button key={p.key} type="button" className="sp-peek" style={{ "--i": i } as React.CSSProperties} onClick={() => setPick(p.key)} title={`${p.name}: ${p.n}`}>
              <span>{short(p.name)}</span>
              <span>{p.n}</span>
            </button>
          ))}
          {current ? (
            <div ref={hand} className={`sp-hand ${current.mixed ? "sp-hand--loose" : current.n > 1 ? "sp-hand--bundle" : ""}`} style={{ "--sheets": Math.min(3, current.n - 1) } as React.CSSProperties}>
              {Array.from({ length: current.mixed ? Math.min(3, current.n - 1) : Math.min(3, current.n - 1) }, (_, i) => {
                const r = rng(`back:${current.key}:${i}`);
                const loose = current.mixed;
                const style = { transform: `translate(${((r() - 0.5) * (loose ? 26 : 6)).toFixed(1)}px, ${(-(i + 1) * (loose ? 5 : 3)).toFixed(1)}px) rotate(${((r() - 0.5) * (loose ? 9 : 2.4)).toFixed(2)}deg)`, zIndex: -1 - i };
                return (
                  <Paper key={i} seed={`back:${current.key}:${i}`} tilt={false} className="sp-receipt sp-back" style={style} teeth={46}>
                    <div />
                  </Paper>
                );
              })}
              {current.mixed && charge ? <Loose p={current} c={charge} cats={categories} /> : <Bundle p={current} cats={categories} />}
            </div>
          ) : (
            <Empty receipts={session.receipts} payees={session.payees.size} />
          )}
        </div>
        <div className="sp-lip">
          <Dymo text="IN" tape="black" size="sm" />
          <span className="sp-lip-count">{left ? `${left} ${left === 1 ? "RECEIPT" : "RECEIPTS"}` : ""}</span>
        </div>
      </div>

      {current && (
        <div className="sp-choices">
          <div className="sp-tapes">
            {splitNow && <DymoButton text="Unstaple" tape="black" size="lg" className="sp-split" onClick={staple} title="u" />}
            {cats.map((c) => (
              <DymoButton
                key={c.key}
                text={c.name}
                tape={tapeOf(c.key)}
                size={c.key === guess && !splitNow ? "lg" : "md"}
                className={c.key === guess ? "sp-guess" : ""}
                onClick={() => spike(c.key)}
                title={`${categories.indexOf(c) + 1}${c.key === guess ? " or Enter" : ""}`}
              />
            ))}
          </div>
          <div className="sp-acts">
            {(current.n > 1 && !splitNow) || current.mixed ? <DymoButton text={current.mixed ? "Staple" : "Unstaple"} tape="black" size="sm" onClick={staple} title="u" /> : null}
            {order.length > 1 && <DymoButton text="Later" tape="black" size="sm" onClick={putBack} title="l" />}
            {done.length > 0 && <DymoButton text="Undo" tape="black" size="sm" onClick={undo} title="z" />}
          </div>
        </div>
      )}
      {!current && done.length > 0 && (
        <div className="sp-acts">
          <DymoButton text="Undo" tape="black" size="sm" onClick={undo} title="z" />
        </div>
      )}
    </section>
  );
}

const catName = (cats: Category[], k: string | null) => cats.find((c) => c.key === k)?.name.toUpperCase() ?? "";

/** Claude's guesses across a payee's charges, most common first. */
export function guessesOf(p: SortPayee): { category: string; n: number }[] {
  const m = new Map<string, number>();
  for (const c of p.charges) if (c.guess) m.set(c.guess, (m.get(c.guess) ?? 0) + 1);
  return [...m].map(([category, n]) => ({ category, n })).sort((a, b) => b.n - a.n);
}

/** Claude's guesses disagree enough that one answer would be wrong for many of them. */
export const split = (p: SortPayee) => {
  const g = guessesOf(p);
  return g.length > 1 && g[1]!.n >= Math.max(2, p.n * 0.15);
};

function Bundle({ p, cats }: { p: SortPayee; cats: Category[] }) {
  const lines = [...p.charges].reverse();
  const guesses = guessesOf(p);
  const shown = lines.slice(0, p.n > 6 ? 5 : 6);
  return (
    <Paper seed={"bundle:" + p.key} className="sp-receipt sp-receipt--hand" teeth={46}>
      {p.n > 1 && <span className="sp-staple" aria-hidden />}
      <div className="sp-big">{p.name.toUpperCase()}</div>
      <Row l={`${p.n} ${p.n === 1 ? "RECEIPT" : "RECEIPTS"}`} r={span(p)} />
      <Dash />
      {shown.map((c) => (
        <Row key={c.id} l={dayDate(c.date).toUpperCase()} r={c.amount == null ? `${c.foreign_currency} ${figure(c.foreign_amount ?? 0)}` : figure(c.amount)} />
      ))}
      {lines.length > shown.length && <Row className="sp-faint" l={`··· ${lines.length - shown.length} MORE`} />}
      <Dash />
      <Row className="sp-total" l="TOTAL" r={figure(p.total)} />
      <Dash double />
      {guesses.length > 0 && (
        <div className="sp-claude">
          <span>CLAUDE</span>
          <span>
            {guesses.map((g) => (
              <span key={g.category}>
                {catName(cats, g.category)}
                {guesses.length > 1 ? ` ${g.n}` : ""}
              </span>
            ))}
          </span>
        </div>
      )}
    </Paper>
  );
}

function Loose({ p, c, cats }: { p: SortPayee; c: SortPayee["charges"][number]; cats: Category[] }) {
  const i = p.charges.indexOf(c);
  const r = rng("loose:" + c.id);
  return (
    <Paper seed={"loose:" + c.id} className="sp-receipt sp-receipt--hand sp-receipt--one" teeth={46} style={{ "--tilt": `${((r() - 0.5) * 2).toFixed(2)}deg` } as React.CSSProperties}>
      <Row l={<span className="sp-big">{p.name.toUpperCase()}</span>} r={<span className="sp-of">{p.n} LEFT</span>} />
      <Row l={dayDate(c.date).toUpperCase() + " " + c.date.slice(0, 4)} r={c.account === "bank" ? "BANK" : c.account === "card" ? "CARD" : c.account.toUpperCase()} />
      <Dash />
      <div className="sp-amount">{c.amount == null ? `${c.foreign_currency} ${figure(c.foreign_amount ?? 0)}` : figure(c.amount)}</div>
      <Dash double />
      {c.guess && (
        <div className="sp-claude">
          <span>CLAUDE</span>
          <span>{catName(cats, c.guess)}</span>
        </div>
      )}
      <span className="sp-idx" aria-hidden>
        {String(i + 1).padStart(3, "0")}
      </span>
    </Paper>
  );
}

/** The tray is empty: a slip prints out with what was sorted. */
function Empty({ receipts, payees }: { receipts: number; payees: number }) {
  const slip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!slip.current || !receipts || reduced()) return;
    const lines = slip.current.querySelectorAll(".sp-row, .sp-big, .sp-dash").length || 8;
    const tl = gsap.timeline();
    tl.fromTo(slip.current, { yPercent: -100 }, { yPercent: 0, duration: 1.5, ease: `steps(${lines * 2})` });
    tl.fromTo(slip.current, { rotate: 0 }, { rotate: -1.4, duration: 0.5, ease: "back.out(3)" });
    return () => void tl.kill();
  }, [receipts]);
  if (!receipts)
    return (
      <div className="sp-empty">
        <div className="sp-slot" aria-hidden />
        <Paper seed="empty" className="sp-receipt sp-receipt--slip" teeth={24}>
          <div className="sp-big sp-center">TRAY EMPTY</div>
        </Paper>
      </div>
    );
  return (
    <div className="sp-empty">
      <div className="sp-slot" aria-hidden />
      <div className="sp-feed">
        <div ref={slip}>
          <Paper seed="done" className="sp-receipt sp-receipt--slip" teeth={24}>
            <div className="sp-big sp-center">ALL SPIKED</div>
            <Dash />
            <Row l="RECEIPTS" r={String(receipts)} />
            <Row l="PAYEES" r={String(payees)} />
            <Dash double />
            <Row className="sp-faint" l={dayDate(today()).toUpperCase()} r={new Date().toTimeString().slice(0, 5)} />
          </Paper>
        </div>
      </div>
    </div>
  );
}
