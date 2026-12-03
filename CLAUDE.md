# CLAUDE.md

Personal finances: a platform Eldon is building with Claude to track his spending, his net worth over time and his investments, and to plan ahead. Just for him.

**Status (2026-12-04):**
- **It runs at `https://ledger.lyena.top`**, on the OptiPlex since 2026-12-03 (on the ODROID before): parsers, import and matching, Claude's categorising, the bot, the API and the screen, with his UOB card and bank downloads imported.
- **The screen, "The Ledger", has had six design rounds** (`docs/design.md`), along with the bot's slip replies. He's content with it for now ("ok good", 2026-12-03).
- **Savings, DBS downloads and paying from savings were deployed 2026-12-04 00:15** (he said "yes deploy it"). The live Savings tab counts UOB only until he uploads his DBS file.
- **He's stepped away for now** ("my attention is split elsewhere. i'll come back to this at some point", 2026-12-04). Nothing is half-done. Start from "Next sessions" when he's back.

What it's for, what's decided and the open questions are in `docs/product.md`. Samples are in `~/finance-samples`, with scrambled copies in `~/finance-samples/scrambled`.

## Next sessions

1. **When he's back: a few quick things with him.** Each takes a minute.
   - **Upload the DBS file on Statements:** `~/finance-samples/transaction_history.tsv`, or a fresh download from digibank (.tsv or .csv). Claude files its PayLah payments, with his key, and they wait in Unconfirmed. Until then, Savings' pace counts UOB only and runs high.
   - **Check "How the page works it out"** (`docs/product.md`, "Planning ahead"): how Savings gets its figures.
   - **Try From savings** on the Register, and say whether picking the pot there is enough or the bot should ask too (`docs/product.md`, "Open questions").
   - **Check the slips' bars** on his phone (also in "Open questions").
   - Optionally, upload his two UOB downloads again on Statements. Their imports have no kept PDF; uploading links their charges and adds nothing twice.
2. **Insurance claims:** he wants to track what he might claim (2026-12-03): physio, psych and therapy, through his employer's benefit, paid back by GIRO. Interview first (`docs/product.md`, "Insurance claims"). Automating the claims comes later.
3. **More design rounds on The Ledger,** whenever he has comments (`docs/design.md`, which has each round and his picks).
   - **Refresh `data/design` from the live database first,** with `vacuum into` (safe while the app runs). Never copy the other way again. As of 2026-12-04 it's a copy of the live data from 2026-12-03, with his DBS file uploaded and migrations 5–7. `finances.before-dbs.db` there is from before the upload, and `finances.before-round5.db` from before round 5 filed Claude's 209 unsure charges.
   - Start both servers: `DATA_DIR=data/design npm run dev:server`, then `WEB_HOST=100.74.124.112 npm run dev:web`. He looks at `http://eldon-optiplex5060:5181/?today=2026-11-24` on his desktop and phone. Writes there land in `data/design`.
   - The rounds:
     - Round 3 added the tabs, adding a payment on the page, and uploads.
     - Round 4 added the Guide.
     - Round 5: Claude files every charge; Unconfirmed by section, with Confirm all; Limits in figures; a page for each category.
     - Round 6 (2026-12-03): that page's month chart (Lines) and every-day table (Steps); a bar above each Unconfirmed section; the strip opens a category's page.
     - Savings, round 1 (2026-12-03): three looks; he picked C, Schedule. Then the pool, and paying from savings.
   - Three versions of a part side by side used a proof strip, which is now removed (git has `web/src/app/proof.tsx`).
4. **Claude as his finance planner** (his idea, 2026-12-03; `docs/product.md`, "Planning ahead"): a deep dive when he's free. Lay out the strategies so he knows his options (not advice), he decides, and what he picks goes into the platform. It covers the long term (the home, retirement), which he doesn't know how to plan yet.
5. **The MCP server** in the same app (`docs/product.md`, "The stack"): look up spending, fix categories, add an entry. Claude's changes beyond categories wait for his OK on the bot.
6. **Open with him:** the Health and Tax categories Claude added, and the rest of "Open questions" in `docs/product.md`.
7. **Renew the Anthropic API key by 2026-12-31** (his first lasts 30 days). Without it, the bot asks about every new charge, and uploads aren't filed.

## What's built

| Part | Where | Notes |
| --- | --- | --- |
| UOB card and account downloads (PDF) | `server/parse/` | Each charge counts once, however many places it's seen |
| UOB's texts, the bot | `server/bot.ts`, `server/bot-text.ts` | Slips as replies; `/left` |
| DBS digibank's transaction history (.tsv, .csv) | `server/parse/dbs-history.ts`, `importDbs` in `server/ledger.ts` | PayLah top-ups become PayLah payments (payee "PayLah", sorted one by one) or meet what was logged on the bot; interest is income. The download's stated balance is kept (`imports.balance`) |
| Claude's filing | `server/claude.ts` | Every charge filed; the unsure ones wait in Unconfirmed. Never From savings |
| The screen | `web/src/app/` | Front page (Unconfirmed, Limits, Markets), Register, Savings, Statements, Guide (with how-tos), a page for each category |
| Savings | `server/plan.ts`, `web/src/app/savings/` | Set-asides fill first, then one pool for the goals; pots set on the page (table `pots`) |
| Paying from savings | category `savings` ("From savings"), `txns.pot_id` | The pot that paid: a set-aside, a goal it bought, or null for the pool. Chosen on the Register, one charge at a time |

The database's schema is at 7 (`server/db.ts`, append-only).

## Deploys

| When | Image | To roll back to before it |
| --- | --- | --- |
| 2026-12-04 00:15: Savings, DBS, paying from savings (schema 4 → 7) | `7de8c02b…` | Image `finances:2026-12-03`, database `/drive/finances/backups/before-savings-2026-12-04.db` (integrity ok, schema 4, 708 charges) |
| 2026-12-03 10:37: The Ledger; the design database became the live one | `4c481a9f…` | Image `finances:2026-12-01`, database `/drive/finances/backups/before-ledger-2026-12-03.db` |

- **Before a deploy:** copy the live database with `vacuum into` to `/drive/finances/backups/before-<what>-<date>.db` (the `before-` name escapes the app's pruning of `finances-*.db`), check it, and `docker tag finances:local finances:<today>`. The OptiPlex has no ZFS snapshots yet.
- **To roll back:** `docker compose -f deploy/compose.yml down`. Move `finances.db`, `finances.db-wal` and `finances.db-shm` in `/drive/finances` aside (an old database must not meet a newer WAL), and copy the backup in as `finances.db`. Then `docker tag finances:<tag> finances:local` and `docker compose -f deploy/compose.yml up -d --no-build`. Ask him first.
- nas-docs (`optiplex/services.md`, "The finance app") records the last deploy too.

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
