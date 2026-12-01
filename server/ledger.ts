// Getting data in: statements, UOB's texts and bot entries become transactions, each charge once.
//
// The rules (docs/product.md, "Each charge counts once"):
// - Every record has a key; the same record seen again (an overlapping download, a text shared
//   twice) is skipped.
// - A card text and its statement line match on amount, a date a day apart at most, and the
//   merchant (the text's is the statement's, less its location). So do a PayNow text and its bank
//   line, on amount and date, with the recipient as a tie-break.
// - A pending card line becomes posted when a later download has it posted.
// - Card payments (on both sides) are transfers, the moomoo direct debit is investing, and the
//   salary, interest and card rebates are income.

import { createHash } from "node:crypto";
import { tx, type Db } from "./db.ts";
import type { Statement, StatementLine } from "./parse/uob-statement.ts";
import type { UobText } from "./parse/uob-sms.ts";
import { daysBetween } from "./parse/text.ts";

export type Kind = "spend" | "refund" | "income" | "received" | "transfer" | "invest";
type Source = "card-download" | "bank-download" | "card-text" | "paynow-text" | "bot";

export interface Txn {
  id: number;
  account_id: number;
  date: string;
  posted: string | null;
  amount: number | null;
  foreign_currency: string | null;
  foreign_amount: number | null;
  payee: string;
  description: string;
  kind: Kind;
  category: string | null;
  category_by: "rule" | "claude" | "eldon" | null;
  status: "pending" | "posted" | "logged";
  note: string | null;
}

export interface ImportResult {
  importId: number;
  /** New transactions */
  added: number;
  /** Records that joined a transaction already here from another source (a text, a pending line) */
  matched: number;
  /** Records already imported */
  known: number;
  /** The transactions this import added, for categorising */
  addedIds: number[];
}

/* ---------- names ---------- */

const COUNTRIES = new Set(["SG", "US", "GB", "IE", "NL", "AU", "HK", "JP", "MY", "CN", "DE", "FR", "LU", "CA", "KR", "TW", "TH", "ID", "IN", "SE", "CH"]);

/** A card description without the location UOB appends ("… Singapore SG"). */
export function payeeOf(description: string): string {
  let s = description.replace(/\s+/g, " ").trim();
  s = s.replace(/\s+singapore(\s+sg)?$/i, "");
  const m = /^(.*\S)\s+([A-Z]{2})$/.exec(s);
  if (m && COUNTRIES.has(m[2]!) && m[1]!.includes(" ")) s = m[1]!;
  return s.trim();
}

/**
 * What a payee is called for rules: upper case, words only, and no word with a digit in it, so
 * fares and orders with running numbers ("BUS/MRT 123456789") share one key.
 */
export function payeeKey(payee: string): string {
  return payeeOf(payee)
    .toUpperCase()
    .split(/\s+/)
    .filter((w) => !/\d/.test(w))
    .join(" ")
    .replace(/[^A-Z]+/g, " ")
    .trim();
}

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

/** Whether a text's merchant is the statement's (one starts the other, punctuation aside). */
function samePayee(a: string, b: string): boolean {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x.startsWith(y) || y.startsWith(x));
}

/* ---------- what kind of money ---------- */

export function cardKind(l: StatementLine): Kind {
  if (l.amount < 0) return "spend";
  if (l.ref) return "refund";
  if (/\bREBATE\b/i.test(l.description)) return "income";
  return "transfer"; // paying the card
}

export function bankKind(l: StatementLine): Kind {
  const d = l.description;
  if (l.amount < 0) {
    if (/^Bill Payment\b.*\bCard payment\b/i.test(d)) return "transfer";
    if (/moomoo/i.test(d)) return "invest";
    return "spend";
  }
  if (/\bSalary Payment\b|\bInterest\b|\bREBATE\b/i.test(d)) return "income";
  return "received";
}

/* ---------- accounts ---------- */

