// Claude sorts the charges the payee rules can't place (docs/product.md, "Claude's part").
//
// Claude sees transactions, never documents: a payee, a short description, an amount and the kind
// of account. Long digit runs (references, account numbers) are cut from descriptions first. When
// Claude is sure, the category is set and teaches the payee (Eldon can change it). When not, the
// charge is still filed under Claude's guess, so it counts, and the guess is kept on it: it's
// listed for him to confirm (decided 2026-12-03).

import Anthropic from "@anthropic-ai/sdk";
import type { Db } from "./db.ts";
import { setCategory, type Txn } from "./ledger.ts";

export const MODEL = "claude-opus-5-5";

/** What each category means to Eldon, from the interview. */
const MEANING: Record<string, string> = {
  food: "meals, coffee, drinks and food delivery: eating, whether out or at home",
  groceries: "supermarkets, wet markets, and household groceries and consumables",
  discretionary: "everything else he chooses to buy: gear, books, clothes, hobbies, electronics, online shopping, going out, entertainment, gifts",
  transport: "bus and MRT fares, taxis and ride-hailing rides, fuel, parking",
  fixed: "recurring bills: rent, phone plan, internet, utilities, subscriptions, insurance premiums",
  health: "clinics, doctors, dentists, pharmacies and medical costs",
  tax: "income tax (IRAS)",
};

export interface Guess {
  id: number;
  category: string;
  sure: boolean;
}

/** One charge as Claude sees it. */
export function describe(t: Txn & { account_kind?: string }) {
  const clean = (s: string) => s.replace(/\S*\d{6,}\S*/g, "").replace(/\s+/g, " ").trim();
  return {
    id: t.id,
    payee: clean(t.payee),
    description: clean(t.description) === clean(t.payee) ? undefined : clean(t.description),
    amount: t.amount == null ? undefined : (Math.abs(t.amount) / 100).toFixed(2),
    refund: t.kind === "refund" || undefined,
    paid_by: t.account_kind === "bank" ? "bank transfer" : t.account_kind === "wallet" ? "PayLah" : t.account_kind === "cash" ? "cash" : "credit card",
  };
}

/** The key was refused: expired, revoked or wrong. (Eldon's first key lasts 30 days.) */
export function keyRefused(e: unknown): boolean {
  return e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError;
}

export type Ask = (system: string, user: string, schema: Record<string, unknown>) => Promise<string>;

/** Calls the API with Eldon's key (ANTHROPIC_API_KEY). */
export function apiAsk(): Ask | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const client = new Anthropic();
  return async (system, user, schema) => {
    const r = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content: user }],
    });
    if (r.stop_reason === "refusal") throw new Error("Claude declined to categorise these");
    if (r.stop_reason === "max_tokens") throw new Error("Claude's answer was cut off");
    const text = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return text;
  };
}

/**
 * Asks Claude about uncategorised spending (all of it, or just `ids`), in batches, and sets
 * the categories Claude is sure of. Returns every guess, sure or not.
 */
export async function categorise(db: Db, ask: Ask, ids?: number[]): Promise<Guess[]> {
  // From savings is his to choose, charge by charge: never Claude's.
  const cats = db.prepare("select key, name from categories where key != 'savings' order by sort").all() as { key: string; name: string }[];
  const keys = cats.map((c) => c.key);
  const rows = db
    .prepare(
      `select t.*, a.kind as account_kind from txns t join accounts a on a.id = t.account_id
       where t.kind in ('spend', 'refund') and t.category is null order by t.date, t.id`,
    )
    .all() as unknown as (Txn & { account_kind: string })[];
  const todo = ids ? rows.filter((r) => ids.includes(r.id)) : rows;
  if (!todo.length) return [];

  // His own choices are the best examples.
  const examples = db
    .prepare(`select payee_key, category from payee_rules where by = 'eldon' order by at desc limit 200`)
    .all() as { payee_key: string; category: string }[];

  const system = [
    "You sort Eldon's spending into his budget categories. He lives in Singapore; amounts are SGD.",
    "",
    "His categories:",
    ...cats.map((c) => `- ${c.key}: ${MEANING[c.key] ?? c.name}`),
    "",
    "Food, groceries and discretionary are capped each month, so getting those right matters most.",
    "Set sure to true only when the payee alone makes the category clear. Set it to false when the payee could be more than one thing (a ride-hailing app that also delivers food, a marketplace, a department store, a bank transfer to a person, a name you don't recognise); still give your best guess as the category.",
    examples.length ? "\nHow he has sorted payees before (payee: category):\n" + examples.map((e) => `${e.payee_key}: ${e.category}`).join("\n") : "",
  ].join("\n");

  const schema = {
    type: "object",
    properties: {
      results: {
        type: "array",
        items: {
          type: "object",
          properties: { id: { type: "integer" }, category: { type: "string", enum: keys }, sure: { type: "boolean" } },
          required: ["id", "category", "sure"],
          additionalProperties: false,
        },
      },
    },
    required: ["results"],
    additionalProperties: false,
  };

  const guesses: Guess[] = [];
  for (let i = 0; i < todo.length; i += 80) {
    const batch = todo.slice(i, i + 80);
    const user = "Categorise each of these, one result per id:\n" + JSON.stringify(batch.map(describe));
    const out = JSON.parse(await ask(system, user, schema)) as { results: Guess[] };
    const want = new Set(batch.map((b) => b.id));
    for (const g of out.results) {
      if (!want.has(g.id) || !keys.includes(g.category)) continue;
      want.delete(g.id);
      guesses.push(g);
      if (g.sure) setCategory(db, g.id, g.category, "claude");
      // Filed, unconfirmed: it counts, and the screen and the bot offer it first
      else db.prepare("update txns set category = ?, category_by = 'claude', guess = ? where id = ? and category is null").run(g.category, g.category, g.id);
    }
  }
  return guesses;
}
