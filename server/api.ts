// The app's API, under /api. The slice's screen (spending by month and category, and setting
// the caps) is built on it in the design session; until then a bare upload page stands in.

import type { FastifyInstance } from "fastify";
import type { Db } from "./db.ts";
import { categorise, type Ask } from "./claude.ts";
import { importStatement, monthSpending, payeeName, setCategory, setMixed, sortPayee, sortQueue, uncategorised } from "./ledger.ts";
import { parseUobStatement } from "./parse/uob-statement.ts";
import { pdfText } from "./parse/text.ts";
import { thisMonth } from "./clock.ts";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function api(app: FastifyInstance, db: Db, ask: Ask | null) {
  // Writes must come from the app's own page: JSON or a PDF, and from its own origin.
  app.addHook("onRequest", async (req, reply) => {
    if (req.method === "GET" || req.method === "HEAD") return;
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return reply.code(403).send({ error: "Not from this site." });
    const type = req.headers["content-type"] ?? "";
    if (!/^application\/(json|pdf)\b/.test(type)) return reply.code(415).send({ error: "Send JSON or a PDF." });
  });
  app.addContentTypeParser("application/pdf", { parseAs: "buffer", bodyLimit: 32 << 20 }, (_req, body, done) => done(null, body));

  const cats = () => db.prepare("select key, name, capped from categories order by sort").all();

  /** Every month with spending, newest first: each category's total, and what isn't sorted yet. */
  app.get("/api/months", async () => {
    const months = db
      .prepare(
        `select substr(date, 1, 7) as m, count(*) filter (where category is null) as n,
           coalesce(-sum(amount) filter (where category is null), 0) as spent
         from txns where kind in ('spend', 'refund') group by m order by m desc`,
      )
      .all() as { m: string; n: number; spent: number }[];
    return { categories: cats(), months: months.map(({ m, n, spent }) => ({ month: m, spending: monthSpending(db, m), unsorted: { n, spent } })) };
  });

  /** One month: by category with the caps, and its spending, newest first. */
  app.get<{ Params: { month: string } }>("/api/months/:month", async (req, reply) => {
    const m = req.params.month === "now" ? thisMonth() : req.params.month;
    if (!MONTH.test(m)) return reply.code(400).send({ error: "Try a month like 2026-11." });
    const txns = db
      .prepare(
        `select t.id, t.date, t.posted, t.amount, t.foreign_currency, t.foreign_amount, t.payee, t.kind, t.category, t.category_by, t.guess, t.status, a.kind as account
         from txns t join accounts a on a.id = t.account_id
         where substr(t.date, 1, 7) = ? and t.kind in ('spend', 'refund') order by t.date desc, t.id desc`,
      )
      .all(m) as { payee: string }[];
    return { month: m, spending: monthSpending(db, m), txns: txns.map((t) => ({ ...t, name: payeeName(t.payee) })) };
  });

  app.put<{ Params: { category: string }; Body: { amount: number | null } }>("/api/caps/:category", async (req, reply) => {
    const { category } = req.params;
    const amount = req.body?.amount;
    const cat = db.prepare("select capped from categories where key = ?").get(category) as { capped: number } | undefined;
    if (!cat?.capped) return reply.code(404).send({ error: "No cap for that category." });
    if (amount === null) db.prepare("delete from caps where category = ?").run(category);
    else if (Number.isInteger(amount) && amount >= 0)
      db.prepare("insert into caps (category, amount) values (?, ?) on conflict (category) do update set amount = excluded.amount, set_at = datetime('now')").run(category, amount);
    else return reply.code(400).send({ error: "The cap is whole cents, 0 or more." });
    return { spending: monthSpending(db, thisMonth()) };
  });

  app.put<{ Params: { id: string }; Body: { category: string } }>("/api/txns/:id/category", async (req, reply) => {
    const id = Number(req.params.id);
    const ok = db.prepare("select 1 from categories where key = ?").get(req.body?.category ?? "");
    if (!ok) return reply.code(400).send({ error: "No such category." });
    try {
      return { changed: setCategory(db, id, req.body.category, "eldon") };
    } catch {
      return reply.code(404).send({ error: "No such transaction." });
    }
  });

  /** A UOB download: read on this server, imported, and the new spending sorted. */
  app.post("/api/import", async (req, reply) => {
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body) || body.subarray(0, 5).toString() !== "%PDF-") return reply.code(400).send({ error: "That isn't a PDF." });
    let s;
    try {
      s = parseUobStatement(await pdfText(body));
    } catch (e) {
      // The message names a line or a field, never the document's text.
      return reply.code(422).send({ error: `Couldn't read it: ${(e as Error).message}` });
    }
    const r = importStatement(db, s);
    let sorted = 0, unsure = 0, claude: string | null = null;
    if (ask && r.addedIds.length) {
      try {
        const g = await categorise(db, ask, r.addedIds);
        sorted = g.filter((x) => x.sure).length;
        unsure = g.length - sorted;
      } catch (e) {
        claude = (e as Error).message;
      }
    }
    return { kind: s.kind, lines: s.lines.length, stray: s.stray.length, added: r.added, matched: r.matched, known: r.known, sorted, unsure, claude };
  });

  /** What's waiting to be sorted, by payee. */
  app.get("/api/sort", async () => ({ categories: cats(), payees: sortQueue(db) }));

  /** One answer for a payee (every charge from it), or marking it as more than one thing. */
  app.put<{ Body: { key: string; category?: string; mixed?: boolean } }>("/api/payees", async (req, reply) => {
    const { key, category, mixed } = req.body ?? {};
    if (typeof key !== "string" || !key) return reply.code(400).send({ error: "Which payee?" });
    if (typeof mixed === "boolean") {
      setMixed(db, key, mixed);
      return { changed: 0 };
    }
    if (!db.prepare("select 1 from categories where key = ?").get(category ?? "")) return reply.code(400).send({ error: "No such category." });
    return { changed: sortPayee(db, key, category!) };
  });

  /** Spending with no category yet. */
  app.get("/api/review", async () => ({ categories: cats(), txns: uncategorised(db) }));
}
