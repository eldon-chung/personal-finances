# Product

What the personal finances platform does for Eldon, and the decisions behind it. Started on 2026-12-01 from his first answers, and filled in by the interview the same day.

## In one line

Every charge is sorted the day it happens, the bot tells him what's left under each cap, and each month shows what he kept. (A draft from the interview, 2026-12-01: his to change.)

## Who, where

| | |
| --- | --- |
| Users | Eldon only (2026-12-01) |
| Runs on | The OptiPlex since 2026-12-03, after it was reinstalled; the ODROID before, beside its development (2026-12-01). On the OptiPlex the ODROID pulls its snapshots nightly, once the OptiPlex's ZFS pool is set up |
| Developed on | The OptiPlex since 2026-12-03 (the ODROID before) |
| Reached at | `https://ledger.lyena.top`, over the tailnet like his other apps (named 2026-12-01). Covered by the `*.lyena.top` wildcard, which points at the OptiPlex; its own A record, for the ODROID, is gone (2026-12-03) |
| Devices | Day to day, the bot on his Android phone. The screens aren't settled: his other apps are used on desktop in Firefox, and the scheduler on his phone too |

## What he wants (2026-12-01)

All four, knowing it's a lot. His ideas are scattered, so this list is a starting point, not a spec. The sections below, from the interview, refine it.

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
| Banks | UOB (his main account) and DBS. DBS sees little: PayLah runs off it, and he transfers into it now and then (2026-12-03) |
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

**Money in:** almost all of it is his monthly salary, paid by GIRO, with a PDF payslip. A bonus comes in January (2026-12-03).

**Money out:**
- Mostly on the UOB card, sometimes PayLah.
- moomoo takes a recurring investment every other Monday. It comes off the UOB account by direct debit (FAST), not the card: checked on his samples (2026-12-01). It's investing, not spending, and must count that way.
- Some PayNow payments go out of the UOB account directly, not through the card.

## Spending

**The purchases he regrets** (2026-12-01), the big ones over the last year:
- an espresso machine and the equipment around it;
- books on learning to trade, because he wants to learn it.

Compression shorts for training were big too, but needed: without them his would tear and he'd have none to wear. So not every big purchase is a mistake, and the platform shouldn't treat them all alike.

The regrets are considered purchases for hobbies, not a daily drip. "Too many things I've been buying." He wants "to go back to being frugal".

**Before and after.** It "should stop me before I spend but also show my expenditures".

