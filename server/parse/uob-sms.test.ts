// Made-up texts in UOB's two formats.

import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUobText, parseUobTexts } from "./uob-sms.ts";

const CARD = "A transaction of SGD 12.30 was made with your UOB Card ending 1234 on 05/11/26 at KOPI CORNER. If unauthorised, call 24/7 Fraud Hotline now";
const PAYNOW = "You made a PayNow transfer of SGD 40.00 to SOME SHOP PTE LTD (UEN ending 123A) on your a/c ending 5678 at 9:41PM SGT, 13 Nov 26. If unauthorised, call UOB 24/7 Fraud Hotline.";

test("card text", () => {
  assert.deepEqual(parseUobText(CARD), { kind: "card", date: "2026-11-05", time: null, currency: "SGD", amount: 1230, payee: "KOPI CORNER", tail: null, last4: "1234" });
});

test("card text: a merchant with dots, and a foreign charge", () => {
  const t = parseUobText(CARD.replace("SGD 12.30", "USD 1,015.00").replace("KOPI CORNER", "WEBSHOP.COM MARKET"));
  assert.equal(t?.payee, "WEBSHOP.COM MARKET");
  assert.equal(t?.currency, "USD");
  assert.equal(t?.amount, 101500);
});

test("PayNow text", () => {
  assert.deepEqual(parseUobText(PAYNOW), { kind: "paynow", date: "2026-11-13", time: "21:41", currency: "SGD", amount: 4000, payee: "SOME SHOP PTE LTD", tail: "UEN ending 123A", last4: "5678" });
});

test("PayNow text: just after midnight, and to a person", () => {
  const t = parseUobText(PAYNOW.replace("9:41PM", "12:05AM").replace("SOME SHOP PTE LTD (UEN ending 123A)", "A FRIEND (Mobile ending 9876)"));
  assert.equal(t?.time, "00:05");
  assert.equal(t?.payee, "A FRIEND");
  assert.equal(t?.tail, "Mobile ending 9876");
});

test("a text shared with line breaks still reads", () => {
  assert.equal(parseUobText(CARD.replaceAll(" at ", "\nat ").replace(". If", ".\nIf"))?.payee, "KOPI CORNER");
});

test("several texts in one message", () => {
  assert.deepEqual(parseUobTexts(`${CARD}\n\n${PAYNOW}`).map((t) => t.kind), ["card", "paynow"]);
});

test("anything else is not a UOB text", () => {
  assert.equal(parseUobText("lunch 12.50"), null);
  assert.equal(parseUobText(CARD.replace("05/11/26", "31/02/26")), null);
});
