// DBS digibank's transaction history export (docs/product.md, "Getting data in"): a few lines
// about the account, then a row for each transaction. It comes tab-separated
// ("transaction_history_DDMMYYYY_HHMMSS.tsv"), and may come as CSV; both are read here.
//
//   Account Details For:  DBS … Account 123-456789-0
//   Statement as at:      03 Dec 2026
//   Ledger Balance:       SGD 1234.56
//   Transaction Date | Value Date | Statement Code | Description | … | Currency | Debit Amount | Credit Amount
//
// PayLah payments show only as top-ups from the account into his wallet ("… TO PAYLAH! : …"),
// with the amount and day but not who was paid. Interest is a credit once a month.

export interface DbsLine {
  /** YYYY-MM-DD */
  date: string;
  /** Cents: negative out of the account, positive in */
  amount: number;
  description: string;
  kind: "paylah" | "interest" | "other";
  /** The row's own reference, when it has one */
  ref: string | null;
  /** 1-based line in the file, to look up in the scrambled copy */
  line: number;
}

export interface DbsHistory {
  account: { name: string; last4: string };
  /** The day the export was made: it covers up to here */
  asOf: string | null;
  /** The ledger balance then, in cents */
  balance: number | null;
  lines: DbsLine[];
  /** Rows that couldn't be read, or weren't in SGD (line numbers) */
  stray: number[];
}

const MON: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

/** "03 Dec 2026" → "2026-12-03" */
export function dbsDate(s: string): string | null {
  const m = /^(\d{1,2})[ -]([A-Za-z]{3})[ -](\d{4})$/.exec(s.trim());
  const mm = m && MON[m[2]!.toLowerCase()];
  return m && mm ? `${m[3]}-${mm}-${m[1]!.padStart(2, "0")}` : null;
}

/** "12.5" or "1,234.56" → cents; null when it isn't a plain amount. */
export function dbsCents(s: string): number | null {
  const t = s.replace(/[,\s]/g, "").replace(/^SGD/i, "");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(t);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

/** One row: split on tabs, or as CSV (quoted fields may hold commas and doubled quotes). */
function cells(line: string, tabs: boolean): string[] {
  if (tabs) return line.split("\t").map((c) => c.trim());
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (q) {
      if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") out.push(cur.trim()), (cur = "");
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Whether a text is DBS's export (its first lines name the account, then the columns). */
export function isDbsHistory(text: string): boolean {
  const head = text.slice(0, 4000);
  return /^﻿?"?Account Details For:/m.test(head) && /^"?Transaction Date"?[\t,]/m.test(head);
}

export function parseDbsHistory(text: string): DbsHistory {
  const rows = text.replace(/^﻿/, "").split(/\r?\n/);
  const tabs = rows.some((r) => r.startsWith("Transaction Date\t"));
  const all = rows.map((r) => cells(r, tabs));
  const field = (label: string) => all.find((r) => r[0]?.replace(/:$/, "").toLowerCase() === label.toLowerCase())?.[1] ?? null;

  const acct = field("Account Details For");
  if (!acct) throw new Error("no account line");
  const num = /(\d[\d-]{5,}\d)\s*$/.exec(acct);
  if (!num) throw new Error("no account number");
  const digits = num[1]!.replace(/\D/g, "");
  const name = acct.slice(0, num.index).replace(/\s+Account\s*$/i, "").trim() || "DBS";
  const asOfText = field("Statement as at");
  const bal = field("Ledger Balance");

  const head = all.findIndex((r) => r[0] === "Transaction Date");
  if (head < 0) throw new Error("no column headings");
  const cols = all[head]!;
  const col = (name: string) => cols.findIndex((c) => c.toLowerCase() === name.toLowerCase());
  const at = { date: col("Transaction Date"), desc: col("Description"), cur: col("Currency"), debit: col("Debit Amount"), credit: col("Credit Amount") };
  for (const [k, v] of Object.entries(at)) if (v < 0) throw new Error(`no ${k} column`);
  // The last reference column is the row's own (the one before it can be the same on every row).
  const refCol = cols.reduce((last, c, i) => (/reference$/i.test(c) ? i : last), -1);

  const lines: DbsLine[] = [];
  const stray: number[] = [];
  all.slice(head + 1).forEach((r, i) => {
    const line = head + 2 + i;
    if (!r.some((c) => c)) return;
    const date = dbsDate(r[at.date] ?? "");
    const out = r[at.debit] ? dbsCents(r[at.debit]!) : null;
    const inn = r[at.credit] ? dbsCents(r[at.credit]!) : null;
    if (!date || (out == null) === (inn == null) || (r[at.cur] && r[at.cur] !== "SGD")) {
      stray.push(line);
      return;
    }
    const description = (r[at.desc] ?? "").replace(/\s+/g, " ").trim();
    const kind = /\bTO PAYLAH!/i.test(description) && out != null ? "paylah" : r.some((c) => /\binterest\b/i.test(c)) && inn != null ? "interest" : "other";
    lines.push({ date, amount: out != null ? -out : inn!, description, kind, ref: refCol >= 0 && r[refCol] ? r[refCol]! : null, line });
  });
  return {
    account: { name, last4: digits.slice(-4) },
    asOf: asOfText ? dbsDate(asOfText) : null,
    balance: bal ? dbsCents(bal) : null,
    lines,
    stray,
  };
}
