import { test } from "node:test";
import assert from "node:assert/strict";
import { dbsCents, dbsDate, isDbsHistory, parseDbsHistory } from "./dbs-history.ts";

// Made up, in the layout of DBS digibank's export.
const HEAD = [
  ["Account Details For:", "DBS Example Savings Account 012-345678-9"],
  ["Statement as at:", "03 Dec 2026"],
  [],
  ["Currency:", "SGD - Singapore Dollar"],
  [],
  ["Available Balance:", "SGD 812.40"],
  ["Ledger Balance:", "SGD 812.40"],
  [],
  ["Transaction Date", "Value Date", "Statement Code", "Description", "Supplementary Code", "Supplementary Code Description", "Client Reference", "Additional Reference", "Status", "Currency", "Debit Amount", "Credit Amount"],
];
const ROWS = [
  ["02 Dec 2026", "", "ABC", "TOP-UP TO PAYLAH! : 91234567 AB123456789012345678", "TOP-UP TO PAYLAH! :", "Others", "91234567", "AB123456789012345678", "Settled", "SGD", "5.8", ""],
  ["30 Nov 2026", "", "INTRT", "", "", "Interest Earned", "", "", "Settled", "SGD", "", "0.07"],
  ["28 Nov 2026", "", "ABC", "TOP-UP TO PAYLAH! : someone XY99887766554433", "TOP-UP TO PAYLAH! :", "Others", "someone", "XY99887766554433", "Settled", "SGD", "1,204.5", ""],
  ["27 Nov 2026", "", "XYZ", "SOMETHING ELSE", "", "", "", "", "Settled", "USD", "3", ""],
  ["26 Nov 2026", "", "XYZ", "FUNDS IN", "", "", "", "R1", "Settled", "SGD", "", "300"],
];

const tsv = [...HEAD, ...ROWS].map((r) => r.join("\t")).join("\n") + "\n";
const csv = [...HEAD, ...ROWS].map((r) => r.map((c) => (/[,"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n");

test("DBS: dates and amounts as the export writes them", () => {
  assert.equal(dbsDate("03 Dec 2026"), "2026-12-03");
  assert.equal(dbsDate("3 Dec 2026"), "2026-12-03");
  assert.equal(dbsDate("2026-12-03"), null);
  assert.equal(dbsCents("5.8"), 580);
  assert.equal(dbsCents("12"), 1200);
  assert.equal(dbsCents("1,204.5"), 120450);
  assert.equal(dbsCents("SGD 812.40"), 81240);
  assert.equal(dbsCents("abc"), null);
});

for (const [form, text] of [["tab-separated", tsv], ["CSV", csv]] as const) {
  test(`DBS (${form}): the account, its day and balance, and each row`, () => {
    assert.ok(isDbsHistory(text));
    const h = parseDbsHistory(text);
    assert.deepEqual(h.account, { name: "DBS Example Savings", last4: "6789" });
    assert.equal(h.asOf, "2026-12-03");
    assert.equal(h.balance, 81240);
    assert.deepEqual(
      h.lines.map((l) => [l.date, l.amount, l.kind, l.ref]),
      [
        ["2026-12-02", -580, "paylah", "AB123456789012345678"],
        ["2026-11-30", 7, "interest", null],
        ["2026-11-28", -120450, "paylah", "XY99887766554433"],
        ["2026-11-26", 30000, "other", "R1"],
      ],
    );
    // The US-dollar row isn't read: its line is listed instead.
    assert.deepEqual(h.stray, [13]);
    assert.equal(h.lines[0]!.line, 10);
  });
}

test("DBS: not a DBS export", () => {
  assert.equal(isDbsHistory("Date,Amount\n1,2\n"), false);
  assert.throws(() => parseDbsHistory("Transaction Date\tAmount\n"), /no account line/);
});
