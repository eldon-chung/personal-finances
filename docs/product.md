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

## His money today (2026-12-01)

| Kind | What he has |
| --- | --- |
| Banks | UOB (his main account) and DBS |
| Credit card | One, from UOB |
| CPF | None yet |
| Brokerage | moomoo |
| Insurance | Great Eastern |
| Crypto, loans | None |

**What he checks:** his balance, and whether the card bill is due. Nothing for budgeting, and nothing regular since Actual Budget.

**What set this off:** he worries that his money isn't going up, and he hasn't paid enough attention to know why. In his words, he doesn't know:
- "where the money is going";
- "how to budget properly and stick to it".

**What he wants first:** to "track expenses, discourage my own spending, stick to a budget". He expects to find more he should be doing as he gets organised.

**Money in:** almost all of it is his monthly salary, paid by GIRO, with a PDF payslip.

**Money out:**
- Mostly on the UOB card, sometimes PayLah.
- moomoo takes a recurring investment every other Monday. He thinks it's charged to the card: to confirm on a statement. Either way it's investing, not spending, and must count that way.

## Spending

**The purchases he regrets** (2026-12-01), the big ones over the last year:
- an espresso machine and the equipment around it;
- books on learning to trade, because he wants to learn it.

Compression shorts for training were big too, but needed: without them his would tear and he'd have none to wear. So not every big purchase is a mistake, and the platform shouldn't treat them all alike.

The regrets are considered purchases for hobbies, not a daily drip. "Too many things I've been buying." He wants "to go back to being frugal".

**Before and after.** It "should stop me before I spend but also show my expenditures".

