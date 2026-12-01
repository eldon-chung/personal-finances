// The slice's data, for the design directions: loaded once from the API, then sorting and caps
// are applied here in memory, so every direction starts from the same real state and trying one
// changes nothing on the server. (The chosen direction writes through the API instead.)

import { useCallback, useEffect, useMemo, useState } from "react";
import { prevMonth, thisMonth, today } from "./clock.ts";

export interface Category {
  key: string;
  name: string;
  capped: boolean;
}

export interface Txn {
  id: number;
  date: string;
  posted: string | null;
  /** Cents; negative is money out (a charge), positive a refund */
  amount: number | null;
  foreign_currency: string | null;
  foreign_amount: number | null;
  /** As UOB wrote it */
  payee: string;
  /** As a person would say it */
  name: string;
  kind: "spend" | "refund";
  category: string | null;
  category_by: "rule" | "claude" | "eldon" | null;
  guess: string | null;
  status: "pending" | "posted" | "logged";
  /** card, bank, wallet (PayLah) or cash */
  account: string;
}

export interface SortCharge {
  id: number;
  date: string;
  /** Cents, positive for money out */
  amount: number | null;
  foreign_currency: string | null;
  foreign_amount: number | null;
  account: string;
  guess: string | null;
}

export interface SortPayee {
  key: string;
  name: string;
  payee: string;
  n: number;
  /** Cents spent */
  total: number;
  first: string;
  last: string;
  guesses: { category: string; n: number }[];
  mixed: boolean;
  charges: SortCharge[];
}

export interface Spent {
  category: string;
  name: string;
  capped: boolean;
  /** Cents spent in the month, refunds taken off */
  spent: number;
  n: number;
  cap: number | null;
  left: number | null;
}

export interface Month {
  /** YYYY-MM */
  month: string;
  spending: Spent[];
  /** Spending not sorted yet */
  unsorted: { n: number; spent: number };
  /** Of the unsorted, how much Claude guesses is each category's (cents) */
  waiting: Record<string, number>;
  /** All spending in the month, sorted or not */
  total: number;
}

export interface CapHistory {
  month: string;
  spent: number;
  /** Unsorted spending Claude guesses is this category's */
  waiting: number;
}

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? String(r.status));
  return j as T;
}

const spentOf = (t: Txn) => (t.amount == null ? 0 : -t.amount);

