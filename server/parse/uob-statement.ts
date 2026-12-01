// UOB's "Account Statement Details" download, for the card and the bank account alike.
//
// Written from scrambled copies (docs/product.md, "How the parsers get built"). The layout, as
// `pdftotext -layout` gives it:
// - Each page starts with a header (Account Number, Account Type, Statement Period, and on the
//   card the Statement Balance), then the column titles, and ends with a © line and "Page n of m".
// - Card: transaction date, posting date (blank while pending), description, an optional foreign
//   currency and amount, then "SGD" and the amount. Credits are negative. A long month pushes the
//   year onto the next line, with the description's next line beside it. Posted charges end with
//   "Ref No: …"; card payments have none.
// - Bank: date, description, withdrawal, deposit and the available balance after it, newest
//   first. The description's other lines follow, indented.

import { cents, isoDate, month } from "./text.ts";

export type StatementKind = "card" | "bank";

export interface StatementLine {
  /** 1-based line of the text where the entry starts, for diagnostics */
  line: number;
  date: string;
  /** Card: the posting date, or null while pending. Bank: the date */
  posted: string | null;
  description: string;
  /** Cents, signed for the account: negative is money out (a card charge, a withdrawal) */
  amount: number;
  /** A charge in another currency: that currency and its amount in cents, positive */
  foreign: { currency: string; amount: number } | null;
  /** Card: the reference number. Posted charges have one; payments and pending charges don't */
  ref: string | null;
  /** Bank: the available balance after this entry, in cents */
  balance: number | null;
  /** The page of the PDF it starts on, read from the footers ("Page 1 of 3"), for linking to it */
  page: number;
}

export interface Statement {
  kind: StatementKind;
  account: { last4: string; type: string };
  period: { from: string; to: string };
  /** Card: the statement balance in cents, positive when owed */
  balance: number | null;
  lines: StatementLine[];
  /** Lines (1-based) that are neither an entry, a part of one, nor the page's header or footer */
  stray: number[];
}

const AMT = String.raw`-?[\d,]+\.\d{2}`;
const DATE = String.raw`(\d{1,2}) ([A-Za-z]{3,9})(?: (\d{4}))?`;
const CARD_POSTED = new RegExp(String.raw`^${DATE}\s{2,}${DATE}\s{2,}(\S.*?)\s+(?:([A-Z]{3})\s+(${AMT})\s+)?SGD\s+(${AMT})\s*$`);
const CARD_PENDING = new RegExp(String.raw`^${DATE}\s{2,}(\S.*?)\s+(?:([A-Z]{3})\s+(${AMT})\s+)?SGD\s+(${AMT})\s*$`);
const BANK_ROW = new RegExp(String.raw`^${DATE}\s{2,}(\S.*?)\s+(${AMT})\s+(${AMT})\s+(${AMT})\s+SGD\s*$`);

const HEADER = /^(Account Statement Details\s*$|Account Number\s*:|Account Type\s*:|Statement Period\s*:|Statement Balance\s*:|TRANSACTION\b|DATE\b)|^\s+TYPE\s+\(FOREIGN\)\s+TYPE\s*$/;
const FOOTER = /©|\bPage \d+ of \d+\s*$/;

/** An entry being read: its dates may still be waiting for their years. */
interface Open {
  entry: StatementLine;
  parts: string[];
  /** Day and month of each date still missing its year: the transaction date, then the posting date */
  waiting: { which: "date" | "posted"; day: number; mon: number }[];
  /** No line after the entry's first has been read yet */
  next: boolean;
}

export function parseUobStatement(text: string): Statement {
  const lines = text.replaceAll("\f", "").split("\n");
  const kind = detectKind(lines);
  const head = readHeader(lines, kind);
  const out: StatementLine[] = [];
  const stray: number[] = [];
  let open: Open | null = null;

  const close = () => {
    if (!open) return;
    if (open.waiting.length) throw new Error(`Line ${open.entry.line}: no year for its date`);
    open.entry.description = open.parts.join(" ").replace(/\s+/g, " ").trim();
    // The bank has one date; it stands for both.
    if (kind === "bank") open.entry.posted = open.entry.date;
    out.push(open.entry);
    open = null;
  };

  let page = 1;
  lines.forEach((l, i) => {
    const n = i + 1;
    const foot = /\bPage (\d+) of \d+\s*$/.exec(l);
    if (foot) page = Number(foot[1]) + 1;
    if (!l.trim() || HEADER.test(l) || FOOTER.test(l)) return;
    const started = kind === "card" ? cardRow(l, n) : bankRow(l, n);
    if (started) {
      close();
      started.entry.page = page;
      open = started;
      return;
    }
    if (!open) {
      stray.push(n);
      return;
    }
    let rest = l;
    // The years a long month pushed down: on the entry's next line, under their dates, in column
    // order. When only the posting date wrapped, its year is indented under the posting column.
    if (open.waiting.length && open.next) {
      while (open.waiting.length) {
        const m = /^\s*(\d{4})(\s+|$)/.exec(rest);
        if (!m) break;
        const w = open.waiting.shift()!;
        const d = isoDate(Number(m[1]), w.mon, w.day);
        if (!d) throw new Error(`Line ${n}: not a date`);
        open.entry[w.which] = d;
        rest = rest.slice(m[0].length);
      }
    }
    open.next = false;
    rest = rest.trim();
    const ref = /^Ref No:\s*(\S+)$/.exec(rest);
    if (ref) open.entry.ref = ref[1]!;
    else if (rest) open.parts.push(rest);
  });
  close();

  return { kind, ...head, lines: out, stray };
}

