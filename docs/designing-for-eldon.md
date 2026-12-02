# Designing for Eldon

How Eldon likes his platforms designed, and how design work with him goes. Copied on 2026-12-01 from the "Designing for Eldon" section of the scheduler's `docs/design.md` (`~/Code/scheduler` on the OptiPlex, where it was written while building the scheduler), so this project has it on the ODROID. The examples are the scheduler's; the rules are general. If Eldon's preferences change, update this copy and say so in the commit.

## How the work goes

- **Breadth first.**
  - For any new surface or new look, build 3–5 real directions on the real sample data and show them side by side: a comparison page, a temporary in-app switch (`?bv=a`), or screenshots on one page.
  - Recommend one and say why in a sentence.
  - He picks quickly, often with a one-liner ("A is amazing", "kinda meh, just looks like a graph"). Often he combines ("a combination of all three") or asks for another round.
- **Expect rounds.** The stats bars took five rounds and the chips three. A verdict like "none of these quite land" means more exploration, not a compromise pick.
- **Take his ideas seriously.** Several of the best details were his: the hero meteor through the pointer, creasing the scrolls "so it looks more used", tearing recurring events at the left, the zoomable week with a minimap. Build them properly, and refine with him.
- **Build the chosen one, then delete the scaffolding:** demo pages, switches, and dependencies only they used. He prefers a lean repo to history kept "for reference". The exception is ideas he asks to save, in `docs/saved/`; never delete those.
- **Ask only real design questions.** A choice that changes the experience is his. Implementation details aren't.
- **Look before reporting.**
  - Screenshot at real sizes and states (the dev clock `?now=`/`?today=`), on desktop and a phone.
  - Check Firefox: it's his browser (on Linux), and it has differed from Chromium more than once.
  - He also looks on his phone, through the installed app.

## What lands

- **Nothing generic.** "Rectangles scream AI."
  - Uniform rounded rectangles, pill chips, plain sans text and a coloured glow with no offset all read as AI-built. So do flat gradients that do no thematic work, and the Tailwind/shadcn look.
  - Every surface gets a specific silhouette or material from the theme's world.
- **A theme carried all the way through.** The arcane night sky works because every surface speaks it:
  - a quest log and a quest turn-in;
  - spell-cast bars and an astrolabe;
  - a jeweller's tray of uncut stones, cut gems and vellum scrolls;
  - magic circles, a ledger, inscribed fields, quest-frame corners.

  A motif must belong to the theme: a hover glare made for comets wasn't reused on meteors, because it would read as bolted on. Even colour gets a reason (a comet tail's rainbow is ice diffraction).
- **Materials must convince.** He spots fakes at once:
  - "looks like just a solid outline", not glowing;
  - "still looks very artificial" (a CSS liquid);
  - "doesn't read as a dog-ear" (a single cut corner).

  If it can only convince with WebGL (lightning, smoke, liquid), build it in WebGL properly or defer it, rather than ship the fake. The stats page's paint is a real fluid simulation for this reason.
- **States as material.** A block's state is its stone:
  - upcoming is clear;
  - live has a glint and a breathing caustic;
  - done is radiant, because it must be *vivid*, a quick confirmation;
  - not settled is clouded;
  - didn't happen is drained and cracked.

  Prefer this to badges and labels.
- **Wear and history.** He liked aged, creased, used things: vellum with folds seeded per event, recurring events torn from a pad, scrolls "creased so it looks more used". Variation is seeded per item, so it's stable between visits.
- **Character with restraint.**
  - One authored moment per surface, made with GSAP.
  - Completion is the one bold, rewarding moment: the magic circle, a quest turning in, Nightfall.
  - Ambient motion is rare and unhurried (a shooting star every 5–10 s on free sky). "A lot of movement for no reason" was rejected.
  - Reduced motion is always respected.
- **For screens of figures, readability decides.** On the finance screen (2026-12-01) he picked the plainest of four directions, a newspaper's markets pages, over three he called "really fun and cool", because "the stats display best" there. He also asked for trends.
  - A figure must answer a question. A bar of spent against a limit "only provide[s] the barest of info", and a sparkline the same; he wants a click through to the detail (finances, 2026-12-03).
  - Colour for direction lands: red for up, blue for down, "a very very nice touch".
  - A chart that needs room gets a page, and the summary page keeps the figures (finances, 2026-12-03: a small chart of a month's spending "was the hardest to read").
  - Shades of one hue alone don't read for him, though he loves the look. Give them clear steps at round figures, or a size or height, and the figure on tap.
- **For lists he works through, he reviews, fixes what's wrong, then wants one button for the rest** (finances, 2026-12-03). Give it, with undo for all of it at once.
  - An action for a group sits with each group, the same for all, not in one place that changes with the selection: one bar for the selected section was "kind of asymmetric, a little out of place" (finances, 2026-12-03).
- **Don't say a thing twice.** A ticker code beside the name it stands for read as redundant (finances, 2026-12-03). Codes belong where they're the only label, as in a paper's index strip.
- **Scales want enough marks to read off.** On a running-total chart he asked for "slightly more ticks or at least subticks": a figure every round step, and a ruler's finer marks between.
- **A summary is also a way in.** He asked for the index strip to open each category: figures he sees first should lead to their detail.
- **A state shown only by its material needs a label the first time.** He loved the ledger's look, but couldn't tell pencil (Claude's guess), ink (confirmed) and a red strike-through (taken back) apart, or what "as pencilled" meant.
- **Legibility wins over effect.** He rejected:
  - a shadow that "ends up obscuring text";
  - chip text "a lil too small";
  - anything doubling an outline behind glass ("double vision").
- **Nothing jumps.**
  - Mode changes shouldn't move the layout: the placing plate floats, so the calendar doesn't shift when a task is picked.
  - On a phone the page scrolls as one.
- **No explanatory copy.** Sentences explaining how something works read to him as AI-isms.
  - Use labels, data, and short empty states ("Nothing due.").
  - An error that can't be read may suggest a form ("Try “fri” or “23 nov”").
  - Bot help text is the exception.
  - **When something does need explaining, it goes in a Guide page,** a manual reached from the nav, not inline (finances, 2026-12-02). The page itself keeps only labels and keys.
  - **The Guide also teaches step by step:** how-tos, each step with a shot of the page (finances, 2026-12-03; at first he'd said "not a tutorial"). Shots drawn from the page's own components on his data stay current.
- **Phone is first-class.** He uses the app on the move, and on his desktop at midday and in the evening.

## Colour and type rules

- **Work in OKLCH.** Equal HSL lightness doesn't look equally light; teal and green read much lighter than blue.
- **Gem pairs** derive from a type's colour (`gemVivid`/`gemMuted` in `packages/core/src/colour.ts`). Vivid sits at L≈0.61, rising toward 0.75 for golds, because gold needs light to read as gold. Chroma is about 0.10–0.145.
- **Contrast:** text tokens clear 4.5:1 against the background and cards; rules clear 3:1.
- **Times are compact 12-hour:** "2:30pm", "2pm", "1–3pm", "11am–1pm". On rulers the am/pm is set smaller.
- **Dates:** "Wed 25 Nov", typed in plain words, never a native date input. The term calendar's picker is the one exception, because it's rare setup where exactness beats speed.

