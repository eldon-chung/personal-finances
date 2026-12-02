import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "./db.ts";
import { categorise, type Ask } from "./claude.ts";
import { importStatement, setCategory, sortQueue, type Txn } from "./ledger.ts";
import { parseUobStatement } from "./parse/uob-statement.ts";
import { BANK, CARD } from "./parse/fixtures.ts";

test("Claude's sure answers are set, unsure ones are filed unconfirmed, and digits never leave", async () => {
  const db = openDb(":memory:");
  importStatement(db, parseUobStatement(CARD));
  importStatement(db, parseUobStatement(BANK));
  const all = () => db.prepare("select * from txns").all() as unknown as Txn[];
  setCategory(db, all().find((t) => t.payee.startsWith("NOODLE"))!.id, "food", "eldon");

  const sent: { system: string; user: string }[] = [];
  const ask: Ask = async (system, user) => {
    sent.push({ system, user });
    const items = JSON.parse(user.slice(user.indexOf("["))) as { id: number; payee: string }[];
    return JSON.stringify({
      results: [
        ...items.map((x) => ({ id: x.id, category: x.payee.startsWith("KOPI") ? "food" : "discretionary", sure: x.payee.startsWith("KOPI") })),
        { id: 9999, category: "food", sure: true },
      ],
    });
  };
  const guesses = await categorise(db, ask);

  // Only uncategorised spending is asked about: not transfers, income, or the noodles he sorted.
  const asked = JSON.parse(sent[0]!.user.slice(sent[0]!.user.indexOf("["))) as { id: number; payee: string; description?: string }[];
  assert.ok(!asked.some((a) => a.payee.startsWith("PAYMT") || a.payee.startsWith("NOODLE") || a.payee.includes("Salary")));
  assert.ok(asked.some((a) => a.payee.startsWith("PAYNOW")));
  // References and card numbers are cut out.
  assert.ok(!/\d{6,}/.test(sent[0]!.user));
  // His own choices are given as examples.
  assert.match(sent[0]!.system, /NOODLE HOUSE: food/);

  const kopi = all().find((t) => t.payee.startsWith("KOPI"))!;
  assert.deepEqual([kopi.category, kopi.category_by], ["food", "claude"]);
  // Unsure: filed under the guess, so it counts, and listed for him to confirm
  const shop = all().find((t) => t.payee.startsWith("TEST GROCER"))!;
  assert.deepEqual([shop.category, shop.category_by, shop.guess], ["discretionary", "claude", "discretionary"]);
  assert.ok(sortQueue(db).some((p) => p.charges.some((c) => c.id === shop.id)));
  assert.ok(!sortQueue(db).some((p) => p.charges.some((c) => c.id === kopi.id)));
  assert.ok(guesses.some((g) => g.id === shop.id && !g.sure && g.category === "discretionary"));
  assert.ok(!guesses.some((g) => g.id === 9999));
});
