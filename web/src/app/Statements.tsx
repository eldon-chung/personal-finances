// The Ledger · Statements: UOB's downloads and DBS's export go in here (a button, or dropped
// anywhere on the page), one at a time; each says what it did. Below, every statement imported,
// its file kept to open.

import { useEffect, useRef, useState } from "react";
import type { ImportResult, Ledger } from "../data.ts";
import { dayDate } from "../format.ts";
import { uploadedAt } from "./util.ts";
import { M } from "./marks.tsx";

export type Upload = { n: number; name: string; state: "waiting" | "reading" | "done" | "error"; r?: ImportResult; error?: string };

const covers = (a: string | null, b: string | null) => (a && b ? (a === b ? dayDate(a, false) : `${dayDate(a, false)} – ${dayDate(b, false)}`) : "–");

export function Result({ u }: { u: Upload }) {
  if (u.state === "waiting" || u.state === "reading")
    return (
      <div className="bs-up">
        <b className="bs-up-name">{u.name}</b>
        <span className="bs-up-what">{u.state === "reading" ? "Reading…" : "Waiting"}</span>
      </div>
    );
  if (u.state === "error")
    return (
      <div className="bs-up bad">
        <b className="bs-up-name">{u.name}</b>
        <span className="bs-up-what">{u.error}</span>
      </div>
    );
  const r = u.r!;
  return (
    <div className="bs-up">
      <b className="bs-up-name">{u.name}</b>
      <span className="bs-up-what num">
        <span className="bs-up-kind">{r.kind === "card" ? "Card" : r.kind === "dbs" ? "DBS" : "Bank"}</span>
        {r.added} new
        <M at="new" /> · {r.matched} matched
        <M at="matched" /> · {r.known} already here
        <M at="known" />
        {r.stray ? <span className="bad"> · {r.stray} lines unread</span> : null}
      </span>
      {r.sorted || r.unsure ? (
        <span className="bs-up-claude num">
          {r.sorted + r.unsure} filed
          <M at="sorted" />
          {r.unsure ? (
            <>
              {" "}
              ·{" "}
              <a href="#listing" className="bs-link">
                {r.unsure} to confirm
              </a>
            </>
          ) : null}
        </span>
      ) : null}
      {r.claude ? <span className="bs-up-claude bad">Not filed: {r.claude}</span> : null}
    </div>
  );
}

export function Statements({ l }: { l: Ledger }) {
  const [ups, setUps] = useState<Upload[]>([]);
  const [over, setOver] = useState(false);
  const queue = useRef<{ n: number; file: File }[]>([]);
  const running = useRef(false);
  const count = useRef(0);
  const picker = useRef<HTMLInputElement>(null);

  const set = (n: number, patch: Partial<Upload>) => setUps((us) => us.map((u) => (u.n === n ? { ...u, ...patch } : u)));

  async function run() {
    if (running.current) return;
    running.current = true;
    while (queue.current.length) {
      const { n, file } = queue.current.shift()!;
      set(n, { state: "reading" });
      try {
        set(n, { state: "done", r: await l.importFile(file) });
      } catch (e) {
        set(n, { state: "error", error: (e as Error).message });
      }
    }
    running.current = false;
  }

  function take(files: FileList | File[]) {
    const fs = [...files];
    if (!fs.length) return;
    const added = fs.map((file) => ({ n: ++count.current, file }));
    queue.current.push(...added);
    // The newest batch on top, each in the order picked
    setUps((us) => [...added.map(({ n, file }) => ({ n, name: file.name, state: "waiting" as const })), ...us]);
    void run();
  }

  // Files dropped anywhere on the page
  useEffect(() => {
    let depth = 0;
    const files = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes("Files");
    const enter = (e: DragEvent) => {
      if (!files(e)) return;
      depth++;
      setOver(true);
    };
    const leave = (e: DragEvent) => {
      if (!files(e)) return;
      if (--depth <= 0) {
        depth = 0;
        setOver(false);
      }
    };
    const overFn = (e: DragEvent) => {
      if (files(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      take(e.dataTransfer!.files);
    };
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("dragover", overFn);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("dragover", overFn);
      removeEventListener("drop", drop);
    };
  });

  return (
    <div className="bs-stmts">
      <header className="bs-head">
        <h2>Statements</h2>
        <span className="bs-head-fig">UOB's downloads, as PDFs, and DBS's export</span>
      </header>

      <div className={"bs-drop" + (over ? " over" : "")}>
        <button className="bs-add-btn bs-up-btn" onClick={() => picker.current?.click()}>
          Upload
        </button>
        <span className="bs-drop-hint">{over ? "Drop to upload" : "or drop them here"}</span>
        <input
          ref={picker}
          type="file"
          accept="application/pdf,.pdf,.tsv,.csv,text/csv,text/tab-separated-values"
          multiple
          hidden
          onChange={(e) => {
            take(e.target.files ?? []);
            e.target.value = "";
          }}
        />
      </div>

      {ups.length ? (
        <div className="bs-ups" aria-live="polite">
          {ups.map((u) => (
            <Result key={u.n} u={u} />
          ))}
        </div>
      ) : null}

      <table className="bs-table bs-stmt-table">
        <colgroup>
          <col style={{ width: "17%" }} />
          <col style={{ width: "17%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "9%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "17%" }} />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th>Account</th>
            <th>Covers</th>
            <th className="num">New</th>
            <th className="num">Matched</th>
            <th className="num">Already here</th>
            <th>Uploaded</th>
            <th>File</th>
          </tr>
        </thead>
        <tbody>
          {l.imports.map((i) => (
            <tr key={i.id}>
              <th scope="row" className="bs-st-acct">
                {i.account}
              </th>
              <td className="num bs-st-covers">{covers(i.first_date, i.last_date)}</td>
              <td className="num bs-st-n" data-label="new">
                {i.added}
              </td>
              <td className="num bs-st-n" data-label="matched">
                {i.matched}
              </td>
              <td className="num bs-st-n" data-label="already here">
                {i.known}
              </td>
              <td className="num bs-st-at">{uploadedAt(i.at)}</td>
              <td className="bs-st-file">
                {i.file ? (
                  <a href={`/api/imports/${i.id}/file`} target="_blank" rel="noopener" title={i.name ?? undefined}>
                    {i.name ?? "Open"}
                  </a>
                ) : (
                  <span className="bs-muted">Not kept</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!l.imports.length ? <p className="bs-empty">None yet.</p> : null}
    </div>
  );
}
