// SQLite, through Node's built-in driver. One user and little data.
//
// A transaction (txns) is one real charge, payment or credit. Every place it was seen (a line in
// a download, one of UOB's texts, an entry on the bot) is a record pointing at it, so a charge
// seen twice still counts once (docs/product.md, "Each charge counts once").

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

/** Money in cents throughout; negative is money out of the account. Dates are YYYY-MM-DD. */
const SCHEMA = [
  // 1: the first slice
  `
  create table accounts (
    id integer primary key,
    kind text not null check (kind in ('card', 'bank', 'wallet', 'cash')),
    name text not null,
    last4 text,
    unique (kind, last4)
  );

  create table txns (
    id integer primary key,
    account_id integer not null references accounts(id),
    date text not null,
    posted text,
    -- SGD cents; null for a foreign charge known only from its text, until the statement comes
    amount integer,
    foreign_currency text,
    foreign_amount integer,
    payee text not null,
    description text not null,
    kind text not null check (kind in ('spend', 'refund', 'income', 'received', 'transfer', 'invest')),
    category text references categories(key),
    category_by text check (category_by in ('rule', 'claude', 'eldon')),
    -- pending: seen on a text or as a pending card line; posted: on a statement; logged: on the bot
    status text not null check (status in ('pending', 'posted', 'logged')),
    note text,
    reviewed_at text,
    created_at text not null default (datetime('now'))
  );
  create index txns_date on txns(date);
  create index txns_account on txns(account_id, date);

  create table imports (
    id integer primary key,
    source text not null,
    account_id integer references accounts(id),
    first_date text,
    last_date text,
    added integer not null,
    matched integer not null,
    known integer not null,
    at text not null default (datetime('now'))
  );

  create table records (
    id integer primary key,
    txn_id integer not null references txns(id) on delete cascade,
    source text not null check (source in ('card-download', 'bank-download', 'card-text', 'paynow-text', 'bot')),
    -- the same record seen again has the same key, and is skipped
    key text not null unique,
    date text not null,
    posted text,
    amount integer not null,
    currency text not null default 'SGD',
    text text not null,
    ref text,
    balance integer,
    import_id integer references imports(id),
    seen_at text not null default (datetime('now'))
  );
  create index records_txn on records(txn_id);

  create table categories (
    key text primary key,
    name text not null,
    capped integer not null default 0,
    sort integer not null
  );

  create table caps (
    category text primary key references categories(key),
    amount integer not null,
    set_at text not null default (datetime('now'))
  );

  -- What a payee is, learned from Eldon's (and Claude's) choices: payee key → category
  create table payee_rules (
    payee_key text primary key,
    category text not null references categories(key),
    by text not null check (by in ('claude', 'eldon')),
    at text not null default (datetime('now'))
  );

  insert into categories (key, name, capped, sort) values
    ('food', 'Food', 1, 1),
    ('groceries', 'Groceries', 1, 2),
    ('discretionary', 'Discretionary', 1, 3),
    ('transport', 'Transport', 0, 4),
    ('fixed', 'Fixed', 0, 5),
    ('health', 'Health', 0, 6),
    ('tax', 'Tax', 0, 7);
  `,
  // 2: sorting by payee. Claude's guess when it was unsure, and payees that are more than one
  // thing (Grab is rides and food), whose charges are sorted one by one.
  `
  alter table txns add column guess text references categories(key);

  create table payee_mixed (
    payee_key text primary key,
    at text not null default (datetime('now'))
  );
  `,
  // 3: statements kept on the server, so a charge links to the page of the PDF it's on
  `
  alter table imports add column file text;
  alter table imports add column name text;
  alter table records add column page integer;
  `,
  // 4: Claude files every charge (Eldon, 2026-12-03). One it was unsure of goes into its guess
  // and counts there, listed for him to confirm; filed by 'claude' with its guess kept marks it.
  `
  update txns set category = guess, category_by = 'claude'
  where category is null and guess is not null and kind in ('spend', 'refund');
  `,
  // 5: the pots on the Savings tab (docs/product.md, "Planning ahead"), set on the page. The
  // set-asides come round every year in their month and fill first; the goals fill after, in
  // order. His, as of 2026-12-03: a trip and a family visit at $3k each by June, then the wet
  // vacuum and the washing machine at about $2k.
  `
  create table pots (
    id integer primary key,
    kind text not null check (kind in ('set-aside', 'goal')),
    name text not null,
    target integer not null check (target >= 0),
    -- set-asides: the month of the year it's needed (1-12)
    month integer check (month between 1 and 12),
    sort integer not null,
    at text not null default (datetime('now')),
    check ((kind = 'set-aside') = (month is not null))
  );

  insert into pots (kind, name, target, month, sort) values
    ('set-aside', 'Holiday', 300000, 6, 1),
    ('set-aside', 'Family visit', 300000, 6, 2),
    ('goal', 'Wet vacuum', 200000, null, 1),
    ('goal', 'Washing machine', 200000, null, 2);
  `,
  // 6: an account's balance as its download states it, on the day the download ends (DBS's export
  // gives one; UOB's has a running balance on every line instead)
  `
  alter table imports add column balance integer;
  `,
  // 7: charging a charge to savings (Eldon, 2026-12-03). It's filed under "From savings", which
  // has no limit, so it leaves its old category's figures everywhere. pot_id says what paid: a
  // set-aside (a trip), a goal it bought, or, when null, the goals' pool. (Kept by hand, not as a
  // foreign key: removing a pot sets it back to the pool.)
  `
  insert into categories (key, name, capped, sort) values ('savings', 'From savings', 0, 8);
  alter table txns add column pot_id integer;
  `,
];

export type Db = DatabaseSync;

export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("pragma journal_mode = wal; pragma foreign_keys = on; pragma busy_timeout = 5000;");
  const v = (db.prepare("pragma user_version").get() as { user_version: number }).user_version;
  for (let i = v; i < SCHEMA.length; i++) {
    db.exec("begin");
    try {
      db.exec(SCHEMA[i]!);
      db.exec(`pragma user_version = ${i + 1}`);
      db.exec("commit");
    } catch (e) {
      db.exec("rollback");
      throw e;
    }
  }
  return db;
}

/** Runs fn in a transaction. */
export function tx<T>(db: Db, fn: () => T): T {
  // Inside another: part of it
  if (db.isTransaction) return fn();
  db.exec("begin");
  try {
    const r = fn();
    db.exec("commit");
    return r;
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
