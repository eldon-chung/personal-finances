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
| `--hint` | `oklch(0.47 0.075 58)` | Where an unconfirmed charge is filed (brown italic) |
| `--rule` | `oklch(0.6 0.03 55)` | Hairlines |
| `--red` / `--blue` | `oklch(0.5 0.17 28)` / `oklch(0.45 0.12 252)` | Up or over, in red; down, in blue |

- **Type:**
  - Source Serif 4 for heads and names.
  - Libre Franklin with tabular lining figures (`.num`) for every figure and table. This is newspaper table type, and it's why the figures read well.
- **Words:** the paper's own. Ticker codes (FOOD, GROC, DISC) only in the strip, as a paper's index has them; beside a name they said it twice, so they went (2026-12-03). "The Ledger" masthead, "Day 24 of 30", "Unconfirmed" for what Claude filed unsure, "Limits" for caps, "Markets" for spending by month, "Register", "Statements" and "Guide".
- **Figures, and Claude's filing** (Eldon, 2026-12-03):
  - Claude files every charge. One it's unsure of goes under its best guess and counts there, so every figure is one number. It's listed under Unconfirmed until he confirms or moves it.
  - The main pages never say "Claude's guess". Why charges are filed that way is explained in the Guide only, at his asking. (Round 3's "+ unsorted" figures under each row, and their key, are gone: he asked what the guessing was for.)
  - In the Register an unconfirmed charge's category is in brown italics.
  - Up is red and down is blue, for changes ("a very very nice touch"). No change is in neither colour.

## The pages

Tabs in the masthead, kept in the URL hash (`#register/2026-11/food`, `#savings`, `#statements`, `#guide/markets`). As deployed on 2026-12-04.

- **Front page:**
  - The strip of what's left under each cap. Each opens its category's page (his ask, 2026-12-03).
  - Unconfirmed: what Claude filed unsure, by payee, in a section for each category it's filed under. Each section has its own full-width bar above its name, "All 18 as Food", all alike and joined to the name, with a clear gap above each section so a bar never reads as the end of the one before (his ask). The selected payee's section shows s. "Confirm all" at the foot keeps the rest as filed.
  - Limits: the last 3 months, the average that sets the limit, a typed limit, and this month in figures: to date, usual by now, heading for, a day, left. The figures open the category's page at its month chart.
  - Markets: months as columns, change, 3-month average, and the full months as small columns with the limit dashed. The capped three lead; the rest are tracked with no limit. A category's name or columns open its own page. What was paid from savings is apart, under All spending, which leaves it out.
- **A category's page** (`#markets/food`; `#markets/food/month` opens it at the chart), like a paper's page for one stock. From his idea: "clicking on it navigates to a page that is a lot more detailed".
  - A quote strip: to date, limit, average, change, high and low.
  - The tearsheet: the months as columns against the limit and average, red over the limit, with the largest charges beside them.
  - The month day by day: this month's running total against the last three and the limit, each month drawn its own way and labelled at its end, with a table of each one's figure by any day (hover, or tap and drag). The scale has a figure every round step and finer marks between, like a ruler (his ask). Lines, his pick of round 6's three.
  - Every day: a row for each month, a cell for each day. Hover a day to preview it; tap it for only that day's charges under the table, as the Register's rows (to check or move one), with ‹ › or the arrow keys to step through days, and Close, Esc or a second tap to go back (his ask, 2026-12-03). Steps, his pick of round 6's three.
  - Its payees by month, with change and share: "shows where my spending went".
- **Register:** a month's charges by day. Each shows its category (tap to change) and where it came from: "Statement p.3" opens the kept PDF at that page, "Text" is UOB's SMS, "Bot", and "Added" is entered on the page. Payments are added at the top, typed as on the bot ("12.50 chicken rice", "4.20 kopi cash"), with the day in words ("fri", "24 nov"). From savings is the last category: picked, the row stays open to say which pot paid ("Paid from savings", below).
- **Savings:** the months ahead as a calendar (set-asides, then the goals' pool and each goal's ready month), Kept, The banks, and Pots at the foot, where he sets them. The phone turns the calendar: months down. See "Savings, round 1" below.
- **Statements:** upload UOB's PDFs and DBS's transaction history (.tsv or .csv), by button or drop, each with a result line, then every statement imported.
- **Guide:** how to use each page, and how to read it. Explanations live here, not on the pages: "instead of adding more explainers inline on the main site, perhaps have a tab that explains it … not a tutorial but a guide or manual page" (Eldon, 2026-12-02).
  - **How-tos first** (his ask, 2026-12-03: "a 'tutorial' explaining step by step on how to do something, along with screenshots"): confirm what Claude filed, move a charge, add a cash or PayLah payment, set a limit, save for something new, pay for something from savings, upload a statement. Each step has a shot of the page at that moment. The shots are the pages' own components, drawn inert on his figures (`web/src/app/HowTo.tsx`), so they never go stale and no image of his data is committed.
  - Each part is a specimen cut from the page beside short numbered notes, like a paper's annotated graphic. The specimens are the pages' own components on his data, so they can't drift from the page: a component puts `<M at="chg"/>` where the Guide may point, and the mark shows only inside a specimen (`web/src/app/marks.tsx`).
  - Reading parts: the strip, Unconfirmed (with the keys), Limits, Markets, a category's page, Register, adding a payment (what typed lines and days read as), Savings, Statements, the bot (its real slips, from `server/bot-text.ts`), and Words.
  - When a page changes, change its Guide part in the same commit.

**Confirming** is keyboard-first, like the media manager's Triage, which he loved:
- j/k or ↓/↑ to move;
- Enter confirms where it's filed;
- 1–7 moves it to a category;
- m marks a payee mixed;
- a confirms each line of a mixed payee where it's filed;
- s, or the bar above each section's name ("All N as Food"), confirms the selected payee's whole section (every section has a bar: his ask, 2026-12-03);
- Shift+Enter, or "Confirm all" at the foot, confirms everything left as filed;
- u undoes, back to where Claude filed it (all of a "Confirm all" at once).

His way through it (2026-12-03): "quickly review all items, fix the ones that need fixing, then hit confirm to batch confirm all the rest." Confirm all sends one request (`POST /api/confirm`); a payee filed in two places is marked mixed and each line kept.

When a payee's lines are filed in more than one place, Enter marks it mixed instead of filing it all one way. On the phone, the answers open under the tapped row as 44px cells.

**The authored moment:** a confirmed payee strikes through and the table closes up. When the list empties, a double rule draws across and "All confirmed." is set. Both are skipped under reduced motion.

## Round 5 (2026-12-03): on the page side by side

His comments on rounds 3 and 4: the newspaper feel stays, but Awaiting listing is "slightly … monotonous"; the limits' bars "only provide the barest of info"; the same for the sparklines, and a click could open "a page that is a lot more detailed"; he loves the red and blue.

Three versions of each, on the real page, switched by a proof strip at the foot of the screen. It was scaffolding, gone once he'd picked (git has it: `web/src/app/proof.tsx`, removed after round 6).

| Part | A | B | C |
| --- | --- | --- | --- |
| Unconfirmed | **By section:** payees grouped by where they're filed; Enter on a section's head confirms all of it | **Lead and briefs:** the biggest payee set large with its charges, a few rows, the rest run in as briefs | **With strips:** a bar under each name for its money, and a strip of when its charges fell |
| Limits, this month | **Chart:** this month's running total against the last three months and the limit, with even pace dashed; left, a day, and usual by now beside it | **Figures:** to date, usual by now (▲▼), heading for, a day, left | **Split bar:** the bar split by payee, the biggest named, with the limit and pace marks; left and a day |
| A category's page | **Tearsheet:** the months as columns against the limit and average (red over the limit); the largest charges | **Movers:** the payees that changed it most, last month on the one before, as bars either side of an axis | **Days:** every day of every month as a shaded table, weekends marked, and the average by weekday |

**His picks (2026-12-03):**
- Unconfirmed: **A**, by section, with a button to confirm all the rest.
- Limits: **B**, the figures. The chart was "the hardest to read, overlapping text on the months … too hard to see between them", though the lines would be "the most useful to see how the expenditure evolves over the entire month". So the front page keeps the figures and the chart moves to the category's page, "done up properly".
- The category's page: **A**, the tearsheet, leads. Movers is "a very cool concept" but not helpful here; the weekday averages neither. The payees list stays: "it shows where my spending went". The days table "has great potential", but its shades of brown were hard to tell apart, "even though i REALLY love that aesthetic".

## Round 6 (2026-12-03): the month chart and every day

The proof strip switched the category page's two new parts. Only his picks are left.

| Part | A | B | C |
| --- | --- | --- | --- |
| The month, day by day | **Lines:** each of the last three months drawn its own way (the latest solid, then dashed, then dotted), labelled at its end; the limit as a rule | **Range:** the last three as one shaded range, lowest to highest by each day, and their average dashed | **Side by side:** a small chart for each of the last three, this month drawn over each, on one scale; under each, that month by today against this one |
| Every day | **Steps:** four clear shades, at round figures from a day's share of the limit (under half of it, under it, under twice it, more), with whole dollars in the cells | **Dots:** a dot per day, its area the money; past twice the top step, full and ringed | **Columns:** a column per day, its height the money; past the top step, full with a red notch |

All of the chart's versions were full width with a scale, and A and B had a table beside them: each line's figure by the day under the cursor (today at first) and for the whole month. Hovering a row picks its line out. On the phone the table sits under the chart, and the lines' ends say only the month.

**His picks (2026-12-03):** **Lines** for the chart ("i like lines the best"), with "slightly more ticks or at least subticks on the y axis": now a figure every round step, about six, and finer marks between. **Steps** for every day ("i still like steps, A the most").

With them:
- Unconfirmed: the one bar for a selected section, up in the sticky bar, was "kind of asymmetric, a little out of place". Every section now has its own bar above its name, and the small button on the head is gone. Sections left j/k; s confirms the selected payee's section.
- The strip opens each category's page, "so that we can pull up the categories quickly".
- The ticker codes beside names were redundant: gone everywhere but the strip.

## Savings, round 1 (2026-12-03): three looks for the new tab

The tab from the big purchases interview (`docs/product.md`, "Planning ahead"): what he kept each month, the set-asides it fills first (the holiday, the family visit), then his goals (the wet vacuum, then the washing machine), and how much of the UOB balance is spoken for. Built on his real data, from `GET /api/plan` (`server/plan.ts`).

A proof strip at the foot switches the look, and the start:
- **December:** the pots start empty, as he chose, so everything ahead is at his pace.
- **October (preview):** as if they'd started in October, so the two months with a bank statement fill them and the inked states show. Only for comparing looks.

| | A Ledger book | B Appeal | C Schedule |
| --- | --- | --- | --- |
| What it is | The tabled ledger book (`docs/saved/ledger-book/`), opened at its savings pages: the abstract of what he kept each month facing the funds, a column for each pot | Each pot as a newspaper appeal's totaliser, in the paper's own type | The months ahead as a paper's forward calendar: pots down, months across |
| What's in a pot | Each month's line: what went in, over what's in it | The ink column; month marks at the side at each month's level | Each cell: what's in it at the month's end, what went in, in four clear steps of how full (as Steps) |
| From statements vs at his pace | Ink vs pencil, labelled at the foot (his note on the old book: label the states) | Ink vs hatched, with a key | Upright vs italic, under an "At your pace" band, with a key |
| A pot full | Ruled off with a double rule, "Full" written in, the rest of its column struck through | "Full Jan 2027" under the tube | The cell in the darkest step, "Full" |
| The moment | The rule-off drawn across | The columns rising | None |
| Phone | The pages stack | Two totalisers a row | The table turns: months down, pots across |

**Recommended: A.** The ledger is the right object for money set aside, with a column per fund, and pencil against ink answers "is this real or projected?" without a key to look up. It's the look he tabled for a page like this one.

B and C keep The Ledger's paper. Both put the kept table and the bank split under the main part.

**Round 1's notes:**
- **The tab bar:** with a sixth tab, "Front page" reads "Front" on a phone, and the tabs are 13px there.
- The Guide part came with the pick (below).
- The proof strip was scaffolding, as round 5's was, and went with the pick (git has `web/src/app/savings/proof.tsx`, `Book.tsx`, `book.css` and `Appeal.tsx`).

**His pick: C, Schedule** ("i think shcedule looks the best actually", 2026-12-03), over the recommended ledger book. Built properly the same day:
- **The page:** the forward calendar, then Kept and the UOB account side by side, then **Pots** at the foot, where he sets them. The pots are in the database now (table `pots`), not in code.
- **Pots:** a name and an amount, saved on leaving the field as Limits' are; a set-aside's month (a select); a goal's order (↑ Move up); Remove in two taps, as the Register's; a new one on each group's last line. On a phone the four columns tighten, and the names keep their full width.
- **The phone's turned table** gives the pots' whole names, wrapped, with the amount and "by Jun" under each. It marks Full too.
- **The Guide:** a Savings part, the calendar across the page with its notes under (a "stacked" part, as the table is wide), and a how-to, "Save for something new". Words: Left in UOB, At your pace, Set aside, Saving for. The how-to's tab shot has Savings in it.
- **The ledger book stays tabled** in `docs/saved/ledger-book/`.

**One pool for the goals** (his idea, the same evening; `docs/product.md`, "Decided (2026-12-03, evening)"):
- Under Saving for, a **Pool** row fills like a set-aside, up to what the goals cost together ("For both"), with "All ready" in its full month. Each goal's row is blank until the pool covers its price, "Ready" in the darkest step that month, then the lightest step while it stays covered. The Ready column (was Full) gives each one's month.
- **Left in the banks**, not "Left in UOB": PayLah through DBS counts as spending now. **The banks** lists each account with its day (UOB's from its running balance, DBS's as its export states it), their total, and the split.
- **Pots:** the goals have no order, so Move up went; beside each goal, the month it's ready.
- **Phone:** the turned table has the set-asides, the Pool, and a Ready column naming the goals that become ready that month ("All ready" when the pool covers them all).

**Paid from savings** (his decision, "Any charge"; built the same evening, deployed 2026-12-04 with the rest of Savings):
- **Register:** From savings is the last category. Picking it keeps the row open, with a **Paid from** row under the categories: The pool (the default), each set-aside, and "Bought:" each goal not yet bought. The row then reads "From savings" with the pot in small italics. In a category's Register, the row stays while it's open, though it no longer matches.
- **Phone:** the chosen pot stays in its place under "Paid from" (the categories' chosen one still goes to the top as "Filed:").
- **Savings:** "−… paid", in italics, under what went in, in the pot that paid. A bought goal reads "Bought" in the darkest step that month and is blank after; its Ready column says "Bought Dec 2026", as Pots does. The Pool's wanted figure and its shading go by the goals still to buy ("For the washing machine"). The phone's Ready column names "Bought: …" in italics.
- **Markets:** under All spending, a "Paid from savings, not in the spending above" group, and All spending leaves it out.
- **Unconfirmed** doesn't offer it (an answer there can be a payee's rule). The Guide has the word, notes in Register, Markets and Savings, and a how-to, "Pay for something from savings".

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
