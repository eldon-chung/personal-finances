import { test } from "node:test";
import assert from "node:assert/strict";
import { leftView, money, readEntry, readLeft } from "./bot-text.ts";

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

test("what's left, in words", () => {
  const s = [
    { category: "food", name: "Food", capped: true, spent: 4420, cap: 30000, left: 25580 },
    { category: "groceries", name: "Groceries", capped: true, spent: 21000, cap: 20000, left: -1000 },
    { category: "transport", name: "Transport", capped: false, spent: 3000, cap: null, left: null },
  ];
  assert.equal(leftView(s, "all"), "$255.80 left in Food\n$10.00 over in Groceries");
  assert.equal(leftView(s, "transport"), "$30.00 on Transport this month");
  assert.equal(money(123456), "$1,234.56");
});
