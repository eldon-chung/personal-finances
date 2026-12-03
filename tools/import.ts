// Imports UOB downloads (PDF), DBS's export (.tsv, .csv) and files of UOB's texts into a database,
// printing only counts.
//
// Usage: node tools/import.ts DB FILE...

import { readFile } from "node:fs/promises";
import { openDb } from "../server/db.ts";
import { importDbs, importStatement, importText } from "../server/ledger.ts";
import { isDbsHistory, parseDbsHistory } from "../server/parse/dbs-history.ts";
import { parseUobTexts } from "../server/parse/uob-sms.ts";
import { parseUobStatement } from "../server/parse/uob-statement.ts";
import { pdfText } from "../server/parse/text.ts";

const [dbPath, ...files] = process.argv.slice(2);
if (!dbPath || !files.length) throw new Error("Usage: node tools/import.ts DB FILE...");
const db = openDb(dbPath);

for (const file of files) {
  const name = file.split("/").pop();
  if (file.toLowerCase().endsWith(".pdf")) {
    const s = parseUobStatement(await pdfText(file));
    const r = importStatement(db, s);
    console.log(`${name}: ${s.kind}, ${s.lines.length} lines: ${r.added} added, ${r.matched} matched, ${r.known} already here`);
  } else if (isDbsHistory(await readFile(file, "utf8"))) {
    const h = parseDbsHistory(await readFile(file, "utf8"));
    const r = importDbs(db, h);
    console.log(`${name}: DBS, ${h.lines.length} lines: ${r.added} added, ${r.matched} matched, ${r.known} already here`);
  } else {
    const raw = await readFile(file, "utf8");
    const counts = { added: 0, matched: 0, known: 0 };
    for (const t of parseUobTexts(raw)) counts[importText(db, t).status]++;
    console.log(`${name}: texts: ${counts.added} added, ${counts.matched} matched, ${counts.known} already here`);
  }
}

const kinds = db.prepare("select kind, status, count(*) as n from txns group by kind, status order by kind, status").all() as { kind: string; status: string; n: number }[];
console.log("transactions:", kinds.map((k) => `${k.kind}/${k.status} ${k.n}`).join(", "));
