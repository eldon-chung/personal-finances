// The Ledger · the index strip under the masthead: this month, by limit. Each opens its category's
// page (his ask, 2026-12-03). Codes here, as a paper's index has them; beside a name elsewhere they
// were said twice, so they went.

import type { Ledger } from "../data.ts";
import { capped, code, fig } from "./util.ts";
import { M } from "./marks.tsx";

export function Ticker({ l }: { l: Ledger }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  return (
    <div className="bs-ticker">
      {capped(l.categories).map((c, i) => {
        const s = now?.spending.find((x) => x.category === c.key);
        const cap = l.caps[c.key] ?? null;
        const left = cap == null ? null : cap - (s?.spent ?? 0);
        return (
          <a key={c.key} className="bs-tick" href={`#markets/${c.key}`}>
            <b>
              {code(c.key)}
              <M at="code" when={i === 0} />
            </b>
            <span className="num">
              {fig(s?.spent ?? 0, true)}
              <M at="spent" when={i === 0} />
            </span>
            <span className={"bs-tick-sub" + (left == null ? "" : " num") + (left != null && left < 0 ? " over" : "")}>
              {left == null ? "no limit" : left >= 0 ? `${fig(left)} left` : `${fig(-left)} over`}
              <M at="left" when={i === 0} />
            </span>
          </a>
        );
      })}
    </div>
  );
}