function detectKind(lines: string[]): StatementKind {
  for (const l of lines) {
    if (/^TRANSACTION\s+POSTING\b/.test(l)) return "card";
    if (/^TRANSACTION\b.*\bWITHDRAWAL\s+DEPOSIT\b/.test(l)) return "bank";
  }
  throw new Error("Not a UOB Account Statement Details download");
}

function readHeader(lines: string[], kind: StatementKind) {
  const field = (name: string) => {
    for (const l of lines) {
      const m = new RegExp(String.raw`^${name}\s*:\s*(.*?)\s*$`).exec(l);
      if (m) return m[1]!;
    }
    throw new Error(`No ${name}`);
  };
  const number = field("Account Number").replace(/\D/g, "");
  if (number.length < 4) throw new Error("No account number");
  const p = /^(\d{1,2}) ([A-Za-z]+) (\d{4}) To (\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(field("Statement Period"));
  const from = p && isoDate(Number(p[3]), month(p[2]!), Number(p[1]));
  const to = p && isoDate(Number(p[6]), month(p[5]!), Number(p[4]));
  if (!from || !to) throw new Error("Can't read the statement period");
  let balance: number | null = null;
  if (kind === "card") {
    const b = /^(-?[\d,]+\.\d{2})\s*SGD$/.exec(field("Statement Balance"));
    balance = b ? cents(b[1]!) : null;
  }
  return { account: { last4: number.slice(-4), type: field("Account Type") }, period: { from, to }, balance };
}

/** Day, month and maybe year from a DATE match at `at`; null if the month isn't one. */
function dateAt(m: RegExpExecArray, at: number) {
  const day = Number(m[at]);
  const mon = month(m[at + 1]!);
  if (!mon) return null;
  const year = m[at + 2] ? Number(m[at + 2]) : null;
  return { day, mon, year };
}

function begin(n: number, d: { day: number; mon: number; year: number | null }, p: typeof d | null): Open | null {
  const waiting: Open["waiting"] = [];
  const resolve = (x: typeof d, which: "date" | "posted") => {
    if (x.year == null) {
      waiting.push({ which, day: x.day, mon: x.mon });
      return "";
    }
    return isoDate(x.year, x.mon, x.day);
  };
  const date = resolve(d, "date");
  const posted = p ? resolve(p, "posted") : null;
  if (date === null || (p && posted === null)) return null;
  return {
    entry: { line: n, date, posted, description: "", amount: 0, foreign: null, ref: null, balance: null, page: 1 },
    parts: [],
    waiting,
    next: true,
  };
}

function cardRow(l: string, n: number): Open | null {
  let m = CARD_POSTED.exec(l);
  let d = m && dateAt(m, 1);
  let p = m && dateAt(m, 4);
  let at = 7;
  if (!m || !d || !p) {
    // Pending: no posting date. (Also a description that merely starts like a date.)
    m = CARD_PENDING.exec(l);
    d = m && dateAt(m, 1);
    p = null;
    at = 4;
  }
  if (!m || !d) return null;
  const o = begin(n, d, p);
  if (!o) return null;
  o.parts.push(m[at]!);
  if (m[at + 1]) o.entry.foreign = { currency: m[at + 1]!, amount: Math.abs(cents(m[at + 2]!)) };
  // The statement shows a charge as positive; for the account it's money out.
  o.entry.amount = -cents(m[at + 3]!);
  return o;
}

function bankRow(l: string, n: number): Open | null {
  const m = BANK_ROW.exec(l);
  const d = m && dateAt(m, 1);
  if (!m || !d) return null;
  const o = begin(n, d, null);
  if (!o) return null;
  o.parts.push(m[4]!);
  const out = cents(m[5]!);
  const into = cents(m[6]!);
  if (out && into) throw new Error(`Line ${n}: both a withdrawal and a deposit`);
  o.entry.amount = into - out;
  o.entry.balance = cents(m[7]!);
  return o;
}

/**
 * The bank's own check: each entry's balance is the one before it plus its amount.
 * Returns the lines where that fails (empty when it all adds up).
 */
export function balanceBreaks(s: Statement): number[] {
  const ls = s.lines;
  if (ls.length < 2) return [];
  // Newest first, as downloaded; but go by the dates in case a download runs the other way.
  const newestFirst = ls[0]!.date >= ls[ls.length - 1]!.date;
  const chrono = newestFirst ? [...ls].reverse() : ls;
  const breaks: number[] = [];
  for (let i = 1; i < chrono.length; i++) {
    const before = chrono[i - 1]!, e = chrono[i]!;
    if (before.balance! + e.amount !== e.balance) breaks.push(e.line);
  }
  return breaks.sort((a, b) => a - b);
}
