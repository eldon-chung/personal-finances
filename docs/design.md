# Design

How the screen looks, and why. Read it before any UI work, together with `docs/designing-for-eldon.md` (how design work with Eldon goes).

## The look: The Ledger

Chosen on 2026-12-01 from four directions on his real transactions, then a mix (below). It's the markets pages of a salmon financial paper: "C's broadsheet actually looks the most readable … the stats display best on C". He likes that it shows trends.

**The balance:** a tool, like the media manager's Routing. Style comes from type, colour and rules: flat newsprint, ink, hairline and heavy rules, a masthead. It has no textures, shadows, rounded cards or pills, and nothing generic.

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `oklch(0.955 0.024 62)` | The page (salmon newsprint) |
| `--band` / `--sel` | `oklch(0.915 0.034 60)` / `oklch(0.885 0.045 58)` | This month's column; the selected row |
| `--ink` | `oklch(0.22 0.012 50)` | Text, rules, the primary answer cell |
| `--mute` / `--faint` | `oklch(0.43 0.02 50)` / `oklch(0.47 0.025 50)` | Secondary text; provisional change figures |
| `--hint` | `oklch(0.47 0.075 58)` | Claude's guesses and "+ unsorted" figures (brown italic) |
| `--rule` | `oklch(0.6 0.03 55)` | Hairlines |
| `--red` / `--blue` | `oklch(0.5 0.17 28)` / `oklch(0.45 0.12 252)` | Up or over, in red; down, in blue |

- **Type:**
  - Source Serif 4 for heads and names.
  - Libre Franklin with tabular lining figures (`.num`) for every figure and table. This is newspaper table type, and it's why the figures read well.
- **Words:** the paper's own. "The Ledger" masthead, "Day 24 of 30", "Awaiting listing" for sorting, "Limits" for caps, "Markets" for spending by month, "Register", "Statements" and "Guide".
- **Figures, and what's unsorted:**
  - A figure is what's sorted.
  - Beneath it, "+81" in brown italic is unsorted money Claude guesses belongs to that row. A key in the same style, "+ unsorted, Claude's guess", is shown while anything is unsorted, and opens the Guide's Markets part. (Eldon didn't follow the pluses without it.)
  - A month-on-month change is set in muted italic, as provisional, while much of either month is unsorted.

## The pages

Tabs in the masthead, kept in the URL hash (`#register/2026-11/food`, `#statements`, `#guide/markets`).

- **Front page:**
  - The strip of what's left under each cap.
  - Awaiting listing: the queue by payee.
  - Limits: the last 3 months, the average that sets the limit, a typed limit, and this month's gauge with a pace tick.
  - Markets: months as columns, change, 3-month average and a sparkline. The capped three lead; the rest are tracked with no limit.
- **Register:** a month's charges by day. Each shows its category (tap to change) and where it came from: "Statement p.3" opens the kept PDF at that page, "Text" is UOB's SMS, "Bot", and "Added" is entered on the page. Payments are added at the top, typed as on the bot ("12.50 chicken rice", "4.20 kopi cash"), with the day in words ("fri", "24 nov").
- **Statements:** upload UOB's downloads (button or drop), each with a result line, then every statement imported.
- **Guide:** how to read each page. Explanations live here, not on the pages: "instead of adding more explainers inline on the main site, perhaps have a tab that explains it … not a tutorial but a guide or manual page" (Eldon, 2026-12-02).
  - Each part is a specimen cut from the page beside short numbered notes, like a paper's annotated graphic. The specimens are the pages' own components on his data, so they can't drift from the page: a component puts `<M at="chg"/>` where the Guide may point, and the mark shows only inside a specimen (`web/src/app/marks.tsx`).
  - Parts: the strip, Awaiting listing (with the keys), Limits, Markets, Register, adding a payment (what typed lines and days read as), Statements, the bot (its real slips, from `server/bot-text.ts`), and Words.
  - When a page changes, change its Guide part in the same commit.

**Sorting** is keyboard-first, like the media manager's Triage, which he loved:
- j/k or ↓/↑ to move;
- Enter takes Claude's guess;
- 1–7 picks a category;
- m marks a payee mixed;
- a takes Claude's guess for each line of a mixed payee;
- u undoes.

When Claude's guesses for a payee split, Enter marks it mixed instead of filing it all one way. On the phone, the answers open under the tapped row as 44px cells.

**The authored moment:** a listed payee strikes through and the table closes up. When the queue empties, a double rule draws across and "All listed." is set. Both are skipped under reduced motion.

## The bot's replies

Printed slips (picked from direction B):
- a few lines in `<pre>`, 28 characters wide, with the figures aligned;
- a bar filling toward each cap;
- "Food: over by $15.00" in bold above the slip, because Telegram can't bold inside `<pre>`.

They're made in `server/bot-text.ts`.

## Directions tried (2026-12-01)

| Direction | What it was | Fate |
| --- | --- | --- |
| A Ledger | A clerk's green-ruled analysis book: Claude's guesses in pencil, his answers inked over them, over a cap in red ink; day book facing the abstract | Tabled for a later page; saved in `docs/saved/ledger-book/`. He loved the day book's look, but pencil, ink and strike-through needed labels |
| B Spike | Thermal receipts on steel spikes, a cap as a spike's length, old months fading | Out; its printed slips became the bot's replies |
| C Broadsheet | The above | Chosen |
| D Banknote | Each cap a guilloche banknote, punched as it's spent; unsorted charges as specimens | Out |
| E Ledger, set for reading | C's tables and triage written in A's book | Out: "the only way i can foresee this going forward is that we adopt C's design as the main one" |