**Logging:** he suggested his Telegram bot, `BipBeepBot` (the scheduler's), to help log expenses. The interview first decided to share it ("lazy to manage 2 separate API keys"). **Decided in the stack session (2026-12-01): finances has a bot of its own** after all. Telegram lets only one program read a bot's messages, and sharing would have meant rewiring the scheduler's bot.

**Decided (2026-12-01):**
- **The "before" is a cooling-off wishlist.** Anything over an amount he sets goes on a wishlist instead of being bought. After a wait, the bot asks whether he still wants it. The amount and the wait aren't set yet. Offered and not picked: budget left pushed to him, a "can I afford this?" check, a warning near a limit.
- **Charges show up the same day,** not at the monthly statement. UOB texts him for each card charge (SMS), so those texts are the source.
- **He shares UOB's texts to the bot by hand** (decided 2026-12-01, in the stack session). Offered and not picked: an SMS-to-URL app from F-Droid that forwards them automatically, and Tasker or MacroDroid. So a charge is same-day only when he shares its text; the statement import catches the rest.
- **Budget by a few caps, not envelopes.** In his words: "a reasonable amount spent on food, and reasonable amount on groceries, the rest are more or less fixed and the remainder should go into savings."
- **Three caps: food, groceries, and discretionary** (his name) for everything else that isn't fixed: gear, books, clothes, going out. The wishlist catches the big discretionary buys. The cap catches the many small ones.
- **Caps start from what he actually spent** over the last few months, shown to him first. He sets them from there ("likely i'll be sad seeing the numbers").
- **Transport is tracked, with no cap.**
- **Food counts only his share.** He sometimes pays for a group meal on the card and friends pay him back, by PayLah or by PayNow into UOB. When a friend's payment arrives, the bot asks which charge it pays back ("paying back the $86 dinner on Sat?").
- **The bot speaks only when it needs him:** when it can't tell a charge's category, and when a payback arrives. Not for every charge.
- **He logs on the bot what the SMS don't cover,** such as PayLah. After he logs a payment, it tells him what's left in that category. He can also ask it at any time how much is left. He pulls these numbers when he wants them. The bot doesn't push them.

**Income tax sits outside the caps** (2026-12-01). He pays it by monthly GIRO (2026-12-03), so it's a regular bill and needs nothing set aside. (On 2026-12-01 the plan was to set money aside toward it each month.)

**Fixed costs:** rent by GIRO. The phone plan, subscriptions and the Great Eastern premium are on the card. Transport varies, so it isn't fixed.

**Savings** is what's left in UOB plus what goes to moomoo. In his head moomoo counts as savings. There's no separate savings account, so the platform has to work savings out: what came in, minus what was spent.

**Each charge counts once** (2026-12-01):
- A card charge arrives twice: by SMS on the day, and on the card statement later. The two are matched by date and amount and kept as one.
- The UOB bank statement shows the card bill as one lump "CC payment". That's paying the card, not spending, because the charges in it are already counted.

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
- **Its statements are uploaded,** like UOB's (2026-12-03), for net worth. What he saves doesn't need them: the moomoo debit is already in the UOB bank download. A sample is in `~/finance-samples/moomoo.pdf` (layout below); its parser is built with net worth.
- **Trading:** he wants to learn it, but it's "very far on the horizon, still educating myself". Nothing is built for it now.

## Planning ahead

**What he's saving toward** (2026-12-01):
- a home: a resale flat or a condo;
- retirement;
- nearer: a washing machine and a wet vacuum.

**Needed purchases are planned, not wishlisted** (2026-12-01). The washing machine and wet vacuum each get a rough price. Part of each month's savings is set aside toward them, and buying them doesn't count against discretionary. The cooling-off wait is for wants.

**A page for the big purchases** (his idea, 2026-12-03): what he's saving toward and how far along he is, perhaps in the tabled ledger-book design (`docs/saved/ledger-book/`), as he suggested when he tabled it. It needs what he saves each month, so it's built with that, after the first slice is deployed.

**The interview for the page** (2026-12-03, after The Ledger was deployed):
- **Still the same list:** the washing machine and wet vacuum nearer, then a home and retirement.
- **Today, "can I afford it?" means checking his UOB balance.** That one figure mixes what's set aside with what's free, so it can't say how far along a goal is.
- **On track means watching the "piggy bank" fill** (his words). A figure of speech: the page needn't draw one.

**Decided (2026-12-03):**
- **The piggy banks fill from what he actually saves.** Each month, what he kept fills the goals, nearest first. Spending less fills them faster, and a month with nothing kept fills nothing. Offered and not picked: a set amount each month, whatever happens, and putting money in by hand.
- **moomoo is the long-term pile.** It's in ETFs and would have to be sold to spend, so only what stays in UOB fills the near purchases. moomoo still counts in what he saves each month.
- **The near goals, in order** (2026-12-03):
  1. **The wet vacuum, about $2k,** first: it "would save me time cleaning the house".
  2. **The washing machine, about $2k** (a Miele he's eyeing), "not soon". Now a nice-to-have: "i dont really need/want it right now".
- **Holidays and obligatory family visits need money set aside too** (he remembered, 2026-12-03), like income tax. One holiday and one family visit a year, each at mid-year or year-end.
- **The trips: $3k each** ("maybe 3k for the trip?", then "it's 3k separately", 2026-12-03).
- **The set-asides fill first** (2026-12-03): the holiday and the family visit each take a slice of what he saves every month, sized to be ready when due. What's left fills the vacuum, then the washing machine, so a want never eats into an obligation. Offered and not picked: one queue in an order he sets.
- **The piggy banks start from zero in December** (2026-12-03): only what he saves from now on fills them. Offered and not picked: from today's UOB balance (Claude's recommendation), or an amount he picks.
- **A trip is marked by its dates on the bot** ("trip 12–19 Mar"; "sounds good to me", 2026-12-03). Charges in those days, except fixed costs, come out of the holiday money instead of food or discretionary. Offered and not picked: a Holidays category he files into one by one.
- **The look:** he thought the tabled ledger book "thematically" fits this page (2026-12-03), as he'd suggested when he tabled it. Shown three looks on his figures, he picked the forward calendar instead: "i think shcedule looks the best actually" (2026-12-03; `docs/design.md`, "Savings, round 1").
- **He sets the pots on the page** (built 2026-12-03, with the look): their names and amounts, a set-aside's month, adding and removing (the goals' order went with the pool, below). Setting them on the bot can follow if he wants it.
- **Can a discretionary buy come out of a piggy bank?** He asked (2026-12-03): "if i make discretionary spends should/could we alos draw from the piggy bank?" Settled that evening: yes, any charge (below).
- **Long-term planning is new to him:** "i dont know how to do proper long term financial palnning, so i dont know how to answer this" (asked whether the home and retirement get piggy banks now). So the page starts with the near purchases and income tax, and the long term gets its own session later, where Claude helps him work it out.

