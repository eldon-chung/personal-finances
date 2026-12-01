# CLAUDE.md

Personal finances: a platform Eldon is building with Claude to track his spending, his net worth over time and his investments, and to plan ahead. Just for him. Status (2026-12-01): **interviewed, no code yet.** The interview is in `docs/product.md`, and so is the first slice (live caps). Samples are in `~/finance-samples`, with scrambled copies in `~/finance-samples/scrambled`.

## Next sessions

1. **The stack, then the slice's plumbing.**
   - Choose the stack. His other apps (the scheduler, the media manager) are the reference: see `~/Code/nas-docs` and the scheduler's repo.
   - Settle the points under "Proposed, for the stack session" in `docs/product.md`: one foundation, Claude through MCP, and sharing `BipBeepBot` with the scheduler.
   - Build what needs no design: parsers for the UOB downloads and both SMS formats, written from the scrambled copies and checked locally against the statements' own totals. Then the import, matching and dedup rules from `docs/product.md`, and SMS forwarding from his Android phone.
2. **Design directions,** once the parsers can produce his real transactions. Those may be shown to Claude: "transactions, not documents". The surfaces are the slice's screen (spending by month and category, and setting the three caps) and the bot's replies. Read `docs/designing-for-eldon.md` first.

## Where it lives

| What | Where |
| --- | --- |
| Repo | `eldon-chung/personal-finances` (private), cloned at `~/Code/personal-finances` |
| Developed on | `eldon-odroidh4`, for now: the OptiPlex is due a reinstall (Debian 13 on a new SSD) |
| Runs on | `eldon-optiplex5060`, once built: the OptiPlex runs the apps and the ODROID stores (Eldon, 2026-12-01) |
| Backups | The ODROID pulls its data nightly into `/drive/backups`, where `sanoid` snapshots keep it |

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
- **Sending his documents or data to an outside service is his decision,** the Claude API included. Until he decides (an open question), parsing work stays local.
- **Don't repeat account numbers, balances or personal details** into commits, docs or chat beyond what the task needs.
- **Secrets** (API keys, tokens) go in a gitignored `.env`. Never print them.
- **Design is breadth first, and nothing generic.** 3–5 real directions on his real data, side by side; he picks or combines. No AI look: see `docs/designing-for-eldon.md`.
- **Commits and pushes** to this repo are fine. Use the repo-local identity (`eldon-chung`); this box has no global one.
