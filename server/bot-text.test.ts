import { test } from "node:test";
import assert from "node:assert/strict";
import { W, askSlip, bar, chargeSlip, leftView, money, readEntry, readLeft } from "./bot-text.ts";

const CATS = [
  { key: "food", name: "Food" },
  { key: "groceries", name: "Groceries" },
  { key: "discretionary", name: "Discretionary" },
];

test("payments to log", () => {
  assert.deepEqual(readEntry("12.50 chicken rice"), { amount: 1250, payee: "chicken rice", account: "wallet" });
  assert.deepEqual(readEntry("$4.2 kopi cash"), { amount: 420, payee: "kopi", account: "cash" });
  assert.deepEqual(readEntry("lunch 8"), { amount: 800, payee: "lunch", account: "wallet" });
  assert.deepEqual(readEntry("paylah 15 - movie"), { amount: 1500, payee: "movie", account: "wallet" });
  assert.match((readEntry("12.50") as { error: string }).error, /What was it for/);
});

test("not payments", () => {
  assert.equal(readEntry("/left"), null);
  assert.equal(readEntry("how much is left in food?"), null);
  assert.equal(readEntry("2 kopi 3.40"), null); // two numbers: ask nothing, guess nothing
  assert.equal(readEntry("7-eleven"), null);
});

test("asking what's left", () => {
  assert.equal(readLeft("how much is left in food?", CATS), "food");
  assert.equal(readLeft("left groceries", CATS), "groceries");
  assert.equal(readLeft("/left", CATS), "all");
  assert.equal(readLeft("what's left?", CATS), "all");
  assert.equal(readLeft("12.50 chicken rice", CATS), null);
});

/** A slip line, padded the way the bot pads it. */
const L = (l: string, r = "") => l + " ".repeat(W - l.length - r.length) + r;

test("what's left, as a slip with bars", () => {
  const s = [
    { category: "food", name: "Food", capped: true, spent: 7500, cap: 30000, left: 22500 },
    { category: "groceries", name: "Groceries", capped: true, spent: 21000, cap: 20000, left: -1000 },
    { category: "discretionary", name: "Discretionary", capped: true, spent: 0, cap: null, left: null },
    { category: "transport", name: "Transport", capped: false, spent: 3000, cap: null, left: null },
  ];
  const all = leftView(s, "all", "2026-11-24");
  // Over goes in bold above the slip; Telegram can't bold inside <pre>.
  assert.ok(all.startsWith("<b>Groceries: over by $10.00</b>\n<pre>"));
  const lines = all.slice(all.indexOf("<pre>") + 5, all.indexOf("</pre>")).split("\n");
  assert.deepEqual(lines, [
    "TUE 24 NOV",
    "-".repeat(W),
    L("FOOD", "225.00"),
    "█".repeat(7) + "░".repeat(W - 7),
    L("GROCERIES", "OVER 10.00"),
    "█".repeat(W),
    L("DISCRETIONARY", "0.00"),
    L("", "THIS MONTH"),
    "=".repeat(W),
    L("LEFT IN ALL", "225.00"),
  ]);
  assert.ok(lines.every((l) => l.length === W || l === "TUE 24 NOV"));
  assert.equal(leftView(s, "transport", "2026-11-24"), `<pre>TUE 24 NOV\n${"-".repeat(W)}\n${L("TRANSPORT", "30.00")}\n${L("", "THIS MONTH")}</pre>`);
  assert.equal(leftView(s.map((x) => ({ ...x, cap: null, left: null })), "all", "2026-11-24"), "No caps set yet.");
  assert.equal(money(123456), "$1,234.56");
  assert.equal(bar(0, 100), "░".repeat(W));
  assert.equal(bar(500, 100), "█".repeat(W));
});

test("a charge's slip, and over in bold", () => {
  const food = { category: "food", name: "Food", capped: true, spent: 31200, cap: 30000, left: -1200 };
  const out = chargeSlip({ payee: "Kopi & Co", amount: "4.20", date: "2026-11-24", via: "PAYLAH" }, food);
  assert.equal(out, `<b>Food: over by $12.00</b>\n<pre>${[L("KOPI &amp; CO", "4.20"), L("FOOD", "PAYLAH"), "=".repeat(W), "█".repeat(W), L("OVER", "12.00"), L("OF", "300.00")].join("\n").replace(L("KOPI &amp; CO", "4.20"), "KOPI &amp; CO" + " ".repeat(W - 9 - 4) + "4.20")}</pre>`);
  assert.equal(askSlip({ payee: "Grab", amount: "18.40", date: "2026-11-24" }, "Transport"), `<pre>${[L("GRAB", "18.40"), "TUE 24 NOV", "-".repeat(W), L("CLAUDE", "TRANSPORT")].join("\n")}</pre>\nWhich is it?`);
});