**The page's first slice** (agreed 2026-12-03), on a new tab:
- what he saved each month: money in minus money out on UOB, with moomoo counted as saved;
- the set-asides, the holiday and the family visit, each with its yearly amount, its slice each month and how full it is;
- the piggy banks, the vacuum then the washing machine, filling from what's left, with when each fills at his current pace;
- his UOB balance split into set aside, in the piggy banks and free.

Not in it: marking trips on the bot (well before mid-year), DBS (once its statement is in), the what-ifs, and the long term. Since added (2026-12-03, deployed 2026-12-04): DBS, the goals' pool, and paying from savings.

**How the page works it out** (Claude's rules, 2026-12-03; for him to check, in `server/plan.ts`):
- **Came in:** income (salary, interest, card rebates) and money received, such as friends paying him back. Paybacks aren't matched to their charges yet, so they count here.
- **Kept:** came in less spending. The moomoo buys count as kept; what's left in UOB, after them, fills the pots.
- **Left in the banks:** both banks together. PayLah top-ups from DBS count as spending (each is a PayLah payment, sorted like any other).
- **A month counts once every bank's download covers it.** The months after are at his pace: the average left in the banks over the last three that count.
- **A set-aside's slice:** what it still needs, over the months left until it's needed (June). If a month leaves less than the slices, they share it.
- **The pool** takes what's left after the slices, up to what the goals not yet bought cost together. Past that, the month's money isn't set aside.
- **Paid from savings** (filed From savings on the Register): not the month's spending, and under no limit. It comes out of the pot he says paid, in its month: the pool, a set-aside, or the pool for a goal it bought, which then leaves the pool's list. If the pool then holds more than the goals left cost, the extra goes back to not set aside. A charge from before December only leaves its month's spending: the pots started then.
- **The balances** are each account's after its last download (UOB's from its running balance, DBS's as its export states it). "Not set aside" still has to cover the card bill that hasn't been paid.
- **Not yet counted:** transfers between UOB and DBS (none in the downloads so far) would count as spending on one side and money in on the other.

**Claude as his finance planner** (his idea, 2026-12-03): "run the strategies by me so i can be more informed on what options there are available, and we can try to bake that into the platform as well". Not advice: Claude lays out the options, he decides, and what he picks gets built in. It needs a deep dive, in a session of its own when he's free. It covers the long term above.

**Decided (2026-12-03, evening):**
- **His goals share one pool, and an item is "redeemable" once the pool covers its price** (his idea: "the piggy bank just fills and it'll show which items are then 'redeemable' so im not forced to spend in any particular order"). The set-asides still fill first. Pacing still works: the pool grows at his pace, and the calendar shows the month it first covers each item on its own, then all of them together. Buying one takes its price out of the pool, and the dates move. Offered and not picked: the goals filling one at a time, in his order (built first, the same day).
- **Any charge can be charged to savings** ("yes we should charge it to the piggy bank"): a discretionary buy included. It comes out of the pool and doesn't count against its category's limit. A trip's set-aside pays for that trip's charges. Offered and not picked: only the thing a pot is for.

**Buying from a pot** (built 2026-12-03, from the decisions above). A charge filed **From savings**, a category with no limit, says which pot paid: the pool (the default), a set-aside (a trip's charges), or "Bought:" a goal. It's chosen on the Register, one charge at a time: never a payee's rule, never Claude's guess, and not among Unconfirmed's answers. On the bot it's one more category, paid from the pool. The front page's Markets list it apart, under All spending, which leaves it out. On Savings the pot's cell says "−… paid", and a goal bought says "Bought" and leaves the list.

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
- **The app calls Claude with his own API key** (decided 2026-12-01, in the stack session), billed apart from his Claude subscription. His first key, made 2026-12-01, lasts 30 days: renew it by 2026-12-31. If it's refused, the bot says so once and asks him about each new charge meanwhile. A charge the rules can't place goes to Claude as it arrives, and the bot asks him only when Claude is unsure too. Offered and not picked: no API, with Claude helping only in Claude Code sessions.
- **Claude may set categories on its own,** and he can fix them. Everything else (adding or deleting entries, splits, caps) waits for his OK on the bot.
- **Claude files every charge** (decided 2026-12-03). One it's unsure of still goes under its best guess, so every figure and the bot's "what's left" count it, and it's listed for him to confirm or move. The bot still asks him about it. Before, unsure charges stayed out of the totals until he answered, with Claude's guesses shown beside the figures as "+ unsorted"; he asked what the guessing was for, and picked this of three options. The screen never says "Claude's guess"; the Guide explains it.

**Claude patches the platform too.** "On a meta level i find that having you able to patch the platform according to my needs is helpful too. 'this feature is giving friction' etc." The platform is meant to keep changing as he uses it.

**A backlog on the bot** (2026-12-01). He logs feature ideas and friction on the bot when they come up. Next time he opens Claude in a terminal, Claude works through the backlog. Or he opens Claude and says it straight away.

## Insurance claims

**Nearer now** (2026-12-03): "speaking of pay me back we need a way to track things i might claim insurance for". Then: "this ties in to helping me automate claims at some point but taht's for later i guess". So tracking comes first, automating claims later. So, before the receipts and forms: knowing which charges he could claim, which he has claimed, and what's been paid out. Not started; it needs its own interview (the questions are under "Open questions").

Far out, but he really wants it (2026-12-01). He files insurance claims regularly, and it's "a huge pain point". He wants to upload receipts, such as those for his regular medical visits, and have the platform make claiming easier. He expects it to be a pain to build too.

A payout pays back a medical charge the way a friend's PayLah pays back a meal, so it fits the same payback model. Receipts are documents, so they're read on his servers (see Claude's part).

## What the samples show (2026-12-01)

Read from scrambled copies only (see "How the parsers get built").
- **Both PDFs are UOB's "Account Statement Details" downloads,** not the monthly e-statements: any date range, and the same layout for the card and the bank account. The card download covers many months (hundreds of charges), all in SGD.
- **The card download includes pending charges** (no posting date yet) at the top. Posted charges carry a reference number, so overlapping downloads can be matched without double counting.
- **Card payments show on both sides,** as several "Bill Payment" lines on the bank account and as negative lines on the card. Both are transfers. Refunds are negative lines too.
- **UOB texts him for PayNow payments too,** above some threshold he doesn't know. The SMS therefore miss small payments. He'll review what they miss himself (2026-12-01). When he imports a UOB download, anything that matches no SMS and no bot entry is listed for him to review.
- **PayNow SMS differ from card SMS:** "You made a PayNow transfer of SGD … to …". The date is written like "13 Nov 26", with a time. The recipient is cut to about 20 characters, followed by a tail such as "(UEN ending …)".
- **The SMS gives the merchant as the card statement does,** less its location suffix. An SMS and its statement line match on amount, date and merchant.
- **The card download holds more than its stated period:** entries go back about two months before the "Statement Period" in its header (checked 2026-12-01). An import goes by the entries' own dates.
- **The card's "Statement Balance" isn't a sum of the download's lines.** It's likely the last bill, which includes charges from before the download starts. So the card is checked line by line (every dated line read, no line left over), and its payments against the bank's card bill payments: all 5 in the bank download's dates match, same amount, same day or a day apart (2026-12-01).
- **The bank download checks itself:** each entry's balance is the one before it plus its amount, and that holds on all 33 entries (2026-12-01).
- **A card reference can repeat:** the same charge twice (same date, amount and reference) appears as two lines. They're kept as two, told apart by their order in the download.
- **Card credits without a reference are card payments, or cash rebates** (income). Credits with one are refunds.
- **The year wraps:** a long month name pushes the year onto the next line, under its date, for either date or both.
- **moomoo's monthly statement** (sample 2026-12-03, read scrambled): one account, several pages. It opens with the net asset value at the start and end of the month by currency (SGD, USD and others), each with its exchange rate and a total in SGD; that SGD total is the figure net worth needs. Then the changes in cash (the transfers in from UOB, currency exchange, fees) and in holdings, each holding with its quantity, closing price, market value and its value in SGD, the trades with their fees, and cash by currency.
- **His payslip sometimes has a health-benefit reimbursement line** for claims he files. It's dropped from the scrambled copies before anything else, at his request. It pays back medical spending, so it belongs with insurance claims (below).

## The first slice

**Decided (2026-12-01): live caps.**
1. His last 3 months of UOB statements (card and bank) are read on his servers. Charges are categorised, with Claude helping on the unclear ones.
2. He sees them by month and category, and sets the food, groceries and discretionary caps.
3. He shares UOB's texts to the bot, so card charges land the same day.
4. On the bot he logs PayLah payments and asks "how much is left in food?". After he logs, it says what's left.

**Not in it:** the wishlist, paybacks, the backlog on the bot, savings per month, net worth, moomoo, Claude's monthly review, planning, insurance claims. They come in later rounds, in the order using it suggests.

**From him:** samples in `~/finance-samples` on the ODROID, copied to the OptiPlex on 2026-12-03: 3 months of UOB card statements, a UOB bank statement, a payslip, and a few of UOB's SMS copied out, with the amounts and merchants changed by hand (card and PayNow. The PayNow one is a made-up copy of his real one, in `example_sms_paynow.txt`). A moomoo monthly statement came on 2026-12-03, on the OptiPlex.

**How the parsers get built: from scrambled copies** (decided 2026-12-01). Claude has to see a statement's layout to write its parser, but his statements stay off Anthropic's API.
- A script on the ODROID turns each sample into text. Every digit becomes 9 and every letter a or A, except a short list of label words (Date, Description, Amount, Balance, CR).
- Claude reads only the scrambled copy, never the original. That shows the layout, the columns, the date format, and how credits and wrapped lines look, without any merchants, amounts or names.
- The parser then runs on the real statements on his server and checks itself against each statement's own totals. Only pass or fail, and counts, come back to Claude.

**Built in the stack session (2026-12-01):** the parsers, the import with its matching, Claude's categorising, the bot and the API. **Running at `ledger.lyena.top` since 2026-12-01,** on the ODROID, with a bare upload page until the design session. His card and bank downloads are in: Claude sorted 438 charges it was sure of; 214 wait for him, from 64 payees (the top 10 cover 140), and answering a payee once sorts all its charges. The screen and the bot's replies came next, in the design session (below).

## The screen and the bot's replies (design session, 2026-12-01)

**The look: C, "The Ledger"** (picked 2026-12-01), the markets pages of a salmon financial paper. It was chosen from four directions on his real transactions (A Ledger book, B Spike, C Broadsheet, D Banknote), then a mix of A and C (E).
- **Why C:** "C's broadsheet actually looks the most readable … the stats display best on C". He likes that it shows trends.
- **A is tabled** for a later page: "if there's a need for a new kind of page for something maybe a tab on the navbar will pull up a page with A's design". It's kept in `docs/saved/ledger-book/`.
- **B, D and E are out.**
- How it looks, and why, is in `docs/design.md`.

**What the screen does** (2026-12-01):
- **Three tabs:**
  - the front page: what's left under each cap, the charges waiting to be sorted, the caps, and spending by month and category with its trends;
  - the Register: every charge in a month, and where it came from;
  - Statements: uploading UOB's downloads, and every statement imported.
- **Confirming:** one answer per payee confirms or moves all its charges, where it's filed first. Claude's guess is kept on each charge it was unsure of (since 2026-12-03 it's also where the charge is filed).
- **Confirm all** (his ask, 2026-12-03): he looks down the list, moves what's wrong, then confirms the rest as filed in one go.
- **Mixed payees:** a payee that's more than one thing is marked mixed, and its charges are sorted one by one. Grab is the case in point: 73 charges, rides and food.
- **Payments can be added on the page,** as well as on the bot (he asked, 2026-12-01).
- **Statements' PDFs are kept on his server,** so each charge links to the page of the statement it's on (his idea, 2026-12-01). They still never leave his servers.
- **A category has a page of its own** (his idea, 2026-12-03): opened from its name or its trend, with much more detail than the front page. It leads with its months against the limit, then the month day by day (the chart he wants to see how spending "evolves over the entire month"), every day, and where the money went by payee.
- **The Guide has how-tos,** step by step with shots of the page (he asked, 2026-12-03).

**The bot's replies are printed slips** (picked 2026-12-01, from B):
- a few lines with the figures aligned;
- a bar filling toward each cap (his idea);
- "over by" in bold (from A).

## Why not Actual Budget

He ran Actual Budget on the OptiPlex until 2026-11-28. It didn't stick:
- he couldn't quite figure out how to use it;
- it was inflexible in some ways;
- it had no way for Claude to help.

What went wrong, in his words (2026-12-01): "having to assign was kinda annoying. honestly the whole shebang". The envelopes were "too rigid for me for some odd reason to the point i couldnt wrap my head around it". He named nothing he liked.

So: no assigning every dollar, and no envelopes.

## The stack (2026-12-01)

Settled in the stack session. Eldon decided where it runs, the bot, the texts and the API key (above). The rest follows his other apps.

- **The media manager's shape:** TypeScript on Node 26, which runs it directly with no build step on the server. Fastify serves the API and the built web app (React with Vite, and hand-rolled CSS). One container, and tests with `node --test`.
- **SQLite** through Node's built-in `node:sqlite`. It's one user and little data, so there's no database container, and backing it up means copying one file.
- **One foundation, four views.** Accounts, and the transactions, balances and holdings in them, feed all four areas. Build order: getting data in first (where Actual Budget lost him), then spending, net worth, investments, and planning last.
- **Parsers by kind, all on his servers.** Statements are read through `pdftotext -layout`, the tool the scrambler uses, so a parser sees what its scrambled copy shows, unmasked. UOB's texts arrive as text on the bot.
- **The bot** is the app's own (above). It long-polls Telegram, which needs no way in from the internet, and answers only him: his private chat, and messages sent by him (he asked, 2026-12-01). Anyone else gets no reply at all.
- **Claude through an MCP server** in the same app, after the import works. A few tools (look up spending, fix categories, add an entry, run a projection) let Claude Code on any of his machines on the tailnet act through the app's own rules instead of editing the database. Changes Claude suggests wait for his OK on the bot. Claude in the browser or the phone app can't reach it: as far as Claude knows, those connectors connect from Anthropic's side, and his servers aren't on the internet.
- **A thin first slice he uses within days,** then rounds, as with his designs.
- **Statements come in through the app's page,** over the tailnet. Sending them to the bot would put whole statements on Telegram's servers, so that waits for his say.

## Open questions

**Categories**
- Claude added two uncapped categories to his five (2026-12-01, for him to confirm): **Health** (clinics, pharmacy), so a doctor's visit doesn't eat into discretionary, and **Tax** (IRAS), since income tax sits outside the caps. All seven can be renamed or changed later.

**Spending**
- The wishlist's amount and wait.
- Transfers between UOB and DBS shouldn't count as spending or income. His DBS download (September to early December) has none, so how one looks on each side is still to see. Settled (2026-12-01): refunds come off their category's spending, paying the card is a transfer on both sides, and the moomoo debit is investing.

**Net worth**
- CPF, once he has it.

**Planning ahead**
- Rough timing for the home, and the retirement age he has in mind. He doesn't know yet how to plan for the long term (2026-12-03), so it waits for the planner session (above).
- Paying from savings (built 2026-12-03): whether picking the pot on the Register is enough, or the bot should ask which pot too.
- Marking a trip by its dates on the bot (decided 2026-12-03, above) isn't built. Meanwhile a trip's charges can be filed From savings, paid from its set-aside, one by one. Whether he still wants the dates.
- A bought goal stays on the list as "Bought". Removing it puts what it paid back on the pool. Whether bought goals should drop off on their own after a while.

**The bot**
- Its bars are block characters (█░). Whether his phone's Telegram font draws them the same width as the slip's letters isn't checked yet.

**Getting data in**
- **Statements by the bot** (his ask, 2026-12-03): "easier, since it's easier to get on my phone". The downloads are on his phone. Sending them to the bot would put whole statements on Telegram's servers. Decided (2026-12-03): he tries the Statements tab in his phone's browser first, and the bot takes them only if that's fiddly.
- Documents so far: the UOB card and bank downloads, DBS's transaction history (read since 2026-12-03), his payslip (PDF), UOB's SMS, moomoo's monthly statement, and receipts for insurance claims later. Not yet read: the payslip and moomoo's statement.
- UOB's alert thresholds, for card and PayNow. He couldn't change them on the website or the app (2026-12-01).
- A pending card charge that never posts (a hold that's released) stays pending for now. A later download covering its date could drop it, once one shows how UOB lists such holds.
- **DBS, answered (2026-12-03; built, deployed 2026-12-04).** PayLah runs off DBS. DBS statements are needed for what he saves each month to be right (he agreed, 2026-12-03). He put one in `~/finance-samples` (`dbs-statement.pdf`, 2026-12-03), but it holds only pictures of its pages: a web PDF tool (jsPDF) made it, and there's no text in it, so neither the scrambler nor a parser can read it. Claude hasn't opened it. Then he sent DBS's own export (2026-12-03): digibank's transaction history as tab-separated text (`transaction_history_….tsv`; the `.xlsx` he sent first is the same rows, opened in a spreadsheet app). He sent it from his phone through the Claude app, which beats moving files phone → desktop → OptiPlex. It might come as CSV in future. What it shows:
- **PayLah payments show on DBS only as top-ups into his own wallet**, each with the amount and the day: not who he paid. 56 from September to early December; none were logged on the bot, so none were in the Ledger.
- **DBS's interest** comes in monthly.
- **No transfers from UOB** into DBS in that time.
- Decided (2026-12-03): **each top-up comes in as a PayLah payment**, which Claude files by its best guess and lists under Unconfirmed for him to confirm or move. From then on he logs PayLah on the bot ("12.50 chicken rice"), and the download matches it, name and all. Offered and not picked: one PayLah category with no sorting, and leaving PayLah out.

**Insurance claims**
- His answers (2026-12-03): **physio, psych and therapy**, claimed through his **employer's benefit**, which pays back **by bank transfer, a GIRO credit**.
- Still open, for the interview:
  - How he claims today: a portal, an app, a form? What a claim needs.
  - Which part hurts most: collecting receipts, filling the claim, or knowing what's been paid.
  - Whether he marks the charges he could claim, or Claude suggests them (from Health, say).
  - Which bank the GIRO credit lands in, and how it reads, so a payout can meet its charges.
  - Any other insurers or claims beyond the employer's benefit.
