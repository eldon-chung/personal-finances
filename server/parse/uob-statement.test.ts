import { test } from "node:test";
import assert from "node:assert/strict";
import { balanceBreaks, parseUobStatement } from "./uob-statement.ts";
import { BANK, CARD, CARD_HEAD } from "./fixtures.ts";

test("card: pending, posted, payments, foreign charges, refunds and a page break", () => {
  const s = parseUobStatement(CARD);
  assert.equal(s.kind, "card");
  assert.deepEqual(s.account, { last4: "4444", type: "UOB TEST CARD" });
  assert.deepEqual(s.period, { from: "2026-09-01", to: "2026-11-30" });
  assert.equal(s.balance, 12345);
  assert.deepEqual(s.stray, []);
  const by = (d: string) => s.lines.find((l) => l.description.startsWith(d))!;
  assert.equal(s.lines.length, 10);

  assert.deepEqual(by("KOPI"), { line: 10, date: "2026-11-29", posted: null, description: "KOPI CORNER Singapore SG", amount: -420, foreign: null, ref: null, balance: null, page: 1 });
  assert.equal(by("SOMEWHERE").description, "SOMEWHERE FAR AWAY - BRANCH NAME SG");
  assert.equal(by("SOMEWHERE").posted, null);

  const g = by("TEST GROCER");
  assert.deepEqual([g.date, g.posted, g.amount, g.ref], ["2026-11-27", "2026-11-28", -5670, "12345678901234567890123"]);
  assert.equal(by("LONG NAME").description, "LONG NAME BOOKS (DIGITAL SG");
  assert.equal(by("LONG NAME").ref, "12345678901234567890124");

  const pay = by("PAYMT");
  assert.deepEqual([pay.amount, pay.ref, pay.description], [50000, null, "PAYMT THRU E-BANK/HOMEB/CYBERB (EP05)"]);

  const f = by("WEBSHOP");
  assert.deepEqual(f.foreign, { currency: "USD", amount: 1500 });
  assert.equal(f.amount, -2010);
  assert.equal(f.description, "WEBSHOP.COM WEBSHOP.COM US");

  assert.equal(by("SPLIT").ref, "12345678901234567890128");
  assert.equal(by("TEST REFUND").amount, 1200);
  assert.deepEqual([by("NOODLE").date, by("NOODLE").posted], ["2026-10-02", "2026-10-03"]);
  // The page each starts on, from the footers: SPLIT starts on page 1 and ends on page 2.
  assert.deepEqual([by("SPLIT").page, by("TEST REFUND").page], [1, 2]);
  // Only the posting date's year wrapped, indented under its column.
  assert.deepEqual([by("MONTH END").date, by("MONTH END").posted, by("MONTH END").ref], ["2026-08-31", "2026-09-01", "12345678901234567890129"]);
});

test("bank: entries, their running balance, and a page break", () => {
  const s = parseUobStatement(BANK);
  assert.equal(s.kind, "bank");
  assert.deepEqual(s.account, { last4: "7890", type: "Test Account" });
  assert.equal(s.balance, null);
  assert.deepEqual(s.stray, []);
  assert.equal(s.lines.length, 4);
  const [pn, bill, sal, int] = s.lines;
  assert.deepEqual(pn, { line: 9, date: "2026-11-28", posted: "2026-11-28", description: "PAYNOW-FAST OTHR REF123ABC SOME SHOP PTE LTD", amount: -4000, foreign: null, ref: null, balance: 246000, page: 1 });
  assert.equal(bill!.amount, -100000);
  assert.equal(sal!.amount, 350000);
  assert.equal(sal!.description, "Inward CR - GIRO 12345678 SALA Salary Payment Test Employer");
  assert.equal(int!.amount, 0);
  assert.deepEqual(balanceBreaks(s), []);
});

test("bank: a balance that doesn't follow is caught", () => {
  const s = parseUobStatement(BANK.replace("2,500.00 SGD", "2,510.00 SGD"));
  assert.deepEqual(balanceBreaks(s), [9, 13]);
});

test("a line that belongs to nothing is reported, not dropped", () => {
  const s = parseUobStatement(CARD_HEAD + "\nSOMETHING ODD\n29 November                     KOPI CORNER SG     SGD    4.20\n2026\n");
  assert.deepEqual(s.stray, [10]);
  assert.equal(s.lines.length, 1);
});

test("other documents are refused", () => {
  assert.throws(() => parseUobStatement("Payslip\nBasic Salary 1,000.00\n"), /Not a UOB/);
});
