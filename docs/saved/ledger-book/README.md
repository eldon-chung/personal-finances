# Saved: the Ledger book (direction A)

Tabled by Eldon on 2026-12-01: "if there's a need for a new kind of page for something maybe a tab on the navbar will pull up a page with A's design". Kept here, out of the build. Never delete it (`docs/designing-for-eldon.md`, "Build the chosen one").

**The idea:** a clerk's green-ruled columnar analysis book.
- **Material:** pale green ledger paper with feint blue rules and red money rules (dollars | cents), and printed heads in Libre Caslon. Wear is seeded per page.
- **States as material:**
  - Claude's guesses are in pencil;
  - his answers are inked over them, with a tick in the margin;
  - anything over a cap is in red ink;
  - a closed month is ruled off with a double rule.
- **Day book:** payees as lines, with the pencilled guess in the category column it would go to. Tap a column to ink the payee there.
- **Abstract:** categories by month, with the budget column at the head.
- **Desktop:** an open spread, with index tabs per month.

**What Eldon liked:** "i really do like the aesthetics of the day book".

**What wasn't clear:** he didn't follow "as pencilled" (post each charge where Claude guessed it) or "one by one" (place each charge yourself). Nor could he tell pencil (a guess), ink (posted) and the red strike-through (a posting taken back) apart. Next time, label the states.

**The code** was written against the design-session data layer (`web/src/data.ts` at commit `72dd6fe`): `ledger` props, with writes held in memory. Imports are relative to `web/src/directions/ledger/`. To bring it back, move it under `web/src/`, fix the imports, and wire it to the app's data layer.
