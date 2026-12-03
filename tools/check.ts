// Runs the parsers on Eldon's real documents and prints only counts, pass or fail, and line
// numbers (to look up in the scrambled copy). Never any text, amount or name from a document.
//
// Usage: node tools/check.ts FILE...   (PDF downloads from UOB, DBS's .tsv or .csv export, or .txt
// files of UOB's texts)

import { readFile } from "node:fs/promises";
import { balanceBreaks, parseUobStatement } from "../server/parse/uob-statement.ts";
import { parseUobTexts } from "../server/parse/uob-sms.ts";
import { daysBetween, pdfText } from "../server/parse/text.ts";
import type { Statement } from "../server/parse/uob-statement.ts";
import { isDbsHistory, parseDbsHistory } from "../server/parse/dbs-history.ts";

const read: Statement[] = [];

const ok = (b: boolean) => (b ? "PASS" : "FAIL");
const lines = (ns: number[]) => (ns.length ? ` (lines ${ns.slice(0, 20).join(", ")}${ns.length > 20 ? ", …" : ""})` : "");

for (const file of process.argv.slice(2)) {
  const name = file.split("/").pop();
  try {
    if (file.toLowerCase().endsWith(".pdf")) read.push(await statement(file));
    else if (isDbsHistory(await readFile(file, "utf8"))) await dbs(file);
    else await texts(file);
  } catch (e) {
    // An error's message may quote the document, so only its first words go out.
    console.log(`${name}: ERROR ${String((e as Error).message).split(":")[0]}`);
  }
}
crossCheck();

async function statement(file: string): Promise<Statement> {
  const text = await pdfText(file);
  const s = parseUobStatement(text);
  const ls = s.lines;
  const name = file.split("/").pop();
  console.log(`\n${name}: ${s.kind}, ${text.split("\n").length} text lines, ${ls.length} entries`);

  // Every line that starts like a date should have started an entry.
  const starts = new Set(ls.map((l) => l.line));
  const dateLike = text.split("\n").flatMap((l, i) => (/^\d{1,2} [A-Za-z]{3,9}\b/.test(l) ? [i + 1] : []));
  const missed = dateLike.filter((n) => !starts.has(n));
  console.log(`  every dated line read: ${ok(!missed.length)}${lines(missed)}`);
  console.log(`  stray lines: ${s.stray.length}${lines(s.stray)}`);
  // The card download holds more than its stated period, so this is for information.
  const before = ls.filter((l) => l.date < s.period.from).length;
  const after = ls.filter((l) => l.date > s.period.to).length;
  console.log(`  entries before the stated period: ${before}, after it: ${after}`);
  const empty = ls.filter((l) => !l.description);
  console.log(`  every entry has a description: ${ok(!empty.length)}${lines(empty.map((l) => l.line))}`);

  if (s.kind === "bank") {
    const b = balanceBreaks(s);
    console.log(`  running balance follows on every entry: ${ok(!b.length)}${lines(b)}`);
    console.log(`  money in: ${ls.filter((l) => l.amount > 0).length}, money out: ${ls.filter((l) => l.amount < 0).length}, zero: ${ls.filter((l) => l.amount === 0).length}`);
    return s;
  }

  const pending = ls.filter((l) => !l.posted);
  const posted = ls.filter((l) => l.posted);
  const refs = posted.filter((l) => l.ref).map((l) => l.ref);
  console.log(`  pending: ${pending.length}, posted: ${posted.length} (${refs.length} with a reference)`);
  // A reference can repeat (the same charge settled in parts), so the key adds the posting date and amount.
  const keys = posted.filter((l) => l.ref).map((l) => `${l.ref}|${l.posted}|${l.amount}`);
  console.log(`  reference, posting date and amount unique: ${ok(new Set(keys).size === keys.length)}; references repeated: ${refs.length - new Set(refs).size}`);
  const noRefDebit = posted.filter((l) => !l.ref && l.amount < 0);
  console.log(`  posted charges without a reference: ${noRefDebit.length}${lines(noRefDebit.map((l) => l.line))}`);
  console.log(`  credits: ${ls.filter((l) => l.amount > 0).length} (${posted.filter((l) => l.amount > 0 && !l.ref).length} without a reference), foreign: ${ls.filter((l) => l.foreign).length}`);
  const late = posted.filter((l) => l.posted! < l.date);
  console.log(`  posted on or after the charge: ${ok(!late.length)}${lines(late.map((l) => l.line))}`);

  // The statement balance isn't a sum of the download's lines (it's the last bill, which includes
  // charges from before the download starts), so the card is checked against the bank instead.
  console.log(`  statement balance read: ${ok(s.balance !== null)}`);
  return s;
}

