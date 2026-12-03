# CLAUDE.md

Personal finances: a platform Eldon is building with Claude to track his spending, his net worth over time and his investments, and to plan ahead. Just for him.

**Status (2026-12-04):**
- **The first slice's plumbing runs at `https://ledger.lyena.top`**, on the OptiPlex since 2026-12-03 (on the ODROID before): parsers, import and matching, Claude's categorising, the bot and the API, with his card and bank downloads imported.
- **The screen, "The Ledger", has had six design rounds** (`docs/design.md`), along with the bot's slip replies. He's content with it for now ("ok good", 2026-12-03). **Deployed 2026-12-03 10:37**, with his confirming from the design session (the design database became the live one).
- **The Savings tab** (big purchases), **DBS's downloads** and **paying from savings** are built on `main` and run on the dev servers; not deployed yet.

What it's for, what's decided and the open questions are in `docs/product.md`. Samples are in `~/finance-samples`, with scrambled copies in `~/finance-samples/scrambled`.

## Next sessions

1. **Savings, DBS and paying from savings: built, not deployed** (2026-12-03, evening). See `docs/design.md` ("Savings, round 1", then "One pool for the goals" and "Paid from savings") and `docs/product.md` ("Decided (2026-12-03, evening)", "Buying from a pot", "How the page works it out").
   - **Savings:** his pick, C (Schedule): the forward calendar, Kept, The banks, and Pots at the foot, where he sets them (`server/plan.ts`). The goals share **one pool**, and each is ready once the pool covers its price (his idea).
   - **DBS:** digibank's transaction history (.tsv, or .csv) is read by `server/parse/dbs-history.ts`. PayLah top-ups come in as PayLah payments, sorted one by one, or they meet what was logged on the bot. His file is `~/finance-samples/transaction_history.tsv`. Of the two he sent first, the PDF has no text and the .xlsx isn't imported (the scrambler reads it).
   - **Paying from savings:** the category From savings, with the pot that paid (`txns.pot_id`; null is the pool). It's chosen on the Register.
   - **Deploy when he says.** The live database is at schema 4. Migration 5 adds `pots` with his four (the trips at $3k each by June, then the vacuum and the washer at $2k). Migration 6 adds a download's stated balance, and 7 adds From savings. After deploying, he uploads the DBS file on Statements himself: Claude sorts its PayLah payments, with his key.
   - **Have him check** "How the page works it out" (`docs/product.md`).
   - **Insurance claims:** he wants to track what he might claim (2026-12-03): physio, psych and therapy, through his employer's benefit, paid back by GIRO. Interview first (`docs/product.md`, "Insurance claims"). Automating the claims comes later.
2. **Deployed 2026-12-03 10:37** (image `4c481a9f…`). How it went:
   - The live database still ended at charge 707, so the design database became the live one: integrity ok, schema 4, 707 charges, 116 he confirmed, 167 payee rules.
   - The live database before is `/drive/finances/backups/before-ledger-2026-12-03.db` (that name escapes the app's pruning of `finances-*.db`). The old image is kept as `finances:2026-12-01`. To roll back: stop, put that file back as `finances.db`, and start with `image: finances:2026-12-01`.
   - Still to do with him:
     - Check the slips' bars on his phone (an open question in `docs/product.md`).
     - Optionally, upload his two downloads again on Statements. Their imports have no kept PDF; uploading links their charges and adds nothing twice.
3. **More design rounds on The Ledger,** whenever he has comments (`docs/design.md`, which has each round and his picks).
   - `data/design` stopped at the deploy (2026-12-03), and the live data moves on from there. Since then it has had his DBS file uploaded, and migrations 5–7 (`data/design/finances.before-dbs.db` is from before the upload). Before a round, refresh it from the live database with `vacuum into` (safe while the app runs). Never copy the other way again.
   - Start both servers: `DATA_DIR=data/design npm run dev:server`, then `WEB_HOST=100.74.124.112 npm run dev:web`. He looks at `http://eldon-optiplex5060:5181/?today=2026-11-24` on his desktop and phone.
   - Writes there land in `data/design`: a copy of the live data with Claude's guesses for the 209 charges it was unsure of, and his confirming since. `data/design/finances.before-round5.db` is that copy as it was before round 5 filed them.
   - The rounds:
     - Round 3 added the tabs, adding a payment on the page, and uploads.
     - Round 4 added the Guide.
     - Round 5: Claude files every charge; Unconfirmed by section, with Confirm all; Limits in figures; a page for each category.
     - Round 6 (2026-12-03): that page's month chart (Lines) and every-day table (Steps); a bar above each Unconfirmed section; the strip opens a category's page.
   - Three versions of a part side by side used a proof strip, which is now removed (git has `web/src/app/proof.tsx`).
4. **Claude as his finance planner** (his idea, 2026-12-03; `docs/product.md`, "Planning ahead"): a deep dive when he's free. Lay out the strategies so he knows his options (not advice), he decides, and what he picks goes into the platform. It covers the long term (the home, retirement), which he doesn't know how to plan yet.
5. **The MCP server** in the same app (`docs/product.md`, "The stack"): look up spending, fix categories, add an entry. Claude's changes beyond categories wait for his OK on the bot.
6. **Open with him:** the Health and Tax categories Claude added, and anything in "Open questions".

## Running it

| What | How |
| --- | --- |
| Tests and types | `npm test`, `npm run typecheck`. Node 26 (v26.14.0) is in `~/.local` on the OptiPlex, copied from the ODROID's (not a system package; `~/.local/bin` is on the login shell's `PATH`) |
| Development server | `npm run dev:server` on `127.0.0.1:3102`, data in `data/` (gitignored). The bot stays off (`BOT=off`) so it never competes with the running app for Telegram's updates. The design session ran it on a copy of the live data: `DATA_DIR=data/design` |
| The screen | `WEB_HOST=100.74.124.112 npm run dev:web` serves it on the tailnet at `http://eldon-optiplex5060:5181/`, proxying `/api` to the development server, so he can look from his desktop or phone. `?dry` keeps changes in memory (for screenshots), and `?today=2026-11-24` is the dev clock. `npm run build` builds it into `web/dist`, which the app serves when `WEB_DIST` is set (the image does) |
| Screenshots | In Firefox, his browser, through `puppeteer-core` with `/usr/bin/firefox-esr` (WebDriver BiDi). Install it in the session's scratchpad, not the repo |
| His real documents | `node tools/check.ts FILE...` runs the parsers and prints only counts and pass/fail; `node tools/import.ts DB FILE...` imports, printing counts. Line numbers they print match the scrambled copy's |
| The running app | `docker compose -f deploy/compose.yml up -d --build` (`eldon` is in the `docker` group). Rebuilding deploys `main`, so only when he says. Data in `/drive/finances` (on the SSD until the OptiPlex's ZFS pool is set up, then the dataset `data/finances`; nas-docs' `plans/optiplex-zfs-backups-and-ledger.md`), port `127.0.0.1:8098`, Caddy's site `ledger.lyena.top`. Keys in `.env`: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (`tools/bot-chat.ts` finds it), `ANTHROPIC_API_KEY` (his first lasts 30 days: **renew by 2026-12-31**), `PAGE_URL`. Check with `curl -s https://ledger.lyena.top/api/health` |
| One-time box setup | In nas-docs: `optiplex/scripts/add-ledger-site.sh` (the Caddy site, `/drive/finances`) and `setup-zfs-and-backups.sh` (the dataset). The ODROID's old `deploy/odroid-setup.sh` is gone; git has it |

