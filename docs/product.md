# Product

What the personal finances platform does for Eldon, and the decisions behind it. Started on 2026-12-01 from his first answers. The interview (see `CLAUDE.md`) fills in the rest.

## In one line

Not written yet. It comes out of the interview: one sentence on what the platform does for him, the way the media manager's is "paste a magnet, and the right files end up in the right folder of the right app".

## Who, where

| | |
| --- | --- |
| Users | Eldon only (2026-12-01) |
| Runs on | The OptiPlex, once built. Its data is backed up nightly to the ODROID (2026-12-01) |
| Developed on | The ODROID, while the OptiPlex waits for its reinstall |
| Reached at | Over the tailnet, like his other apps. The name isn't chosen |
| Devices | Not settled. His other apps are used on desktop in Firefox, and the scheduler on his phone too |

## What he wants (2026-12-01)

All four, knowing it's a lot. His ideas are scattered, so this list is a starting point, not a spec.

| Area | What it means, so far |
| --- | --- |
| Spending | Where the money goes each month, by category, perhaps against a budget |
| Net worth over time | Every account, CPF, investments and debts in one total, month by month |
| Investments | Holdings, returns and allocation across brokerages |
| Planning ahead | Goals and projections: savings targets, big purchases, retirement, "what if I…" |

**Getting data in: both** imports and manual entry. Imports carry the bulk; quick manual entry covers cash and odd items.

**Parsers for his common documents:** receipts, payslips and bank statements, mostly PDFs.

**Claude can step in for him.** He wants Claude to be able to act on his finances, and maybe to work with the platform directly (he wondered whether that needs MCP).

## Why not Actual Budget

He ran Actual Budget on the OptiPlex until 2026-11-28. It didn't stick:
- he couldn't quite figure out how to use it;
- it was inflexible in some ways (which ways: an open question);
- it had no way for Claude to help.

## Proposed, not decided

Claude's suggestions from 2026-12-01, for the interview to confirm or change:

- **One foundation, four views.** Accounts, and the transactions, balances and holdings in them, feed all four areas. Build order: the foundation and getting data in first (where Actual Budget lost him), then spending, net worth, investments, and planning last.
- **Parsers by kind.** His own banks' statements and his payslip have fixed layouts: plain code reads them reliably, free, and nothing leaves his servers. Receipts vary, and are where Claude helps, which means sending them to Claude's API: his decision.
- **Claude through an MCP server.** The platform offers a few tools (look up spending, fix categories, add an entry, run a projection). Claude Code on any of his machines on the tailnet acts through the app's own rules instead of editing the database. Changes Claude suggests wait for his OK, like the media manager's delete buttons. Claude in the browser or phone app can't reach it: as far as Claude knows, those connectors connect from Anthropic's side, and his servers aren't on the internet.
- **A thin first slice he uses within days,** then rounds, as with his designs: using it shows what matters faster than planning all four areas up front.

## Open questions (the interview's agenda)

**Today**
- How does he handle money now: which banks, cards, apps or spreadsheets? What does he check, and how often?
- Which accounts exist: banks, cards, CPF (OA, SA, MA), brokerages, crypto, insurance, loans, property? In which currencies?
- The last few times he wanted to know something about his money: what was it, and what did he do?

**Spending**
- Which questions should it answer ("can I afford this?", "where did October go?")?
- Categories: his own, or a standard set? Budgets, or just tracking?
- Shared costs, reimbursements, refunds, transfers between his own accounts: how should they count?

**Net worth**
- What counts, and how often should it be updated?
- CPF: tracked by account, and from where (statements, his own entries)?

**Investments**
- Which brokerages, and what to track: holdings, cost, returns, dividends, allocation?
- Where prices come from, and how fresh they need to be.

**Planning ahead**
- Which goals, over what horizon? Which "what if" questions?

**Getting data in**
- Which documents exactly: which banks, which payslip, which kinds of receipts? Samples go in `~/finance-samples` on the ODROID.
- Is sending a document to Claude's API acceptable, or should all parsing stay on his servers?
- Manual entry: from where (phone, desktop, a chat with Claude)? How fast must it be?

**Claude's part**
- What should "stepping in" look like: categorising, catching mistakes, answering questions, a monthly review, reminders?
- What may Claude change on its own, and what waits for his OK?

**Actual Budget**
- Which parts felt inflexible? Was anything about it good?

**The first slice**
- What's the smallest thing he'd use next week, end to end, on his real data?
