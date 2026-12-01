# CLAUDE.md

Personal finances: a platform Eldon is building with Claude to track his spending, his net worth over time and his investments, and to plan ahead. Just for him. Status (2026-12-01): **the first slice's plumbing runs at `https://ledger.lyena.top`**, on the ODROID: parsers, import and matching, Claude's categorising, the bot and the API, with his card and bank downloads imported. The screen is a bare upload page until the design session. What it's for, what's decided and the open questions are in `docs/product.md`. Samples are in `~/finance-samples`, with scrambled copies in `~/finance-samples/scrambled`.

## Next sessions

1. **Design directions** on his real transactions: the slice's screen (spending by month and category, sorting what's unsorted, and setting the three caps) and the bot's replies. **Sorting is part of the screen** (Eldon, 2026-12-01), not a bot command first: 214 charges Claude was unsure of wait there, from 64 payees (the top 10 cover 140), and one answer per payee sorts all its charges. The caps come after, from what he actually spent. Transactions may be shown to Claude ("transactions, not documents"). Read `docs/designing-for-eldon.md` first. React with Vite goes in then (the stack in `docs/product.md`); the bare page in `server/page.ts` is scaffolding, deleted when the screen lands.
2. **The MCP server** in the same app (`docs/product.md`, "The stack"): look up spending, fix categories, add an entry. Claude's changes beyond categories wait for his OK on the bot.
3. **Open with him:** the Health and Tax categories Claude added, and anything in "Open questions".

## Running it

| What | How |
| --- | --- |
| Tests and types | `npm test`, `npm run typecheck`. Node 26 is in `~/.local` on the ODROID (not a system package) |
| Development server | `npm run dev:server` on `127.0.0.1:3102`, data in `data/` (gitignored). The bot stays off (`BOT=off`) so it never competes with the running app for Telegram's updates |
| His real documents | `node tools/check.ts FILE...` runs the parsers and prints only counts and pass/fail; `node tools/import.ts DB FILE...` imports, printing counts. Line numbers they print match the scrambled copy's |
| The running app | `sg docker -c "docker compose -f deploy/compose.yml up -d --build"` (this shell isn't in the `docker` group; `sg` is). Data in `/drive/finances` (dataset `drive/apps/finances`), port `127.0.0.1:8098`, Caddy's site `ledger.lyena.top`. Keys in `.env`: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (`tools/bot-chat.ts` finds it), `ANTHROPIC_API_KEY` (his first lasts 30 days: **renew by 2026-12-31**), `PAGE_URL`. Check with `curl -s https://ledger.lyena.top/api/health` |
| One-time box setup | `deploy/odroid-setup.sh`, run by Eldon with `sudo`: the dataset and the Caddy site |

## Where it lives

| What | Where |
| --- | --- |
| Repo | `eldon-chung/personal-finances` (private), cloned at `~/Code/personal-finances` |
| Developed on | `eldon-odroidh4` |
| Runs on | `eldon-odroidh4` until the OptiPlex is reinstalled, then `eldon-optiplex5060`: the OptiPlex runs the apps and the ODROID stores (Eldon, 2026-12-01). Moving means copying `/drive/finances` |
| Backups | On the ODROID: `sanoid` snapshots `drive/apps/finances`, and the app writes a daily copy of its database into `/drive/finances/backups`. On the OptiPlex, later: the ODROID pulls its data nightly into `/drive/backups` |

How both servers are set up, and their rules, are in `~/Code/nas-docs` (read its `CLAUDE.md` before deploying anything, or touching either server).

## Read first

- **`docs/product.md`:** what it's for, what's decided, and the open questions. Read it before any work.
- **`docs/designing-for-eldon.md`:** how he likes his platforms designed and how design work with him goes. Read it before any UI or design work.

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