/** Everything the slice's screen shows. */
export function useLedger() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [txns, setTxns] = useState<Txn[] | null>(null);
  const [payees, setPayees] = useState<SortPayee[]>([]);
  const [caps, setCaps] = useState<Record<string, number | null>>({});
  const [mixed, setMixedKeys] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // StrictMode runs this twice; only the last load counts.
    let stale = false;
    (async () => {
      const m = await get<{ categories: { key: string; name: string; capped: number }[]; months: { month: string; spending: { category: string; cap: number | null }[] }[] }>("/api/months");
      const sort = await get<{ payees: SortPayee[] }>("/api/sort");
      const details = await Promise.all(m.months.map((x) => get<{ txns: Txn[] }>(`/api/months/${x.month}`)));
      if (stale) return;
      setCategories(m.categories.map((c) => ({ ...c, capped: !!c.capped })));
      const c: Record<string, number | null> = {};
      for (const s of m.months[0]?.spending ?? []) c[s.category] = s.cap;
      setCaps(c);
      // The dev clock hides what came after its day.
      const day = today();
      setPayees(sort.payees.map((p) => ({ ...p, charges: p.charges.filter((c) => c.date <= day) })).filter((p) => p.charges.length));
      setMixedKeys(Object.fromEntries(sort.payees.map((p) => [p.key, p.mixed])));
      setTxns(details.flatMap((d) => d.txns).filter((t) => t.date <= day));
    })().catch((e) => setError((e as Error).message));
    return () => {
      stale = true;
    };
  }, []);

  const byId = useMemo(() => new Map((txns ?? []).map((t) => [t.id, t])), [txns]);

  const months: Month[] = useMemo(() => {
    if (!txns) return [];
    const keys = [...new Set(txns.map((t) => t.date.slice(0, 7)))].sort().reverse();
    const now = thisMonth();
    if (!keys.includes(now) && keys.length && now > keys[0]!) keys.unshift(now);
    return keys.map((month) => {
      const ts = txns.filter((t) => t.date.startsWith(month));
      const spending = categories.map((c) => {
        const mine = ts.filter((t) => t.category === c.key);
        const spent = mine.reduce((a, t) => a + spentOf(t), 0);
        const cap = c.capped ? (caps[c.key] ?? null) : null;
        return { category: c.key, name: c.name, capped: c.capped, spent, n: mine.length, cap, left: cap == null ? null : cap - spent };
      });
      const un = ts.filter((t) => !t.category);
      const waiting: Record<string, number> = {};
      for (const t of un) if (t.guess) waiting[t.guess] = (waiting[t.guess] ?? 0) + spentOf(t);
      return { month, spending, unsorted: { n: un.length, spent: un.reduce((a, t) => a + spentOf(t), 0) }, waiting, total: ts.reduce((a, t) => a + spentOf(t), 0) };
    });
  }, [txns, categories, caps]);

  /** What's waiting to be sorted, by payee, most charges first. */
  const queue: SortPayee[] = useMemo(() => {
    return payees
      .map((p) => {
        const charges = p.charges.filter((c) => !byId.get(c.id)?.category);
        return { ...p, mixed: !!mixed[p.key], charges, n: charges.length, total: charges.reduce((a, c) => a + (c.amount ?? 0), 0) };
      })
      .filter((p) => p.n > 0)
      .sort((a, b) => b.n - a.n || b.total - a.total);
  }, [payees, byId, mixed]);

  const setCategoryOf = useCallback((ids: Set<number>, category: string) => {
    setTxns((ts) => ts && ts.map((t) => (ids.has(t.id) ? { ...t, category, category_by: "eldon" as const } : t)));
  }, []);

  /** One answer for a payee: all its waiting charges. */
  const sortPayee = useCallback(
    (key: string, category: string) => {
      const p = payees.find((x) => x.key === key);
      if (!p) return 0;
      const ids = new Set(p.charges.map((c) => c.id).filter((id) => !byId.get(id)?.category));
      setCategoryOf(ids, category);
      setMixedKeys((m) => ({ ...m, [key]: false }));
      return ids.size;
    },
    [payees, byId, setCategoryOf],
  );

  /** One charge (of a mixed payee, or any charge on the month's list). */
  const sortCharge = useCallback((id: number, category: string) => setCategoryOf(new Set([id]), category), [setCategoryOf]);

  /** Undo: back to unsorted. */
  const unsort = useCallback((ids: number[]) => {
    const s = new Set(ids);
    setTxns((ts) => ts && ts.map((t) => (s.has(t.id) ? { ...t, category: null, category_by: null } : t)));
  }, []);

  const setMixed = useCallback((key: string, value: boolean) => setMixedKeys((m) => ({ ...m, [key]: value })), []);

  /** Cents, or null to clear. */
  const setCap = useCallback((category: string, cents: number | null) => setCaps((c) => ({ ...c, [category]: cents })), []);

  /** The last n full months before this one, for a category: what was sorted into it, and what Claude guesses is waiting. */
  const history = useCallback(
    (category: string, n = 3): CapHistory[] => {
      const out: CapHistory[] = [];
      for (let i = n; i >= 1; i--) {
        const m = prevMonth(thisMonth(), i);
        const mo = months.find((x) => x.month === m);
        if (!mo) continue;
        out.push({ month: m, spent: mo.spending.find((s) => s.category === category)?.spent ?? 0, waiting: mo.waiting[category] ?? 0 });
      }
      return out;
    },
    [months],
  );

  /** A cap to start from: the average of the last 3 full months, sorted plus Claude's guesses, up to the next $10. */
  const suggestedCap = useCallback(
    (category: string) => {
      const h = history(category);
      if (!h.length) return null;
      const avg = h.reduce((a, x) => a + x.spent + x.waiting, 0) / h.length;
      return Math.ceil(avg / 1000) * 1000;
    },
    [history],
  );

  // ?caps=suggested: preview with caps set at the suggestion, for looking at the steady state
  const [previewed, setPreviewed] = useState(false);
  useEffect(() => {
    if (previewed || !txns || !categories.length) return;
    if (new URLSearchParams(location.search).get("caps") === "suggested") {
      const c: Record<string, number | null> = {};
      for (const cat of categories) if (cat.capped) c[cat.key] = suggestedCap(cat.key);
      setCaps(c);
    }
    setPreviewed(true);
  }, [previewed, txns, categories, suggestedCap]);

  const monthTxns = useCallback((month: string) => (txns ?? []).filter((t) => t.date.startsWith(month)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id)), [txns]);

  return {
    loading: !txns,
    error,
    categories,
    /** Newest first; this month first even when it has nothing yet */
    months,
    queue,
    caps,
    thisMonth: thisMonth(),
    monthTxns,
    txn: (id: number) => byId.get(id),
    history,
    suggestedCap,
    sortPayee,
    sortCharge,
    unsort,
    setMixed,
    setCap,
  };
}

export type Ledger = ReturnType<typeof useLedger>;
