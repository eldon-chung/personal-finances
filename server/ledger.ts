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
// - DBS shows a PayLah payment only as a top-up into his wallet. Each is a PayLah payment: it
//   meets the one he logged on the bot (same amount, a day apart at most), or comes in as
//   "PayLah", sorted one by one.

import { createHash } from "node:crypto";
import { tx, type Db } from "./db.ts";
import type { Statement, StatementLine } from "./parse/uob-statement.ts";
import type { UobText } from "./parse/uob-sms.ts";
import type { DbsHistory } from "./parse/dbs-history.ts";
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
  /** Claude's guess, when it wasn't sure: the charge is filed under it, unconfirmed, until Eldon answers */
  guess: string | null;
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

/** Payment processors and wallets that prefix the merchant's name ("SP ", "SMP_", "PAYPAL *"). */
const PREFIX = /^(?:SP|SMP|GRB|QAS|WL|PAYPAL|SQ|ZLR)\s*[*_ ]\s*/i;
const SUFFIX = /\s*(?:\bPTE\.?\s*(?:LTD|LT)?\.?\*?(?:\s+OD)?|\bPRIVATE LIM\w*|\bLTD\.?|\bSDN\b.*|\bINC\b.*|\bSG\s+MP|\bMP)\s*$/i;
const SMALL = new Set(["at", "of", "and", "the", "by", "a", "y", "de"]);

/**
 * A payee as a person would say it, for the screen and the bot: "Grab* A-9M56…" is "Grab",
 * "SP COWPRESSO COFFEE" is "Cowpresso Coffee", a PayNow line is "PayNow: Stripe Payments".
 */