const ACCOUNT_NAMES = { card: "UOB card", bank: "UOB account", wallet: "PayLah", cash: "Cash" } as const;

export function account(db: Db, kind: keyof typeof ACCOUNT_NAMES, last4: string | null): number {
  const row = (last4 === null
    ? db.prepare("select id from accounts where kind = ? and last4 is null").get(kind)
    : db.prepare("select id from accounts where kind = ? and last4 = ?").get(kind, last4)) as { id: number } | undefined;
  if (row) return row.id;
  return Number(db.prepare("insert into accounts (kind, name, last4) values (?, ?, ?)").run(kind, ACCOUNT_NAMES[kind], last4).lastInsertRowid);
}

/* ---------- writing ---------- */

function ruleFor(db: Db, payee: string): string | null {
  const r = db.prepare("select category from payee_rules where payee_key = ?").get(payeeKey(payee)) as { category: string } | undefined;
  return r?.category ?? null;
}

function addTxn(db: Db, t: Omit<Txn, "id" | "category" | "category_by" | "note">): number {
  const category = t.kind === "spend" || t.kind === "refund" ? ruleFor(db, t.payee) : null;
  return Number(
    db
      .prepare(
        `insert into txns (account_id, date, posted, amount, foreign_currency, foreign_amount, payee, description, kind, category, category_by, status)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(t.account_id, t.date, t.posted, t.amount, t.foreign_currency, t.foreign_amount, t.payee, t.description, t.kind, category, category ? "rule" : null, t.status).lastInsertRowid,
  );
}

interface Rec {
  source: Source;
  key: string;
  date: string;
  posted: string | null;
  amount: number;
  currency: string;
  text: string;
  ref: string | null;
  balance: number | null;
}

function addRecord(db: Db, txnId: number, r: Rec, importId: number | null) {
  db.prepare(
    `insert into records (txn_id, source, key, date, posted, amount, currency, text, ref, balance, import_id)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(txnId, r.source, r.key, r.date, r.posted, r.amount, r.currency, r.text, r.ref, r.balance, importId);
}

const known = (db: Db, key: string) => !!db.prepare("select 1 from records where key = ?").get(key);

/** Transactions on an account that have a record from `has` and none from `lacks`. */
function candidates(db: Db, accountId: number, has: Source[], lacks: Source[], from: string, to: string): (Txn & { rec_text: string; rec_date: string; rec_amount: number; rec_currency: string; rec_posted: string | null })[] {
  const q = (xs: Source[]) => xs.map((x) => `'${x}'`).join(",");
  return db
    .prepare(
      `select t.*, r.text as rec_text, r.date as rec_date, r.amount as rec_amount, r.currency as rec_currency, r.posted as rec_posted
       from txns t join records r on r.txn_id = t.id and r.source in (${q(has)})
       where t.account_id = ? and r.date between ? and ?
         and not exists (select 1 from records x where x.txn_id = t.id and x.source in (${q(lacks)}))
       order by t.id`,
    )
    .all(accountId, from, to) as never;
}

const around = (d: string, days: number) => {
  const t = Date.parse(d);
  const f = (x: number) => new Date(x).toISOString().slice(0, 10);
  return [f(t - days * 864e5), f(t + days * 864e5)] as const;
};

/** Of several candidates, the one on the same day first, then the earliest. */
function nearest<T extends { rec_date: string }>(xs: T[], date: string): T | undefined {
  return [...xs].sort((a, b) => Math.abs(daysBetween(date, a.rec_date)) - Math.abs(daysBetween(date, b.rec_date)))[0];
}

/* ---------- statements ---------- */

/** Keys for a download's lines. Identical lines (the same charge twice) are told apart by order. */
export function statementKeys(s: Statement): string[] {
  const seen = new Map<string, number>();
  return s.lines.map((l) => {
    const d = norm(l.description);
    const base =
      s.kind === "bank"
        ? `bank:${s.account.last4}:${l.date}:${l.amount}:${l.balance}:${d}`
        : l.ref
          ? `card:${s.account.last4}:ref:${l.ref}:${l.posted}:${l.amount}`
          : l.posted
            ? `card:${s.account.last4}:${l.date}:${l.posted}:${l.amount}:${d}`
            : `card:${s.account.last4}:pending:${l.date}:${l.amount}:${d}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}#${n}`;
  });
}

export function importStatement(db: Db, s: Statement): ImportResult {
  return tx(db, () => {
    const accountId = account(db, s.kind, s.account.last4);
    const dates = s.lines.map((l) => l.date).sort();
    const source: Source = s.kind === "card" ? "card-download" : "bank-download";
    const importId = Number(
      db.prepare("insert into imports (source, account_id, first_date, last_date, added, matched, known) values (?, ?, ?, ?, 0, 0, 0)").run(source, accountId, dates[0] ?? null, dates.at(-1) ?? null).lastInsertRowid,
    );
    const res: ImportResult = { importId, added: 0, matched: 0, known: 0, addedIds: [] };
    const keys = statementKeys(s);
    // Oldest first, so earlier charges claim earlier texts.
    const order = s.lines.map((_, i) => i).sort((a, b) => (s.lines[a]!.date < s.lines[b]!.date ? -1 : s.lines[a]!.date > s.lines[b]!.date ? 1 : b - a));
    for (const i of order) {
      const l = s.lines[i]!;
      const key = keys[i]!;
      if (known(db, key)) {
        res.known++;
        continue;
      }
      const rec: Rec = { source, key, date: l.date, posted: s.kind === "card" ? l.posted : l.date, amount: l.amount, currency: "SGD", text: l.description, ref: l.ref, balance: l.balance };
      const match = s.kind === "card" ? matchCardLine(db, accountId, l) : matchBankLine(db, accountId, l);
      if (match) {
        addRecord(db, match.id, rec, importId);
        const fromText = !db.prepare("select 1 from records where txn_id = ? and source = 'card-download' and key != ?").get(match.id, key);
        db.prepare(
          `update txns set amount = ?, posted = coalesce(?, posted), status = case when ? is not null then 'posted' else status end,
             description = case when ? then ? else description end where id = ?`,
        ).run(l.amount, s.kind === "card" ? l.posted : l.date, s.kind === "card" ? l.posted : l.date, fromText ? 1 : 0, l.description, match.id);
        res.matched++;
      } else {
        const id = addTxn(db, {
          account_id: accountId,
          date: l.date,
          posted: s.kind === "card" ? l.posted : l.date,
          amount: l.amount,
          foreign_currency: l.foreign?.currency ?? null,
          foreign_amount: l.foreign?.amount ?? null,
          payee: s.kind === "card" ? payeeOf(l.description) : l.description,
          description: l.description,
          kind: s.kind === "card" ? cardKind(l) : bankKind(l),
          status: s.kind === "card" && !l.posted ? "pending" : "posted",
        });
        addRecord(db, id, rec, importId);
        res.added++;
        res.addedIds.push(id);
      }
    }
    db.prepare("update imports set added = ?, matched = ?, known = ? where id = ?").run(res.added, res.matched, res.known, importId);
    return res;
  });
}

function matchCardLine(db: Db, accountId: number, l: StatementLine) {
  const [from, to] = around(l.date, 1);
  // A charge pending in an earlier download, now posted
  if (l.posted) {
    const pend = db
      .prepare(
        `select t.*, r.text as rec_text, r.date as rec_date from txns t join records r on r.txn_id = t.id and r.source = 'card-download' and r.posted is null
         where t.account_id = ? and r.date = ? and r.amount = ?
           and not exists (select 1 from records x where x.txn_id = t.id and x.source = 'card-download' and x.posted is not null)
         order by t.id`,
      )
      .all(accountId, l.date, l.amount) as unknown as (Txn & { rec_text: string; rec_date: string })[];
    const p = pend.find((x) => norm(x.rec_text) === norm(l.description)) ?? pend[0];
    if (p) return p;
  }
  // A charge Eldon shared the text of
  const texts = candidates(db, accountId, ["card-text"], ["card-download"], from, to).filter((t) =>
    l.foreign ? t.rec_currency === l.foreign.currency && t.rec_amount === -l.foreign.amount : t.rec_currency === "SGD" && t.rec_amount === l.amount,
  );
  return nearest(texts.filter((t) => samePayee(t.rec_text, payeeOf(l.description))), l.date);
}

function matchBankLine(db: Db, accountId: number, l: StatementLine) {
  if (l.amount >= 0 || !/^PAYNOW\b/i.test(l.description)) return undefined;
  const [from, to] = around(l.date, 1);
  const texts = candidates(db, accountId, ["paynow-text"], ["bank-download"], from, to).filter((t) => t.rec_amount === l.amount);
  const named = texts.filter((t) => norm(l.description).includes(norm(t.rec_text)));
  return nearest(named.length ? named : texts, l.date);
}

/* ---------- UOB's texts ---------- */

/** The same text, shared again, has the same key. */
export function textKey(t: UobText): string {
  const id = [t.kind, t.date, t.time, t.currency, t.amount, t.payee, t.tail, t.last4].join("|");
  return "text:" + createHash("sha256").update(id).digest("hex").slice(0, 32);
}

export interface TextResult {
  txnId: number;
  /** added: a new charge; matched: already here from a statement; known: this text was shared before */
  status: "added" | "matched" | "known";
}

export function importText(db: Db, t: UobText): TextResult {
  const key = textKey(t);
  return tx(db, () => {
    const prior = db.prepare("select txn_id from records where key = ?").get(key) as { txn_id: number } | undefined;
    if (prior) return { txnId: prior.txn_id, status: "known" as const };
    const card = t.kind === "card";
    const accountId = account(db, card ? "card" : "bank", t.last4);
    const amount = -t.amount;
    const source: Source = card ? "card-text" : "paynow-text";
    const rec: Rec = { source, key, date: t.date, posted: null, amount, currency: t.currency, text: t.payee, ref: null, balance: null };
    const [from, to] = around(t.date, 1);
    let match;
    if (card) {
      const lines = candidates(db, accountId, ["card-download"], ["card-text"], from, to).filter((x) =>
        t.currency === "SGD" ? x.rec_amount === amount : x.foreign_currency === t.currency && x.foreign_amount === t.amount,
      );
      match = nearest(lines.filter((x) => samePayee(t.payee, payeeOf(x.rec_text))), t.date);
    } else {
      const lines = candidates(db, accountId, ["bank-download"], ["paynow-text"], from, to).filter((x) => x.rec_amount === amount && /^PAYNOW\b/i.test(x.rec_text));
      const named = lines.filter((x) => norm(x.rec_text).includes(norm(t.payee)));
      match = nearest(named.length ? named : lines, t.date);
    }
    if (match) {
      addRecord(db, match.id, rec, null);
      // The text's name is the cleaner one.
      db.prepare("update txns set payee = ? where id = ?").run(t.payee, match.id);
      return { txnId: match.id, status: "matched" as const };
    }
    const id = addTxn(db, {
      account_id: accountId,
      date: t.date,
      posted: null,
      amount: t.currency === "SGD" ? amount : null,
      foreign_currency: t.currency === "SGD" ? null : t.currency,
      foreign_amount: t.currency === "SGD" ? null : t.amount,
      payee: t.payee,
      description: t.payee,
      kind: "spend",
      status: "pending",
    });
    addRecord(db, id, rec, null);
    return { txnId: id, status: "added" as const };
  });
}

/* ---------- the bot ---------- */

export interface Entry {
  /** Where it was paid from */
  account: "wallet" | "cash";
  date: string;
  /** Cents, positive: what he paid */
  amount: number;
  payee: string;
  category?: string;
  /** The bot message it came from, so a repeat delivery isn't logged twice */
  key: string;
}

export function logEntry(db: Db, e: Entry): number {
  return tx(db, () => {
    const prior = db.prepare("select txn_id from records where key = ?").get(e.key) as { txn_id: number } | undefined;
    if (prior) return prior.txn_id;
    const accountId = account(db, e.account, null);
    const id = addTxn(db, { account_id: accountId, date: e.date, posted: null, amount: -e.amount, foreign_currency: null, foreign_amount: null, payee: e.payee, description: e.payee, kind: "spend", status: "logged" });
    if (e.category) db.prepare("update txns set category = ?, category_by = 'eldon' where id = ?").run(e.category, id);
    addRecord(db, id, { source: "bot", key: e.key, date: e.date, posted: null, amount: -e.amount, currency: "SGD", text: e.payee, ref: null, balance: null }, null);
    return id;
  });
}

/* ---------- categories ---------- */

/**
 * Sets a transaction's category. Eldon's and Claude's choices also teach the payee's rule, and
 * the payee's other uncategorised (or rule-set) transactions follow it. Eldon's own choices are
 * never overwritten by Claude's.
 */
export function setCategory(db: Db, txnId: number, category: string, by: "claude" | "eldon"): number {
  return tx(db, () => {
    const t = db.prepare("select payee, category_by from txns where id = ?").get(txnId) as { payee: string; category_by: string | null } | undefined;
    if (!t) throw new Error("No such transaction");
    if (by === "claude" && t.category_by === "eldon") return 0;
    db.prepare("update txns set category = ?, category_by = ? where id = ?").run(category, by, txnId);
    const key = payeeKey(t.payee);
    if (!key) return 1;
    const rule = db.prepare("select by from payee_rules where payee_key = ?").get(key) as { by: string } | undefined;
    if (by === "claude" && rule?.by === "eldon") return 1;
    db.prepare("insert into payee_rules (payee_key, category, by) values (?, ?, ?) on conflict (payee_key) do update set category = excluded.category, by = excluded.by, at = datetime('now')").run(key, category, by);
    // Others from the same payee that nobody chose by hand
    const others = db.prepare("select id, payee from txns where id != ? and kind in ('spend', 'refund') and (category_by is null or category_by = 'rule')").all(txnId) as { id: number; payee: string }[];
    let n = 1;
    for (const o of others)
      if (payeeKey(o.payee) === key) {
        db.prepare("update txns set category = ?, category_by = 'rule' where id = ?").run(category, o.id);
        n++;
      }
    return n;
  });
}

/* ---------- reading ---------- */

export interface Spent {
  category: string;
  name: string;
  capped: boolean;
  /** Cents spent this month, refunds taken off */
  spent: number;
  cap: number | null;
  left: number | null;
}

/** Spending by category in a month (YYYY-MM), with the caps and what's left under them. */
export function monthSpending(db: Db, month: string): Spent[] {
  const rows = db
    .prepare(
      `select c.key as category, c.name, c.capped, coalesce(-sum(t.amount), 0) as spent, caps.amount as cap
       from categories c
       left join txns t on t.category = c.key and t.kind in ('spend', 'refund') and t.amount is not null and substr(t.date, 1, 7) = ?
       left join caps on caps.category = c.key
       group by c.key order by c.sort`,
    )
    .all(month) as { category: string; name: string; capped: number; spent: number; cap: number | null }[];
  return rows.map((r) => ({ ...r, capped: !!r.capped, left: r.cap == null ? null : r.cap - r.spent }));
}

/** Spending not yet in a category, this month. */
export function uncategorised(db: Db, month?: string): Txn[] {
  return db
    .prepare(`select * from txns where kind in ('spend', 'refund') and category is null ${month ? "and substr(date, 1, 7) = ?" : ""} order by date, id`)
    .all(...(month ? [month] : [])) as unknown as Txn[];
}
