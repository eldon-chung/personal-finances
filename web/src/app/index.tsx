// The slice's screen, "The Ledger": the markets pages of a salmon financial paper (Eldon picked
// it from four directions, 2026-12-01, for how readable its figures are). A tool: style from
// type, colour and rules. Confirming Claude's filing is the queue, spending is the markets
// tables, caps are limits, and a category has a page of its own.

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
import { Guide } from "./Guide.tsx";
import { Ticker } from "./Ticker.tsx";
import { Category } from "./Category.tsx";
import { Savings } from "./savings/Savings.tsx";
import { dateline, dayOf, readRoute, routeHash, type Route } from "./util.ts";

/** The page in the URL's hash, so reload and back work. */
function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState(() => readRoute(location.hash));
  useEffect(() => {
    const on = () => setRoute(readRoute(location.hash));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  // A new page starts at its top; a section (of the front page or the Guide) scrolls to itself.
  const at = route.tab === "front" ? route.at : route.tab === "guide" && route.at ? `guide-${route.at}` : undefined;
  useEffect(() => {
    if (at) requestAnimationFrame(() => document.getElementById(at)?.scrollIntoView({ block: "start" }));
    else scrollTo(0, 0);
  }, [route.tab, at]);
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
  const front = tab === "front" || tab === "category";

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
          <span>unconfirmed</span>
        </a>
      </header>
      <div className="bs-dateline">
        <span className="bs-date">{dateline(today)}</span>
        <nav className="bs-tabs">
          <a href="#" className={front ? "on" : ""} aria-current={tab === "front" ? "page" : undefined} onClick={(e) => (e.preventDefault(), go({ tab: "front" }))}>
            <span className="bs-wide">Front page</span>
            <span className="bs-narrow">Front</span>
          </a>
          <a href="#register" className={tab === "register" ? "on" : ""} aria-current={tab === "register" ? "page" : undefined}>
            Register
          </a>
          <a href="#savings" className={tab === "savings" ? "on" : ""} aria-current={tab === "savings" ? "page" : undefined}>
            Savings
          </a>
          <a href="#statements" className={tab === "statements" ? "on" : ""} aria-current={tab === "statements" ? "page" : undefined}>
            Statements
          </a>
          <a href="#guide" className={tab === "guide" ? "on" : ""} aria-current={tab === "guide" ? "page" : undefined}>
            Guide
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
      ) : tab === "category" ? (
        <Category l={l} cat={route.cat} at={route.at} day={day} go={toRegister} />
      ) : tab === "register" ? (
        <Register l={l} month={route.month ?? defaultMonth(l)} cat={route.cat} go={toRegister} addFocus={addFocus} />
      ) : tab === "statements" ? (
        <Statements l={l} />
      ) : tab === "savings" ? (
        <Savings />
      ) : (
        <Guide l={l} today={today} />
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
