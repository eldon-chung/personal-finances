// The screen's data: loaded from the API, with each change shown at once and written through,
// then everything reloaded, since one answer can sort a payee's other charges on the server.
// ?dry keeps changes in memory only (for screenshots); ?today= is the dev clock.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  /** Claude's guess, when it wasn't sure: filed under it, unconfirmed, until he answers */
  guess: string | null;
  status: "pending" | "posted" | "logged";
  /** From savings: the pot that paid (a set-aside, or a goal it bought); null for the goals' pool */
  pot_id: number | null;
  /** card, bank, wallet (PayLah) or cash */
  account: string;
  /** Where it was seen: a statement line (and its page), UOB's text, the bot, the page */
  sources: TxnSource[];
}

/** Filed by Claude without being sure, and not confirmed yet. It counts where it's filed. */
/** Several answers at once: what "Confirm all" sends. */
export interface Confirm {
  payees: { key: string; category: string }[];
  charges: { id: number; category: string }[];
  mixed: string[];
}

export const unconfirmed = (t: Pick<Txn, "category_by" | "guess">) => t.category_by === "claude" && t.guess != null;

/** The category for a charge paid from savings: chosen charge by charge, never for a whole payee. */
export const SAVINGS = "savings";

/** Still to look at: filed unconfirmed, or with no category at all (when Claude couldn't help). */
export const toConfirm = (t: Txn) => !t.category || unconfirmed(t);

/** A pot a charge from savings can come out of */
export interface PotRef {
  id: number;
  kind: "set-aside" | "goal";
  name: string;
  /** A goal a charge already bought */
  bought: boolean;
}

export interface TxnSource {
  /** card-download, bank-download, card-text, paynow-text, bot, or page */
  source: string;
  import_id: number | null;
  page: number | null;
  /** Whether the statement's PDF is kept, so the link opens it */
  file: boolean;
}

export interface Import {
  id: number;
  source: string;
  account: string;
  first_date: string | null;
  last_date: string | null;
  added: number;
  matched: number;
  known: number;
  /** When, in UTC: "2026-12-01 13:05:00" */
  at: string;
  name: string | null;
  file: boolean;
}

/** What an upload did */
export interface ImportResult {
  id: number;
  kind: "card" | "bank" | "dbs";
  lines: number;
  stray: number;
  added: number;
  matched: number;
  known: number;
  /** Claude sorted these; unsure of the rest */
  sorted: number;
  unsure: number;
  /** Claude's error, if it couldn't help */
  claude: string | null;
}

/** A payment he adds on the page */
export interface NewEntry {
  date: string;
  /** Cents, positive */
  amount: number;
  payee: string;
  category?: string;
  account: "wallet" | "cash";
}

/** A link to the page of the statement a charge is on, if its PDF is kept. */
export function statementLink(s: TxnSource): string | null {
  return s.import_id != null && s.file ? `/api/imports/${s.import_id}/file${s.page ? `#page=${s.page}` : ""}` : null;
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
  /** Spending in no category: only when Claude couldn't file it */
  unsorted: { n: number; spent: number };
  /** All spending in the month, less what was paid from savings */
  total: number;
}

export interface CapHistory {
  month: string;
  spent: number;
}

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? String(r.status));
  return j as T;
}

async function send<T>(method: string, url: string, body?: unknown, type = "application/json", headers: Record<string, string> = {}): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body === undefined ? headers : { "content-type": type, ...headers },
    body: body === undefined ? undefined : type === "application/json" ? JSON.stringify(body) : (body as BodyInit),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error ?? String(r.status));
  return j as T;
}

const dry = typeof location !== "undefined" && new URLSearchParams(location.search).has("dry");

const spentOf = (t: Txn) => (t.amount == null ? 0 : -t.amount);