/** The bank's card bill payments against the card's payments: same amount, within 3 days. */
function crossCheck() {
  const card = read.find((s) => s.kind === "card");
  const bank = read.find((s) => s.kind === "bank");
  if (!card || !bank) return;
  const lo = bank.lines.at(-1)!.date, hi = bank.lines[0]!.date;
  const pays = card.lines.filter((l) => l.amount > 0 && !l.ref && l.date >= lo && l.date <= hi);
  const bills = bank.lines.filter((l) => /^Bill Payment\b/i.test(l.description));
  const used = new Set<(typeof pays)[0]>();
  let matched = 0;
  for (const b of bills) {
    const m = pays.find((p) => !used.has(p) && p.amount === -b.amount && Math.abs(daysBetween(b.date, p.date)) <= 3);
    if (m) used.add(m), matched++;
  }
  console.log(`\ncross-check: the bank's ${bills.length} card bill payments match the card's payments: ${ok(matched === bills.length && pays.length === bills.length)} (${matched} matched, ${pays.length} card payments in the bank's dates)`);
}

async function dbs(file: string) {
  const raw = await readFile(file, "utf8");
  const h = parseDbsHistory(raw);
  const name = file.split("/").pop();
  const rows = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  const head = rows.findIndex((r) => /^"?Transaction Date/.test(r));
  const dated = rows.flatMap((r, i) => (i > head && /^"?\d{1,2} [A-Za-z]{3} \d{4}/.test(r) ? [i + 1] : []));
  const read = new Set(h.lines.map((l) => l.line));
  const missed = dated.filter((n) => !read.has(n) && !h.stray.includes(n));
  console.log(`\n${name}: DBS, ${h.lines.length} entries`);
  console.log(`  account read: ${ok(!!h.account.last4)}, day read: ${ok(!!h.asOf)}, balance read: ${ok(h.balance !== null)}`);
  console.log(`  every dated row read: ${ok(!missed.length)}${lines(missed)}`);
  console.log(`  stray rows: ${h.stray.length}${lines(h.stray)}`);
  const by = (k: string) => h.lines.filter((l) => l.kind === k);
  console.log(`  PayLah top-ups: ${by("paylah").length}, interest: ${by("interest").length}, other: ${by("other").length}${lines(by("other").map((l) => l.line))}`);
  console.log(`  money in: ${h.lines.filter((l) => l.amount > 0).length}, out: ${h.lines.filter((l) => l.amount < 0).length}`);
  const refs = h.lines.filter((l) => l.ref).map((l) => l.ref);
  console.log(`  references unique: ${ok(new Set(refs).size === refs.length)} (${refs.length} rows with one)`);
  console.log(`  nothing after the day it was made: ${ok(!h.lines.some((l) => h.asOf && l.date > h.asOf))}`);
}

async function texts(file: string) {
  const raw = await readFile(file, "utf8");
  const found = parseUobTexts(raw);
  const name = file.split("/").pop();
  const blocks = raw.split(/\n\s*\n/).filter((b) => b.trim()).length;
  console.log(`\n${name}: ${found.length} UOB texts read from ${blocks} block(s): ${found.map((t) => t.kind).join(", ") || "none"}`);
  for (const t of found) {
    const day = Number(t.date.slice(8));
    console.log(`  ${t.kind}: date read ${ok(!!t.date)}${t.kind === "card" ? `, day/month unambiguous: ${day > 12 ? "yes" : "no"}` : ""}, payee read: ${ok(t.payee.length > 0)}`);
  }
}