**Logging:** he suggested his Telegram bot, `BipBeepBot` (the scheduler's), to help log expenses.

**Decided (2026-12-01):**
- **The "before" is a cooling-off wishlist.** Anything over an amount he sets goes on a wishlist instead of being bought. After a wait, the bot asks whether he still wants it. The amount and the wait aren't set yet. Offered and not picked: budget left pushed to him, a "can I afford this?" check, a warning near a limit.
- **Charges show up the same day,** not at the monthly statement. UOB texts him for each card charge (SMS), so those texts are the likely source. His phone is Android, so they can be forwarded to the platform automatically.
- **Budget by a few caps, not envelopes.** In his words: "a reasonable amount spent on food, and reasonable amount on groceries, the rest are more or less fixed and the remainder should go into savings."
- **Three caps: food, groceries, and discretionary** (his name) for everything else that isn't fixed: gear, books, clothes, going out. The wishlist catches the big discretionary buys. The cap catches the many small ones.
- **Caps start from what he actually spent** over the last few months, shown to him first. He sets them from there ("likely i'll be sad seeing the numbers").

- **Transport is tracked, with no cap.**
- **Food counts only his share.** He sometimes pays for a group meal on the card and friends PayLah him back. When a friend's PayLah arrives, the bot asks which charge it pays back ("paying back the $86 dinner on Sat?").
- **The bot speaks only when it needs him:** when it can't tell a charge's category, and when a payback arrives. Not for every charge.
- **He logs on the bot what the SMS don't cover,** such as PayLah. After he logs a payment, it tells him what's left in that category. He can also ask it at any time how much is left. He pulls these numbers when he wants them. The bot doesn't push them.

**Fixed costs:** rent by GIRO. The phone plan, subscriptions and the Great Eastern premium are on the card. Transport varies, so it isn't fixed.

**Savings** is what's left in UOB plus what goes to moomoo. In his head moomoo counts as savings. There's no separate savings account, so the platform has to work savings out: what came in, minus what was spent.

## Net worth

His worry is that his money isn't going up.

**Decided (2026-12-01):**
- **Lead with what he saved each month:** what came in, minus what went out, with the moomoo money counted as saved. His spending choices move this number. The market doesn't.
- **Net worth comes second:** UOB, DBS and moomoo added up, month by month. It also moves with the market, so a bad month for stocks can hide a good month of saving.
- **The Great Eastern policy is pure cover,** with no cash value. It isn't part of net worth, and its premium is a fixed cost.

## Investments

- **moomoo:** mostly recurring buys into ETFs, held in USD.
- **Just the total,** in SGD, for now (2026-12-01).
- **Monthly is fresh enough:** the total comes from moomoo's monthly statement (2026-12-01).
- **Trading:** he wants to learn it, but it's "very far on the horizon, still educating myself". Nothing is built for it now.

## Planning ahead

**What he's saving toward** (2026-12-01):
- a home: a resale flat or a condo;
- retirement;
- nearer: a washing machine and a wet vacuum.

**Needed purchases are planned, not wishlisted** (2026-12-01). The washing machine and wet vacuum each get a rough price. Part of each month's savings is set aside toward them, and buying them doesn't count against discretionary. The cooling-off wait is for wants.

**"What if" questions** he wants answered:
- what the moomoo money grows to;
- and, he agreed, how soon a goal is reached if he spends less (say, food cut by $100 a month), and how many months he could live without a salary.

## Claude's part

**Decided (2026-12-01):**
- **Claude's jobs, all four offered:**
  - answer his questions from his real data;
  - categorise the charges the bot can't tell, so he's asked only when Claude is unsure too;
  - write a short monthly review;
  - catch odd things: duplicates, a subscription that went up, a forgotten one, a payback that never came.
- **And, in his words:** "clean up potential bookkeeping issues", and "help me spot expenditures i can cut".
- **Claude sees transactions, not documents.** Charges, merchants, amounts and totals may go to Anthropic's API. Statements and payslips are parsed on his servers and never sent whole.
- **Claude may set categories on its own,** and he can fix them. Everything else (adding or deleting entries, splits, caps) waits for his OK on the bot.

**Claude patches the platform too.** "On a meta level i find that having you able to patch the platform according to my needs is helpful too. 'this feature is giving friction' etc." The platform is meant to keep changing as he uses it.

**A backlog on the bot** (2026-12-01). He logs feature ideas and friction on the bot when they come up. Next time he opens Claude in a terminal, Claude works through the backlog. Or he opens Claude and says it straight away.

## Why not Actual Budget

He ran Actual Budget on the OptiPlex until 2026-11-28. It didn't stick:
- he couldn't quite figure out how to use it;
- it was inflexible in some ways;
- it had no way for Claude to help.

What went wrong, in his words (2026-12-01): "having to assign was kinda annoying. honestly the whole shebang". The envelopes were "too rigid for me for some odd reason to the point i couldnt wrap my head around it". He named nothing he liked.

So: no assigning every dollar, and no envelopes.

## Proposed, not decided

Claude's suggestions from 2026-12-01, for the interview to confirm or change:

- **One foundation, four views.** Accounts, and the transactions, balances and holdings in them, feed all four areas. Build order: the foundation and getting data in first (where Actual Budget lost him), then spending, net worth, investments, and planning last.
- **Parsers by kind.** His own banks' statements and his payslip have fixed layouts: plain code reads them reliably, free, and nothing leaves his servers. Receipts vary, and are where Claude helps, which means sending them to Claude's API: his decision.
- **Claude through an MCP server.** The platform offers a few tools (look up spending, fix categories, add an entry, run a projection). Claude Code on any of his machines on the tailnet acts through the app's own rules instead of editing the database. Changes Claude suggests wait for his OK, like the media manager's delete buttons. Claude in the browser or phone app can't reach it: as far as Claude knows, those connectors connect from Anthropic's side, and his servers aren't on the internet.
- **A thin first slice he uses within days,** then rounds, as with his designs: using it shows what matters faster than planning all four areas up front.

## Open questions (the interview's agenda)

**Spending**
- The wishlist's amount and wait.
- Refunds, and transfers between his own accounts (UOB, DBS, moomoo): they shouldn't count as spending or income.

**Net worth**
- CPF, once he has it.

**Planning ahead**
- Rough timing for the home, and the retirement age he has in mind. Built last, so this can wait.

**Getting data in**
- Documents so far: the UOB card statement, UOB and DBS bank statements, PayLah, and his payslip (PDF). Which kinds of receipts, if any? Samples go in `~/finance-samples` on the ODROID.
- Does the moomoo investment come off the card or a bank account?
- Manual entry is on the bot. The scheduler already runs `BipBeepBot`: share it, or give finances a bot of its own?

**The first slice**
- What's the smallest thing he'd use next week, end to end, on his real data?
