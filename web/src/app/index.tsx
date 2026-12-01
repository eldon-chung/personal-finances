// The slice's screen, "The Ledger": the markets pages of a salmon financial paper (Eldon picked
// it from four directions, 2026-12-01, for how readable its figures are). A tool: style from
// type, colour and rules. Sorting is listing, spending is the markets tables, caps are limits.

import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "@fontsource-variable/libre-franklin/wght.css";
import "@fontsource-variable/libre-franklin/wght-italic.css";
import "./styles.css";
import { useEffect, useState } from "react";
import type { Ledger } from "../data.ts";
import { today as todayOf } from "../clock.ts";
import { Listing } from "./Listing.tsx";
import { Markets } from "./Markets.tsx";
import { Limits } from "./Limits.tsx";
import { Register, defaultMonth } from "./Register.tsx";
import { Statements } from "./Statements.tsx";
import { capped, code, dateline, dayOf, fig, readRoute, routeHash, type Route } from "./util.ts";

/** The page in the URL's hash, so reload and back work. */
function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState(() => readRoute(location.hash));
  useEffect(() => {
    const on = () => setRoute(readRoute(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  // A new page starts at its top; a front-page section scrolls to itself.
  useEffect(() => {
    if (route.tab === "front" && route.at) requestAnimationFrame(() => document.getElementById(route.at!)?.scrollIntoView({ block: "start" }));
    else scrollTo(0, 0);
  }, [route.tab, route.tab === "front" ? route.at : null]);
  const go = (r: Route) => {
    const h = routeHash(r);
    if (h === location.hash || (h === "#" && !location.hash)) setRoute(readRoute(h));
    else location.hash = h;
  };
  return [route, go];
}

export function App({ ledger: l }: { ledger: Ledger }) {
  useEffect(() => {
    const html = document.documentElement.style;
    const prev = [html.background, html.scrollbarGutter];
    html.background = "oklch(0.955 0.024 62)";
    // The scrollbar's room is kept, so a short page (Statements) doesn't shift sideways.
    html.scrollbarGutter = "stable";
    return () => {
      [html.background, html.scrollbarGutter] = prev as [string, string];
    };
  }, []);
  const today = todayOf();
  const [route, go] = useRoute();
  const [addFocus, setAddFocus] = useState(0);
  const { day, days } = dayOf(l, today);
  const waiting = l.queue.reduce((a, p) => a + p.n, 0);
  const toRegister = (month: string, cat: string | null) => go({ tab: "register", month, cat });
  const tab = route.tab;

  return (
    <div className="ledger">
      <header className="bs-mast">
        <div className="bs-ear">
          <b className="num">Day {day}</b>
          <span>of {days}</span>
        </div>
        <h1>
          <a href="#" onClick={(e) => (e.preventDefault(), go({ tab: "front" }))}>
            The Ledger
          </a>
        </h1>
        <a className="bs-ear bs-ear-r" href="#listing">
          <b className="num">{waiting || "None"}</b>
          <span>awaiting listing</span>
        </a>
      </header>
      <div className="bs-dateline">
        <span className="bs-date">{dateline(today)}</span>
        <nav className="bs-tabs">
          <a href="#" className={tab === "front" ? "on" : ""} aria-current={tab === "front" ? "page" : undefined} onClick={(e) => (e.preventDefault(), go({ tab: "front" }))}>
            Front page
          </a>
          <a href="#register" className={tab === "register" ? "on" : ""} aria-current={tab === "register" ? "page" : undefined}>
            Register
          </a>
          <a href="#statements" className={tab === "statements" ? "on" : ""} aria-current={tab === "statements" ? "page" : undefined}>
            Statements
          </a>
          <a
            href="#register"
            className="bs-tab-add"
            onClick={(e) => {
              e.preventDefault();
              if (route.tab !== "register") go({ tab: "register", month: null, cat: null });
              setAddFocus((n) => n + 1);
            }}
          >
            + Add
          </a>
        </nav>
      </div>
      <Ticker l={l} />
      {tab === "front" ? (
        <div className="bs-grid">
          <div className="bs-col bs-col-a">
            <Listing l={l} />
          </div>
          <div className="bs-col bs-col-b">
            <Limits l={l} today={today} />
            <Markets l={l} go={toRegister} />
          </div>
        </div>
      ) : tab === "register" ? (
        <Register l={l} month={route.month ?? defaultMonth(l)} cat={route.cat} go={toRegister} addFocus={addFocus} />
      ) : (
        <Statements l={l} />
      )}
      <Problem l={l} />
    </div>
  );
}

/** A change that didn't save: said briefly, out of the way. The screen has already reloaded. */
function Problem({ l }: { l: Ledger }) {
  useEffect(() => {
    if (!l.problem) return;
    const t = setTimeout(l.dismissProblem, 8000);
    return () => clearTimeout(t);
  }, [l.problem]);
  if (!l.problem) return null;
  return (
    <div className="bs-problem" role="alert">
      <span>
        <b>Not saved.</b> {l.problem}
      </span>
      <button className="bs-link" onClick={l.dismissProblem}>
        Dismiss
      </button>
    </div>
  );
}

/** The index strip under the masthead: this month, by limit. */
function Ticker({ l }: { l: Ledger }) {
  const now = l.months.find((m) => m.month === l.thisMonth);
  return (
    <div className="bs-ticker">
      {capped(l.categories).map((c) => {
        const s = now?.spending.find((x) => x.category === c.key);
        const cap = l.caps[c.key] ?? null;
        const left = cap == null ? null : cap - (s?.spent ?? 0);
        return (
          <span key={c.key} className="bs-tick">
            <b>{code(c.key)}</b>
            <span className="num">{fig(s?.spent ?? 0, true)}</span>
            {left == null ? <span className="bs-tick-sub">no limit</span> : left >= 0 ? <span className="bs-tick-sub num">{fig(left)} left</span> : <span className="bs-tick-sub num over">{fig(-left)} over</span>}
          </span>
        );
      })}
    </div>
  );
}
