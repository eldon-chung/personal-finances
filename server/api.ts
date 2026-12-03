// The app's API, under /api, for its screen (web/): spending by month and category, sorting,
// the caps, entries he adds, his UOB downloads, whose PDFs are kept here so a charge links to the
// page it's on, and DBS's export. Statements are read on this server and never sent anywhere.

import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import { mkdirSync, existsSync, createReadStream } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Db } from "./db.ts";
import { categorise, type Ask } from "./claude.ts";
import {
  SAVINGS, confirm, importDbs, importFile, importStatement, imports, logEntry, monthSpending, payeeName, removeEntry, setCategory, setMixed, sortPayee, sortQueue, sources, uncategorised, unsort,
} from "./ledger.ts";
import { parseUobStatement } from "./parse/uob-statement.ts";
import { isDbsHistory, parseDbsHistory } from "./parse/dbs-history.ts";
import { pdfText } from "./parse/text.ts";
import { thisMonth } from "./clock.ts";
import { addPot, changePot, plan, potKind, potProblem, removePot, type PotChange, type PotKind } from "./plan.ts";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** docs: where statement PDFs are kept, named by their sha256 */
export function api(app: FastifyInstance, db: Db, ask: Ask | null, docs: string) {
  mkdirSync(docs, { recursive: true });
  // Writes must come from the app's own page: JSON or a PDF, and from its own origin.
  app.addHook("onRequest", async (req, reply) => {
    if (req.method === "GET" || req.method === "HEAD") return;
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return reply.code(403).send({ error: "Not from this site." });
    if (req.method === "DELETE") return;
    const type = req.headers["content-type"] ?? "";
    if (!/^(application\/(json|pdf)|text\/(csv|tab-separated-values))\b/.test(type)) return reply.code(415).send({ error: "Send JSON, a PDF, or DBS's export." });
  });
  app.addContentTypeParser("application/pdf", { parseAs: "buffer", bodyLimit: 32 << 20 }, (_req, body, done) => done(null, body));
  app.addContentTypeParser(["text/csv", "text/tab-separated-values"], { parseAs: "buffer", bodyLimit: 8 << 20 }, (_req, body, done) => done(null, body));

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
        `select t.id, t.date, t.posted, t.amount, t.foreign_currency, t.foreign_amount, t.payee, t.kind, t.category, t.category_by, t.guess, t.status, t.pot_id, a.kind as account
         from txns t join accounts a on a.id = t.account_id
         where substr(t.date, 1, 7) = ? and t.kind in ('spend', 'refund') order by t.date desc, t.id desc`,
      )
      .all(m) as { id: number; payee: string }[];
    const src = sources(db, txns.map((t) => t.id));
    return { month: m, spending: monthSpending(db, m), txns: txns.map((t) => ({ ...t, name: payeeName(t.payee), sources: src.get(t.id) ?? [] })) };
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

  /** A charge's category. For From savings, pot: the pot that paid (a set-aside, or a goal it bought); none for the pool. */
  app.put<{ Params: { id: string }; Body: { category: string; pot?: number | null } }>("/api/txns/:id/category", async (req, reply) => {
    const id = Number(req.params.id);
    const ok = db.prepare("select 1 from categories where key = ?").get(req.body?.category ?? "");
    if (!ok) return reply.code(400).send({ error: "No such category." });
    const pot = req.body.pot ?? null;
    if (pot != null && (req.body.category !== SAVINGS || !potKind(db, Number(pot)))) return reply.code(400).send({ error: "No such pot." });
    try {
      return { changed: setCategory(db, id, req.body.category, "eldon", pot == null ? null : Number(pot)) };
    } catch {
      return reply.code(404).send({ error: "No such transaction." });
    }
  });

  /** Undo: charges back where Claude filed them; with payees' keys, his answers for them; unmix, payees no longer mixed. */
  app.post<{ Body: { ids: number[]; key?: string; keys?: string[]; unmix?: string[] } }>("/api/unsort", async (req, reply) => {
    const { ids, key, keys = [], unmix = [] } = req.body ?? {};
    const words = (xs: unknown) => Array.isArray(xs) && xs.every((x) => typeof x === "string" && x);
    if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return reply.code(400).send({ error: "Which charges?" });
    if (!words(keys) || !words(unmix)) return reply.code(400).send({ error: "Which payees?" });
    return { changed: unsort(db, ids, typeof key === "string" && key ? [key, ...keys] : keys, unmix) };
  });

  /** Several answers at once: "Confirm all". */
  app.post<{ Body: { payees: { key: string; category: string }[]; charges: { id: number; category: string }[]; mixed: string[] } }>("/api/confirm", async (req, reply) => {
    const { payees = [], charges = [], mixed = [] } = req.body ?? {};
    // Answers for a payee are its rule: From savings is never one.
    const known = new Set((db.prepare("select key from categories where key != 'savings'").all() as { key: string }[]).map((c) => c.key));
    const ok =
      Array.isArray(payees) && payees.every((p) => typeof p?.key === "string" && p.key && known.has(p.category)) &&
      Array.isArray(charges) && charges.every((c) => Number.isInteger(c?.id) && known.has(c.category)) &&
      Array.isArray(mixed) && mixed.every((k) => typeof k === "string" && k);
    if (!ok) return reply.code(400).send({ error: "Those answers didn't make sense." });
    return { changed: confirm(db, { payees, charges, mixed }) };
  });

  /** A payment he adds on the page (PayLah or cash), as he'd log it on the bot. */
  app.post<{ Body: { date: string; amount: number; payee: string; category?: string; account: "wallet" | "cash" } }>("/api/txns", async (req, reply) => {
    const { date, amount, payee, category, account } = req.body ?? {};
    if (typeof date !== "string" || !DAY.test(date)) return reply.code(400).send({ error: "Try a date like 2026-11-24." });
    if (!Number.isInteger(amount) || amount <= 0) return reply.code(400).send({ error: "The amount is whole cents, more than 0." });
    if (typeof payee !== "string" || !payee.trim()) return reply.code(400).send({ error: "What was it for?" });
    if (account !== "wallet" && account !== "cash") return reply.code(400).send({ error: "PayLah or cash?" });
    if (category != null && !db.prepare("select 1 from categories where key = ?").get(category)) return reply.code(400).send({ error: "No such category." });
    const id = logEntry(db, { account, date, amount, payee: payee.trim(), category: category ?? undefined, key: `page:${crypto.randomUUID()}` });
    return { id };
  });

  /** Removes a payment he added. Charges from UOB stay. */
  app.delete<{ Params: { id: string } }>("/api/txns/:id", async (req, reply) => {
    if (!removeEntry(db, Number(req.params.id))) return reply.code(404).send({ error: "Only payments you added can be removed." });
    return { removed: true };
  });

  /** The statements imported, newest first. */
  app.get("/api/imports", async () => ({ imports: imports(db) }));

  /** A statement as uploaded: UOB's PDF, or DBS's export (as text). */
  app.get<{ Params: { id: string } }>("/api/imports/:id/file", async (req, reply) => {
    const f = importFile(db, Number(req.params.id));
    const pdf = f && join(docs, `${f.sha}.pdf`);
    const txt = f && join(docs, `${f.sha}.txt`);
    const path = pdf && existsSync(pdf) ? pdf : txt && existsSync(txt) ? txt : null;
    if (!f || !path) return reply.code(404).send({ error: "That statement's file isn't kept." });
    const name = (f.name ?? "statement").replace(/[^\w .()-]+/g, "_");
    return reply
      .type(path === pdf ? "application/pdf" : "text/plain; charset=utf-8")
      .header("content-disposition", `inline; filename="${name}"`)
      .header("cache-control", "private, max-age=86400")
      .send(createReadStream(path));
  });

  /** A UOB download (PDF) or DBS's export (text): read on this server, kept, imported, and the new spending sorted. */
  app.post("/api/import", async (req, reply) => {
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body)) return reply.code(400).send({ error: "Send the file." });
    const isPdf = body.subarray(0, 5).toString() === "%PDF-";
    const text = isPdf ? null : body.toString("utf8");
    if (!isPdf && !isDbsHistory(text!)) return reply.code(400).send({ error: "That isn't a UOB PDF or DBS's export." });
    let s, h;
    try {
      if (isPdf) s = parseUobStatement(await pdfText(body));
      else h = parseDbsHistory(text!);
    } catch (e) {
      // The message names a line or a field, never the document's text.
      return reply.code(422).send({ error: `Couldn't read it: ${(e as Error).message}` });
    }
    const sha = createHash("sha256").update(body).digest("hex");
    const path = join(docs, `${sha}.${isPdf ? "pdf" : "txt"}`);
    if (!existsSync(path)) await writeFile(path, body, { mode: 0o600 });
    let name: string | null = null;
    try {
      name = decodeURIComponent(String(req.headers["x-file-name"] ?? "")).slice(0, 200) || null;
    } catch {
      name = null;
    }
    const r = s ? importStatement(db, s, { sha, name }) : importDbs(db, h!, { sha, name });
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
    const read = s ? { kind: s.kind, lines: s.lines.length, stray: s.stray.length } : { kind: "dbs" as const, lines: h!.lines.length, stray: h!.stray.length };
    return { id: r.importId, ...read, added: r.added, matched: r.matched, known: r.known, sorted, unsure, claude };
  });

  /** What he kept each month and what it fills: the set-asides, then his goals. */
  app.get("/api/plan", async () => plan(db));

  /** His pots, for choosing which paid a charge from savings: set-asides, then goals (and whether one's been bought). */
  app.get("/api/pots", async () => ({
    pots: db.prepare("select p.id, p.kind, p.name, (p.kind = 'goal' and exists (select 1 from txns t where t.pot_id = p.id)) as bought from pots p order by p.kind = 'goal', p.sort, p.id").all().map((r) => ({ ...r, bought: !!(r as { bought: number }).bought })),
  }));

  // His pots, set on the Savings tab. Each change answers with the plan as it now stands.
  app.post<{ Body: { kind: PotKind; name: string; target: number; month?: number } }>("/api/pots", async (req, reply) => {
    const b = req.body ?? ({} as never);
    if (b.kind !== "set-aside" && b.kind !== "goal") return reply.code(400).send({ error: "A set-aside or a goal." });
    if (b.name === undefined || b.target === undefined) return reply.code(400).send({ error: "Give it a name and an amount." });
    const wrong = potProblem(b, b.kind);
    if (wrong) return reply.code(400).send({ error: wrong });
    addPot(db, b.kind, b);
    return plan(db);
  });

  app.put<{ Params: { id: string }; Body: PotChange }>("/api/pots/:id", async (req, reply) => {
    const id = Number(req.params.id);
    const kind = potKind(db, id);
    if (!kind) return reply.code(404).send({ error: "No such pot." });
    const c = req.body ?? {};
    const wrong = potProblem(c, kind);
    if (wrong) return reply.code(400).send({ error: wrong });
    changePot(db, id, c);
    return plan(db);
  });

  app.delete<{ Params: { id: string } }>("/api/pots/:id", async (req, reply) => {
    const id = Number(req.params.id);
    if (!potKind(db, id)) return reply.code(404).send({ error: "No such pot." });
    removePot(db, id);
    return plan(db);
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
    if (category === SAVINGS) return reply.code(400).send({ error: "From savings is for one charge at a time." });
    return { changed: sortPayee(db, key, category!) };
  });

  /** Spending with no category yet. */
  app.get("/api/review", async () => ({ categories: cats(), txns: uncategorised(db) }));
}