## Where it lives

| What | Where |
| --- | --- |
| Repo | `eldon-chung/personal-finances` (private), cloned at `~/Code/personal-finances` |
| Developed on | `eldon-optiplex5060` since 2026-12-03 (`eldon-odroidh4` before; its checkout there is stale) |
| Runs on | `eldon-optiplex5060` since 2026-12-03: the OptiPlex runs the apps and the ODROID stores (Eldon, 2026-12-01). Before, on `eldon-odroidh4` |
| Backups | The app writes a daily copy of its database into `/drive/finances/backups`. Once the OptiPlex's ZFS pool is set up (planned 2026-12-04): `sanoid` snapshots `data/finances` there, and the ODROID pulls the snapshots nightly into `drive/backups/optiplex/finances`. The ODROID's old dataset `drive/apps/finances` keeps the data as of 2026-12-03 until Eldon deletes it |

How both servers are set up, and their rules, are in `~/Code/nas-docs` (read its `CLAUDE.md` before deploying anything, or touching either server).

## Read first

- **`docs/product.md`:** what it's for, what's decided, and the open questions. Read it before any work.
- **`docs/designing-for-eldon.md`:** how he likes his platforms designed and how design work with him goes. Read it before any UI or design work.
- **`docs/design.md`:** how the screen looks and why, and the directions tried. `docs/saved/` keeps ideas he tabled; never delete them.

## Interviewing Eldon (done 2026-12-01; the method, for later rounds)

Eldon wants to be interviewed about his use cases before anything is built, as the scheduler and the media manager were. His ideas are scattered; the interview turns them into a product.

- **Start from his life, not from features.** Ask what he does with money today and what he wishes he knew. Ask for real, recent episodes ("the last time you checked whether you could afford something, what did you do?"); they make better requirements than hypotheticals.
- **One area at a time,** following the open questions in `docs/product.md`. Let him wander; file what he says under the right area.
- **Write it down as you go** in `docs/product.md`: user stories in his words, decisions with dates, and the questions still open. Commit and push at natural breaks.
- **Ask with concrete options and a recommended one** when a real decision comes up; he answers those quickly. Don't ask about implementation details.
- **End with a first slice:** the smallest thing he'd use next week, end to end on his real data. Design directions and the stack come after, in their own sessions.

## Rules

- **His financial data never goes in git.** Real statements, payslips, receipts and exports stay on his servers: samples in `~/finance-samples` (outside the repo), app data under `data/` or the server's `/drive`. Test fixtures are synthetic, or redacted with his OK. `.gitignore` guards `data/`, `samples/` and `.env*`, but don't rely on it.
- **Claude never opens his original documents.** Run `python3 -I tools/scramble.py ~/finance-samples/scrambled <files>` and read only the scrambled copies. Questions about the real data are answered by code run locally that prints counts or pass/fail, never the text (Eldon, 2026-12-01).
- **Sending his documents or data to an outside service is his decision.** Decided (2026-12-01): transactions (payee, description without long numbers, amount) may go to the Claude API with his key; documents never do. His texts and bot entries pass through Telegram, his choice. Statements go in through the app's page, not the bot.
- **Don't repeat account numbers, balances or personal details** into commits, docs or chat beyond what the task needs.
- **Secrets** (API keys, tokens) go in a gitignored `.env`. Never print them.
- **Design is breadth first, and nothing generic.** 3–5 real directions on his real data, side by side; he picks or combines. No AI look: see `docs/designing-for-eldon.md`.
- **Commits and pushes** to this repo are fine. Use the repo-local identity (`eldon-chung`); this box has no global one.