/** Everything the slice's screen shows. */
export function useLedger() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [txns, setTxns] = useState<Txn[] | null>(null);
  const [payees, setPayees] = useState<SortPayee[]>([]);
  const [caps, setCaps] = useState<Record<string, number | null>>({});
  const [mixed, setMixedKeys] = useState<Record<string, boolean>>({});
  const [imports, setImports] = useState<Import[]>([]);
  const [pots, setPots] = useState<PotRef[]>([]);
  const [error, setError] = useState<string | null>(null);
  /** A write that failed: shown, and the screen reloaded to the server's state */
  const [problem, setProblem] = useState<string | null>(null);
  const loads = useRef(0);

  /** Loads everything; a later load wins over an earlier one still in flight. */
  const load = useCallback(async () => {
    const n = ++loads.current;
    const m = await get<{ categories: { key: string; name: string; capped: number }[]; months: { month: string; spending: { category: string; cap: number | null }[] }[] }>("/api/months");
    const [sort, imp, pt, details] = await Promise.all([
      get<{ payees: SortPayee[] }>("/api/sort"),
      get<{ imports: Import[] }>("/api/imports"),
      get<{ pots: PotRef[] }>("/api/pots"),
      Promise.all(m.months.map((x) => get<{ txns: Txn[] }>(`/api/months/${x.month}`))),
    ]);
    if (n !== loads.current) return;
    setCategories(m.categories.map((c) => ({ ...c, capped: !!c.capped })));
    const c: Record<string, number | null> = {};
    for (const s of m.months[0]?.spending ?? []) c[s.category] = s.cap;
    setCaps((prev) => (dry && Object.keys(prev).length ? prev : c));
    // The dev clock hides what came after its day.
    const day = today();
    setPayees(sort.payees.map((p) => ({ ...p, charges: p.charges.filter((c) => c.date <= day) })).filter((p) => p.charges.length));
    setMixedKeys(Object.fromEntries(sort.payees.map((p) => [p.key, p.mixed])));
    setImports(imp.imports);
    setPots(pt.pots);
    setTxns(details.flatMap((d) => d.txns).filter((t) => t.date <= day));
  }, []);

  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
    return () => {
      // StrictMode runs this twice; the later load wins.
      loads.current++;
    };
  }, [load]);

  /** Writes through to the server, then reloads; in dry mode, nothing is sent. */
  const write = useCallback(
    (fn: () => Promise<unknown>) => {
      if (dry) return;
      fn()
        .then(() => load())
        .catch((e) => {
          setProblem((e as Error).message);
          return load();
        })
        .catch((e) => setError((e as Error).message));
    },
    [load],
  );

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
      // The month's spending: what's paid from savings is apart (the Savings tab takes it from a pot)
      const total = ts.reduce((a, t) => a + (t.category === SAVINGS ? 0 : spentOf(t)), 0);
      return { month, spending, unsorted: { n: un.length, spent: un.reduce((a, t) => a + spentOf(t), 0) }, total };
    });
  }, [txns, categories, caps]);

  /** What's to confirm, by payee, most charges first. */
  const queue: SortPayee[] = useMemo(() => {
    const open = (id: number) => {
      const t = byId.get(id);
      return !t || toConfirm(t);
    };
    return payees
      .map((p) => {
        const charges = p.charges.filter((c) => open(c.id));
        return { ...p, mixed: !!mixed[p.key], charges, n: charges.length, total: charges.reduce((a, c) => a + (c.amount ?? 0), 0) };
      })
      .filter((p) => p.n > 0)
      .sort((a, b) => b.n - a.n || b.total - a.total);
  }, [payees, byId, mixed]);

  const setCategoryOf = useCallback((ids: Set<number>, category: string, pot: number | null = null) => {
    setTxns((ts) => ts && ts.map((t) => (ids.has(t.id) ? { ...t, category, category_by: "eldon" as const, pot_id: category === SAVINGS ? pot : null } : t)));
  }, []);

  /** One answer for a payee: all its charges still to confirm. */
  const sortPayee = useCallback(
    (key: string, category: string) => {
      const p = payees.find((x) => x.key === key);
      if (!p) return 0;
      const ids = new Set(p.charges.map((c) => c.id).filter((id) => { const t = byId.get(id); return !t || toConfirm(t); }));
      setCategoryOf(ids, category);
      setMixedKeys((m) => ({ ...m, [key]: false }));
      write(() => send("PUT", "/api/payees", { key, category }));
      return ids.size;
    },
    [payees, byId, setCategoryOf, write],
  );

  /** One charge (of a mixed payee, or any charge moved from the register). From savings: pot, the pot that paid (null: the pool). */
  const sortCharge = useCallback(
    (id: number, category: string, pot: number | null = null) => {
      setCategoryOf(new Set([id]), category, pot);
      write(() => send("PUT", `/api/txns/${id}/category`, category === SAVINGS ? { category, pot } : { category }));
    },
    [setCategoryOf, write],
  );

  /** Several answers at once ("Confirm all"): payees with one answer each, single charges, and payees marked mixed first. */
  const confirm = useCallback(
    (c: Confirm) => {
      const to = new Map<number, string>();
      for (const p of c.payees)
        for (const ch of payees.find((x) => x.key === p.key)?.charges ?? []) {
          const t = byId.get(ch.id);
          if (!t || toConfirm(t)) to.set(ch.id, p.category);
        }
      for (const x of c.charges) to.set(x.id, x.category);
      setTxns((ts) => ts && ts.map((t) => (to.has(t.id) ? { ...t, category: to.get(t.id)!, category_by: "eldon" as const } : t)));
      setMixedKeys((m) => ({ ...m, ...Object.fromEntries(c.mixed.map((k) => [k, true])), ...Object.fromEntries(c.payees.map((p) => [p.key, false])) }));
      write(() => send("POST", "/api/confirm", c));
      return to.size;
    },
    [payees, byId, write],
  );

  /**
   * Undo: back where Claude filed them, unconfirmed. With payees' keys, his answers for them are
   * taken back too; unmix, payees that what's undone had marked mixed.
   */
  const unsort = useCallback(
    (ids: number[], keys: string | string[] = [], unmix: string[] = []) => {
      const s = new Set(ids);
      setTxns((ts) => ts && ts.map((t) => (s.has(t.id) ? { ...t, category: t.guess, category_by: t.guess ? ("claude" as const) : null } : t)));
      if (unmix.length) setMixedKeys((m) => ({ ...m, ...Object.fromEntries(unmix.map((k) => [k, false])) }));
      write(() => send("POST", "/api/unsort", { ids, keys: typeof keys === "string" ? [keys] : keys, unmix }));
    },
    [write],
  );

  const setMixed = useCallback(
    (key: string, value: boolean) => {
      setMixedKeys((m) => ({ ...m, [key]: value }));
      write(() => send("PUT", "/api/payees", { key, mixed: value }));
    },
    [write],
  );

  /** Cents, or null to clear. */
  const setCap = useCallback(
    (category: string, cents: number | null) => {
      setCaps((c) => ({ ...c, [category]: cents }));
      write(() => send("PUT", `/api/caps/${category}`, { amount: cents }));
    },
    [write],
  );

  /** A payment he adds (PayLah or cash). Resolves once it's saved and the screen has reloaded. */
  const addEntry = useCallback(
    async (e: NewEntry) => {
      if (dry) {
        const t: Txn = { id: -Date.now(), date: e.date, posted: null, amount: -e.amount, foreign_currency: null, foreign_amount: null, payee: e.payee, name: e.payee, kind: "spend", category: e.category ?? null, category_by: e.category ? "eldon" : null, guess: null, status: "logged", pot_id: null, account: e.account, sources: [{ source: "page", import_id: null, page: null, file: false }] };
        setTxns((ts) => ts && [...ts, t]);
        return;
      }
      await send("POST", "/api/txns", e);
      await load();
    },
    [load],
  );

  /** Removes a payment he added. */
  const removeEntry = useCallback(
    async (id: number) => {
      setTxns((ts) => ts && ts.filter((t) => t.id !== id));
      if (dry) return;
      await send("DELETE", `/api/txns/${id}`).catch((e) => setProblem((e as Error).message));
      await load();
    },
    [load],
  );

  /** A UOB download (PDF) or DBS's export (.tsv or .csv), read and imported on the server. Throws with the server's reason if it can't be read. */
  const importFile = useCallback(
    async (file: File): Promise<ImportResult> => {
      const type = /\.pdf$/i.test(file.name) ? "application/pdf" : /\.csv$/i.test(file.name) ? "text/csv" : /\.(tsv|txt)$/i.test(file.name) ? "text/tab-separated-values" : null;
      // Dry: a made-up result after a moment, so the page's states can be looked at
      if (dry) {
        await new Promise((r) => setTimeout(r, 600));
        if (!type) throw new Error("That isn't a UOB PDF or DBS's export.");
        return { id: 0, kind: type === "application/pdf" ? "card" : "dbs", lines: 12, stray: 0, added: 3, matched: 1, known: 8, sorted: 2, unsure: 1, claude: null };
      }
      if (!type) throw new Error("That isn't a UOB PDF or DBS's export (.tsv or .csv).");
      const r = await send<ImportResult>("POST", "/api/import", file, type, { "x-file-name": encodeURIComponent(file.name) });
      await load();
      return r;
    },
    [load],
  );

  /** The last n full months before this one, for a category: what was spent in it. */
  const history = useCallback(
    (category: string, n = 3): CapHistory[] => {
      const out: CapHistory[] = [];
      for (let i = n; i >= 1; i--) {
        const m = prevMonth(thisMonth(), i);
        const mo = months.find((x) => x.month === m);
        if (!mo) continue;
        out.push({ month: m, spent: mo.spending.find((s) => s.category === category)?.spent ?? 0 });
      }
      return out;
    },
    [months],
  );

  /** A cap to start from: the average of the last 3 full months, up to the next $10. */
  const suggestedCap = useCallback(
    (category: string) => {
      const h = history(category);
      if (!h.length) return null;
      const avg = h.reduce((a, x) => a + x.spent, 0) / h.length;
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
    /** A write that failed, until dismissed */
    problem,
    dismissProblem: () => setProblem(null),
    imports,
    addEntry,
    removeEntry,
    importFile,
    pots,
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
    confirm,
    unsort,
    setMixed,
    setCap,
  };
}

export type Ledger = ReturnType<typeof useLedger>;