export function payeeName(payee: string): string {
  let s = payeeOf(payee);
  const paynow = /^PAYNOW-FAST\b/i.test(s);
  if (paynow) s = s.replace(/^PAYNOW-FAST\s+(?:OTHR\s+)?/i, "");
  const giro = /^Inward DR - GIRO\s+/i.exec(s);
  if (giro) s = s.slice(giro[0].length).replace(/\bTAXS\b/i, "");
  // References and running numbers: a PayNow line keeps the words around its reference; any other
  // name ends where a long number starts. Short numbers ("68 Chicken", "KFC Vivo 573") stay.
  const long = (w: string) => /\d/.test(w) && !/^\d{1,4}$/.test(w);
  if (paynow || giro) s = s.split(" ").filter((w) => !long(w)).join(" ");
  else {
    const ws = s.split(" ");
    const i = ws.findIndex((w, j) => j > 0 && long(w));
    s = (i > 0 ? ws.slice(0, i) : ws).join(" ");
  }
  s = s.replace(/(\S)Singapore(\s+SG)?$/i, "$1").replace(/\s+SINGAPORE$/i, "").replace(/(\S[a-z])SG$/, "$1").replace(/(\.com)[A-Z]{2}$/i, "$1");
  s = s.replace(PREFIX, "").replace(/\*\s*[A-Z0-9-]*\d[A-Z0-9-]*\b/gi, "").replace(/\bA-[A-Z0-9]+\b/g, "");
  for (let i = 0; i < 3; i++) s = s.replace(SUFFIX, "").replace(/\s+(?:SG|N\/A)$/, "").trim();
  s = s.replace(/\s*\(\S*$/, "").replace(/[*_]+/g, " ").replace(/\s+/g, " ").replace(/[\s.,*-]+$/, "").replace(/\s+SIN$/i, "").trim();
  // Shouted names are set in title case; short initialisms ("FP", "WCP", "NUS") stay.
  const shouted = s === s.toUpperCase();
  const words = s.split(" ").map((w, i) => {
    if (!shouted) return w;
    const l = w.toLowerCase();
    if (i > 0 && SMALL.has(l)) return l;
    if (/^[A-Z]{2,3}$/.test(w) && (!/[AEIOU]/.test(w) || ["NUS", "JEM", "TSV", "CMA"].includes(w)) && !["MR", "DR"].includes(w)) return w;
    return l.replace(/(^|[-/&(@])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase()).replace(/^Mc([a-z])/, (_m, c: string) => "Mc" + c.toUpperCase());
  });
  const name = words.join(" ").replace(/ - /g, " · ") || payeeOf(payee);
  if (paynow) return name ? `PayNow: ${name}` : "PayNow";
  if (giro) return `GIRO: ${name}`;
  return name;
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

export function account(db: Db, kind: keyof typeof ACCOUNT_NAMES, last4: string | null, name: string = ACCOUNT_NAMES[kind]): number {
  const row = (last4 === null
    ? db.prepare("select id from accounts where kind = ? and last4 is null").get(kind)
    : db.prepare("select id from accounts where kind = ? and last4 = ?").get(kind, last4)) as { id: number } | undefined;
  if (row) return row.id;
  return Number(db.prepare("insert into accounts (kind, name, last4) values (?, ?, ?)").run(kind, name, last4).lastInsertRowid);
}

/* ---------- writing ---------- */

function ruleFor(db: Db, payee: string): string | null {
  const key = payeeKey(payee);
  if (isMixed(db, key)) return null;
  const r = db.prepare("select category from payee_rules where payee_key = ?").get(key) as { category: string } | undefined;
  return r?.category ?? null;
}

function addTxn(db: Db, t: Omit<Txn, "id" | "category" | "category_by" | "note" | "guess">): number {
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
  page?: number;
}

function addRecord(db: Db, txnId: number, r: Rec, importId: number | null) {
  db.prepare(
    `insert into records (txn_id, source, key, date, posted, amount, currency, text, ref, balance, import_id, page)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(txnId, r.source, r.key, r.date, r.posted, r.amount, r.currency, r.text, r.ref, r.balance, importId, r.page ?? null);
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

/** The PDF a statement came from, kept on the server: its sha256 (its name on disk) and what he called it. */
export interface StatementFile {
  sha: string;
  name: string | null;
}

export function importStatement(db: Db, s: Statement, file?: StatementFile): ImportResult {
  return tx(db, () => {
    const accountId = account(db, s.kind, s.account.last4);
    const dates = s.lines.map((l) => l.date).sort();
    const source: Source = s.kind === "card" ? "card-download" : "bank-download";
    const importId = Number(
      db
        .prepare("insert into imports (source, account_id, first_date, last_date, added, matched, known, file, name) values (?, ?, ?, ?, 0, 0, 0, ?, ?)")
        .run(source, accountId, dates[0] ?? null, dates.at(-1) ?? null, file?.sha ?? null, file?.name ?? null).lastInsertRowid,
    );
    const res: ImportResult = { importId, added: 0, matched: 0, known: 0, addedIds: [] };
    const keys = statementKeys(s);
    // Oldest first, so earlier charges claim earlier texts.
    const order = s.lines.map((_, i) => i).sort((a, b) => (s.lines[a]!.date < s.lines[b]!.date ? -1 : s.lines[a]!.date > s.lines[b]!.date ? 1 : b - a));
    for (const i of order) {
      const l = s.lines[i]!;
      const key = keys[i]!;
      if (known(db, key)) {
        // Imported before without its file (before PDFs were kept): it links to this one now.
        if (file) db.prepare("update records set import_id = ?, page = ? where key = ? and (import_id is null or import_id in (select id from imports where file is null))").run(importId, l.page, key);
        res.known++;
        continue;
      }
      const rec: Rec = { source, key, date: l.date, posted: s.kind === "card" ? l.posted : l.date, amount: l.amount, currency: "SGD", text: l.description, ref: l.ref, balance: l.balance, page: l.page };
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

/* ---------- DBS ---------- */

/** Keys for DBS's rows: by the row's own reference, or its day, amount and words. */
export function dbsKeys(h: DbsHistory): string[] {
  const seen = new Map<string, number>();
  return h.lines.map((l) => {
    const base = l.ref ? `dbs:${h.account.last4}:ref:${l.ref}:${l.amount}` : `dbs:${h.account.last4}:${l.date}:${l.amount}:${norm(l.description)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return `${base}#${n}`;
  });
}

/** PayLah's payee: more than one thing, so its charges are sorted one by one. */
export const PAYLAH = "PayLah";

export function importDbs(db: Db, h: DbsHistory, file?: StatementFile): ImportResult {
  return tx(db, () => {
    const bankId = account(db, "bank", h.account.last4, "DBS account");
    const walletId = account(db, "wallet", null);
    const dates = h.lines.map((l) => l.date).sort();
    const importId = Number(
      db
        .prepare("insert into imports (source, account_id, first_date, last_date, added, matched, known, file, name, balance) values ('bank-download', ?, ?, ?, 0, 0, 0, ?, ?, ?)")
        .run(bankId, dates[0] ?? null, h.asOf ?? dates.at(-1) ?? null, file?.sha ?? null, file?.name ?? null, h.asOf ? h.balance : null).lastInsertRowid,
    );
    db.prepare("insert into payee_mixed (payee_key) values (?) on conflict do nothing").run(payeeKey(PAYLAH));
    const res: ImportResult = { importId, added: 0, matched: 0, known: 0, addedIds: [] };
    const keys = dbsKeys(h);
    const order = h.lines.map((_, i) => i).sort((a, b) => (h.lines[a]!.date < h.lines[b]!.date ? -1 : h.lines[a]!.date > h.lines[b]!.date ? 1 : b - a));
    for (const i of order) {
      const l = h.lines[i]!;
      const key = keys[i]!;
      if (known(db, key)) {
        if (file) db.prepare("update records set import_id = ? where key = ? and (import_id is null or import_id in (select id from imports where file is null))").run(importId, key);
        res.known++;
        continue;
      }
      const rec: Rec = { source: "bank-download", key, date: l.date, posted: l.date, amount: l.amount, currency: "SGD", text: l.description, ref: l.ref, balance: null };
      if (l.kind === "paylah") {
        const [from, to] = around(l.date, 1);
        const logged = nearest(candidates(db, walletId, ["bot"], ["bank-download"], from, to).filter((t) => t.amount === l.amount), l.date);
        if (logged) {
          addRecord(db, logged.id, rec, importId);
          db.prepare("update txns set status = 'posted', posted = ? where id = ?").run(l.date, logged.id);
          res.matched++;
          continue;
        }
      }
      const t =
        l.kind === "paylah"
          ? { account_id: walletId, payee: PAYLAH, description: "PayLah payment", kind: "spend" as const }
          : l.kind === "interest"
            ? { account_id: bankId, payee: "DBS interest", description: "Interest", kind: "income" as const }
            : { account_id: bankId, payee: l.description, description: l.description, kind: l.amount < 0 ? ("spend" as const) : ("received" as const) };
      const id = addTxn(db, { ...t, date: l.date, posted: l.date, amount: l.amount, foreign_currency: null, foreign_amount: null, status: "posted" });
      addRecord(db, id, rec, importId);
      res.added++;
      res.addedIds.push(id);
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
 * A charge Claude filed without being sure, that Eldon hasn't confirmed: it counts in its category,
 * and is listed for him. (SQL, on txns.)
 */
export const UNCONFIRMED = "(category_by = 'claude' and guess is not null)";

/** Whether a payee is more than one thing (Grab: rides and food), so its charges are sorted one by one. */
export function isMixed(db: Db, key: string): boolean {
  return !!key && !!db.prepare("select 1 from payee_mixed where payee_key = ?").get(key);
}

/** The category for a charge paid from savings: one charge at a time, by Eldon, never a payee's rule. */
export const SAVINGS = "savings";

/**
 * Sets a transaction's category. Eldon's and Claude's choices also teach the payee's rule, and
 * the payee's other uncategorised (or rule-set) transactions follow it, unless the payee is
 * mixed. Eldon's own choices are never overwritten by Claude's. From savings is only ever his,
 * for this charge alone, with the pot that paid (null: the goals' pool).
 */
export function setCategory(db: Db, txnId: number, category: string, by: "claude" | "eldon", pot: number | null = null): number {
  return tx(db, () => {
    const t = db.prepare("select payee, category_by from txns where id = ?").get(txnId) as { payee: string; category_by: string | null } | undefined;
    if (!t) throw new Error("No such transaction");
    if (by === "claude" && (t.category_by === "eldon" || category === SAVINGS)) return 0;
    db.prepare("update txns set category = ?, category_by = ?, pot_id = ? where id = ?").run(category, by, category === SAVINGS ? pot : null, txnId);
    if (category === SAVINGS) return 1;
    const key = payeeKey(t.payee);
    if (!key || isMixed(db, key)) return 1;
    const rule = db.prepare("select by from payee_rules where payee_key = ?").get(key) as { by: string } | undefined;
    if (by === "claude" && rule?.by === "eldon") return 1;
    db.prepare("insert into payee_rules (payee_key, category, by) values (?, ?, ?) on conflict (payee_key) do update set category = excluded.category, by = excluded.by, at = datetime('now')").run(key, category, by);
    // Others from the same payee that nobody chose by hand: unsorted, set by the rule, or filed unconfirmed
    const others = db
      .prepare(`select id, payee from txns where id != ? and kind in ('spend', 'refund') and (category_by is null or category_by = 'rule' or ${UNCONFIRMED})`)
      .all(txnId) as { id: number; payee: string }[];
    let n = 1;
    for (const o of others)
      if (payeeKey(o.payee) === key) {
        db.prepare("update txns set category = ?, category_by = 'rule' where id = ?").run(category, o.id);
        n++;
      }
    return n;
  });
}

/**
 * Eldon's answer for a whole payee: its rule, and every charge from it that he hasn't sorted by
 * hand. A mixed payee stops being mixed. Returns how many charges changed.
 */
export function sortPayee(db: Db, key: string, category: string): number {
  if (category === SAVINGS) throw new Error("From savings is for one charge at a time.");
  return tx(db, () => {
    db.prepare("delete from payee_mixed where payee_key = ?").run(key);
    db.prepare("insert into payee_rules (payee_key, category, by) values (?, ?, 'eldon') on conflict (payee_key) do update set category = excluded.category, by = 'eldon', at = datetime('now')").run(key, category);
    const rows = db.prepare("select id, payee from txns where kind in ('spend', 'refund') and (category_by is null or category_by != 'eldon')").all() as { id: number; payee: string }[];
    let n = 0;
    for (const r of rows)
      if (payeeKey(r.payee) === key) {
        db.prepare("update txns set category = ?, category_by = 'eldon' where id = ?").run(category, r.id);
        n++;
      }
    return n;
  });
}

export interface Confirm {
  /** One answer for each of these payees */
  payees: { key: string; category: string }[];
  /** Single charges, from mixed payees */
  charges: { id: number; category: string }[];
  /** Payees to mark mixed first (Claude filed their charges in more than one place) */
  mixed: string[];
}

/** Several answers at once, his "Confirm all", in one go. Returns how many charges changed. */
export function confirm(db: Db, c: Confirm): number {
  return tx(db, () => {
    for (const k of c.mixed) setMixed(db, k, true);
    let n = 0;
    for (const p of c.payees) n += sortPayee(db, p.key, p.category);
    for (const x of c.charges) n += Number(db.prepare("update txns set category = ?, category_by = 'eldon', pot_id = null where id = ? and kind in ('spend', 'refund')").run(x.category, x.id).changes);
    return n;
  });
}

/** Marks a payee as more than one thing (or not). A mixed payee has no rule: each charge is asked about. */
export function setMixed(db: Db, key: string, mixed: boolean) {
  tx(db, () => {
    if (mixed) {
      db.prepare("insert into payee_mixed (payee_key) values (?) on conflict do nothing").run(key);
      db.prepare("delete from payee_rules where payee_key = ?").run(key);
    } else db.prepare("delete from payee_mixed where payee_key = ?").run(key);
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

export interface SortCharge {
  id: number;
  date: string;
  /** Cents, positive for money out (a refund is negative) */
  amount: number | null;
  foreign_currency: string | null;
  foreign_amount: number | null;
  account: string;
  guess: string | null;
}

export interface SortPayee {
  key: string;
  /** As a person would say it */
  name: string;
  /** The payee as UOB wrote it, on its most recent charge */
  payee: string;
  n: number;
  /** Cents spent, refunds taken off */
  total: number;
  first: string;
  last: string;
  /** Claude's guesses across its charges, most common first */
  guesses: { category: string; n: number }[];
  mixed: boolean;
  charges: SortCharge[];
}

/** Spending to confirm (filed unconfirmed, or with no category), by payee: the most charges first, then the most money. */
export function sortQueue(db: Db): SortPayee[] {
  const rows = db
    .prepare(
      `select t.id, t.date, t.amount, t.foreign_currency, t.foreign_amount, t.payee, t.guess, a.kind as account
       from txns t join accounts a on a.id = t.account_id
       where t.kind in ('spend', 'refund') and (t.category is null or (t.category_by = 'claude' and t.guess is not null)) order by t.date, t.id`,
    )
    .all() as unknown as (SortCharge & { payee: string })[];
  const groups = new Map<string, SortPayee>();
  for (const r of rows) {
    const key = payeeKey(r.payee) || r.payee;
    let g = groups.get(key);
    if (!g) {
      g = { key, name: "", payee: r.payee, n: 0, total: 0, first: r.date, last: r.date, guesses: [], mixed: isMixed(db, key), charges: [] };
      groups.set(key, g);
    }
    g.n++;
    g.total += r.amount == null ? 0 : -r.amount;
    g.last = r.date;
    g.payee = r.payee;
    g.charges.push({ id: r.id, date: r.date, amount: r.amount == null ? null : -r.amount, foreign_currency: r.foreign_currency, foreign_amount: r.foreign_amount, account: r.account, guess: r.guess });
  }
  const out = [...groups.values()];
  for (const g of out) {
    g.name = payeeName(g.payee);
    const c = new Map<string, number>();
    for (const x of g.charges) if (x.guess) c.set(x.guess, (c.get(x.guess) ?? 0) + 1);
    g.guesses = [...c].map(([category, n]) => ({ category, n })).sort((a, b) => b.n - a.n);
  }
  return out.sort((a, b) => b.n - a.n || b.total - a.total);
}

/**
 * Undo: charges back to where Claude filed them, unconfirmed (or to unsorted, when it had no
 * guess). With payees' keys, his answers for them are taken back too; unmix: payees marked mixed
 * by what's undone.
 */
export function unsort(db: Db, ids: number[], keys: string | string[] = [], unmix: string[] = []): number {
  return tx(db, () => {
    let n = 0;
    for (const id of ids)
      n += Number(
        db.prepare("update txns set category = guess, category_by = case when guess is null then null else 'claude' end, pot_id = null where id = ? and kind in ('spend', 'refund')").run(id).changes,
      );
    for (const key of typeof keys === "string" ? [keys] : keys) db.prepare("delete from payee_rules where payee_key = ? and by = 'eldon'").run(key);
    for (const key of unmix) setMixed(db, key, false);
    return n;
  });
}

/** Removes a payment he logged (on the bot or the page). Charges from UOB can't be removed. */
export function removeEntry(db: Db, id: number): boolean {
  return Number(db.prepare("delete from txns where id = ? and status = 'logged'").run(id).changes) > 0;
}

export interface ImportRow {
  id: number;
  source: string;
  account: string;
  first_date: string | null;
  last_date: string | null;
  added: number;
  matched: number;
  known: number;
  at: string;
  name: string | null;
  /** Whether its PDF is kept, so it can be opened */
  file: boolean;
}

/** Every statement imported, newest first. */
export function imports(db: Db): ImportRow[] {
  const rows = db
    .prepare(
      `select i.id, i.source, a.name as account, i.first_date, i.last_date, i.added, i.matched, i.known, i.at, i.name, i.file is not null as file
       from imports i left join accounts a on a.id = i.account_id order by i.id desc`,
    )
    .all() as unknown as (Omit<ImportRow, "file"> & { file: number })[];
  return rows.map((r) => ({ ...r, file: !!r.file }));
}

export interface TxnSource {
  /** card-download, bank-download, card-text, paynow-text, bot, or page (logged on the page) */
  source: string;
  /** The statement it's on, and the page, when its PDF is kept */
  import_id: number | null;
  page: number | null;
  file: boolean;
}

/** Where each charge was seen: its statement line (and page), UOB's text, the bot. */
export function sources(db: Db, txnIds: number[]): Map<number, TxnSource[]> {
  const out = new Map<number, TxnSource[]>();
  if (!txnIds.length) return out;
  const rows = db
    .prepare(
      `select r.txn_id, case when r.source = 'bot' and r.key like 'page:%' then 'page' else r.source end as source, r.import_id, r.page, i.file is not null as file
       from records r left join imports i on i.id = r.import_id
       where r.txn_id in (${txnIds.map(() => "?").join(",")}) order by r.id`,
    )
    .all(...txnIds) as { txn_id: number; source: string; import_id: number | null; page: number | null; file: number }[];
  for (const r of rows) {
    const list = out.get(r.txn_id) ?? [];
    list.push({ source: r.source, import_id: r.import_id, page: r.page, file: !!r.file });
    out.set(r.txn_id, list);
  }
  return out;
}

/** The kept PDF for an import, by its sha256. */
export function importFile(db: Db, id: number): { sha: string; name: string | null } | null {
  const r = db.prepare("select file, name from imports where id = ?").get(id) as { file: string | null; name: string | null } | undefined;
  return r?.file ? { sha: r.file, name: r.name } : null;
}
