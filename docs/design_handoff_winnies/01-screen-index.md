# 01 · Screen index

The frames that exist today, by ID. Every frame is a static page in `frames/` (the same files as the Claude artifact "Winnies Design System"); open one from a local static server (`npx serve docs/design_handoff_winnies/frames`). Light and dark unless noted. Phone means below 640 px, drawn at 390 × 844; desktop is 1440.

**Built surfaces have no frames.** The Workspace, Shared View, Overlay, Landing, Changelog, Profile, error page and admin pages as they are on staging are the reference; their first designs (frames 01–19, 6a, 6b and the prototypes) were removed on 2026-12-09 and live in git history. When a frame below and the app disagree about something already built, the app wins.

| Surface | Code |
|---|---|
| Workspace (`/`, signed in) | `app/pages/home.vue`, `app/components/workspace-*.vue`, `app/components/challenge/` |
| Shared View (`/s/:segment`) | `app/pages/s/[segment]/index.vue`, `app/components/shared/` |
| Overlay (`/s/:segment/overlay`) | `app/pages/s/[segment]/overlay.vue`, `app/components/overlay/` |
| Landing (`/`, signed out) | `app/components/landing/` |
| Changelog | `app/components/changelog/` |
| Profile | `app/pages/profile.vue`, `app/components/profile/` |
| The pieces | `app/components/ui/`, shown on `frames/00 Design System.dc.html` |

26 is the Minimal Look (#716, Part 15 below); 25 is the Gauntlet (#733, Part 10 below); 27 is Surprise me (#710, Part 11 below); 28 is the focus ring (#696, Part 12 below); 29 is Overlay settings (#687, Part 9 below); 30 is Players (#681, Part 8 below); 31 is the Briefing (#765, Part 13 below); 32 is the give-up moment and Glum (#767, Part 14 below); 33 is the compact Gauntlet card (#791, #801, Part 16 below). Next free series: **34**.

## 00 · Design System
`00 Design System.dc.html`: tokens, type, material, state pills, faces and Winniebert, buttons, fields, rows, sheet, menu, dialog, banner, toast, and the skeleton of a new page. Built from `frames/kit/winnies-kit.css`.

## Catalog suggestions · Workspace (1440 and 390) · dialect Workspace · Core
The Catalog is every game ever played in Winnies. While the Owner types a Challenge's game, the matching games open under the field; once the game is a known one, the Win Condition field offers that game's most played Win Conditions. Component: `combobox` (03). Boards: `24a.dc.html` … `24d.dc.html`, `24a-phone.dc.html` … `24c-phone.dc.html`. Light and dark. Phone frames have the on-screen keyboard open.

| ID | Name | What it shows |
|---|---|---|
| 24a | Catalog · The add row's game suggestions · 1440 | One match (“celes”); eight matches (“dark”), the second highlighted by the keyboard; a long game name (80 characters, “trails”), wrapping to two lines then cut, with the pointer over an option. |
| 24b | Catalog · The add row's Win Condition suggestions · 1440 | Game “Celeste”: the list open on focus, nothing typed; filtered while typing (“gol”). |
| 24c | Catalog · The edit card's suggestions · 1440 | The game list while typing (“Dark S”); the Win Condition list open on focus over the card's Note and the rows below. |
| 24a-phone | Catalog · The add row's game suggestions · 390 | The same three cases with the keyboard open; the second option pressed by a finger; long names scrolling inside the list, which ends 12 px above the keyboard. |
| 24b-phone | Catalog · The add row's Win Condition suggestions · 390 | Open on focus and filtered; eight 52 px options fit above the keyboard. |
| 24c-phone | Catalog · The edit card's suggestions · 390 | Both lists, ending above the Cancel / Save bar that rides on the keyboard; the Win Condition list scrolls inside. |
| 24d | Catalog · The combobox and its option's states | Anatomy (“count” → Counter-Strike, Counter-Strike 2, Count Lucanor); each option at rest, hovered, highlighted and pressed, for games and Win Conditions, desktop (48 px) and phone (52 px). |

## 1.7 and after · Phone layouts, Given up, Profile sort and filter, wider settings
Added from the December 2026 design pass. Frames: `frames/` (open in a browser from a local static server). Phone means below 640 px, drawn at 390 × 844; desktop is unchanged unless a part says so; there is no tablet layout.

### Part 1 · Phone · the Workspace

New section after “Workspace”:

#### Workspace on a phone (below 640 px) · dialect Workspace

| # | Frame | Notes |
|---|---|---|
| 01-phone | Workspace · Loading | The skeleton, only after 200 ms: summary, then rows in their three-line shape. |
| 02-phone | Workspace · Welcome, no Winnies yet | The first sign-in: name the first Winnie right there. |
| 03-phone | Workspace · No Challenges | Start is off until there is a Challenge; the empty card points up to the add row. |
| 04-phone | Workspace · Mid-run | Every row state in one Winnie, scrolled to the end: Pinned and running, Counter, Counter with Losses, Not started with a Note, 80-character game and Win Condition (cut), Won with a Note, Won past its Target. |
| 04b-phone | Workspace · Add row | At rest with the Counter on; with the keyboard open while typing a game. |
| 06a-phone | Workspace · Rename the Winnie in place | The name becomes the field, with Cancel and Save, keyboard open. |
| 06b-phone | Workspace · Edit card | Every field (game, Win Condition, Counter and Target, Note); with the keyboard open, Cancel and Save ride on the keyboard. |
| 07-phone | Workspace · Dragging a row | Held by its grip, carried up, the slot showing where it lands. |
| 08a-phone | Workspace · Menu, Winnie picker | A sheet: the Winnies, Create Winnie under the list. |
| 08b-phone | Workspace · Menu, Share | A sheet: Shared View and Overlay links, Copy and Copied!. |
| 08c-phone | Workspace · Menus, Settings (cog) and Account | Theme, Reduce motion, language; the account. |
| 08d-phone | Workspace · Menu, Winnie | Rename, Duplicate, Settings, Delete. |
| 08e-phone | Workspace · Menu, Challenge | Named after the game; Delete under the divider. |
| 09-phone | Workspace · Full, 50 Challenges | Top, middle and end; the add row locked. |
| 10-phone | Workspace · Complete | Winniebert at Party, Complete area first, Matcha Total Timer. |
| 11-phone | Workspace · Offline banner and toasts | Banner under the nav; full-width toasts at the bottom. |
| 11-de-phone | Workspace · Deutsch on a phone | The tightest frames in German. |
| 13a-phone | Workspace · Create Winnie, Advanced settings | A sheet, top and scrolled to the end. |
| 14a-phone | Workspace · Delete Winnie | A sheet; the confirm held for a second, at rest and half held. |
| 16b-phone | Error page · Something went wrong | Signed in, with the ref, Try again and Report an issue. |
| 20a-phone | Workspace · Winnie settings | Losses and Discord notifications as groups, webhook field, top and scrolled. |
| 20b-phone | Workspace · Duplicate (the Copy dialog) | Name the copy, Comes with you, Starts fresh, held Duplicate. |
| 20c-phone | Workspace · Delete Challenge | A sheet; the confirm now held for a second. |
| 20d-phone | Workspace · Still running? | Pause and Keep running. |
| 20e-phone | Workspace · What’s new | Releases not seen yet, Full changelog, Got it. |

### Part 2 · Phone · the Profile

New section:

#### Profile (`/profile`) · dialect Workspace

| # | Frame | Notes |
|---|---|---|
| 21a-phone | Profile | The whole page at 390 px, top to bottom: Your Winnies (one card per Winnie, every state), Display name with its field and the saved line, Avatar (sign-in picture chosen; the initial in the German frame), Linked accounts (Discord and Twitch), Delete account. Light, dark, Deutsch. |
| 21b-phone | Profile · Avatar, upload | The preview of an uploaded picture with Save picture and Cancel; then the uploaded picture chosen, with Remove picture. |
| 21c-phone | Profile · Delete account | The confirm as a sheet, held for a second; at rest and half held. |

### Part 3 · Phone · the Shared View

New section after “Shared View”:

#### Shared View on a phone (below 640 px) · dialect Broadcast

| # | Frame | Notes |
|---|---|---|
| 17a-phone | Shared View · Loading | Skeleton summary and rows; “Loading…” in the freshness card. |
| 17b-phone | Shared View · Mid-run | Every row state, read-only, scrolled to the end; game and Win Condition wrap in full (80 characters each). Light, dark, Deutsch. |
| 17c-phone | Shared View · New data arrives (B01) | The summary's highlight (gold ring, Total Timer wave, progress flash) and a row's ring and chip; the chips Started, 31 → 32 losses, Won, Paused. |
| 17e-phone | Shared View · Reconnecting… | The banner above the header, pushing it down; content desaturated. |
| 17h-phone | Shared View · No Challenges | Total 00:00, Ready Face, “Nothing to watch yet”. |
| 17i-phone | Shared View · Complete | Winniebert at Party, gold ring on the summary, the Complete card, Won rows. Light, dark, Deutsch. |
| 17j-phone | Shared View · Gone | “This Winnie doesn't exist (anymore).”, Make your own Winnie. |
| 6a-04-phone | Shared View · Play this myself!, every step | Sign in, name the Copy (back from sign-in), Make my copy held halfway, made. |
| 6a-09b-phone | Shared View · A Note opened | The Note open inside its row, under the row's chips. |

### Part 4 · The change highlight in the Workspace

Under “Workspace”:

| # | Frame | Notes |
|---|---|---|
| 04c | Workspace · A change from another device · light / dark | 1440: the summary highlighted (ring, Total Timer wave, progress flash) and a row with its chip (87 → 88); then every chip on a row: Started, 2 → 3 losses, Won, Paused, Open, Reset, New. |
| 04c-phone | Workspace · A change from another device, on a phone · light / dark | The same at 390 px. |

### Part 5 · Giving up a Winnie

New section:

#### Give up · Workspace, Shared View, Overlay, Profile

| # | Frame | Notes |
|---|---|---|
| 23a | Give up · The Winnie menu · 1440 and 390, light / dark | Rename, Duplicate, Settings, divider, Give up, Delete; on a Given up Winnie, Pick up again in Give up's place (German frames too). |
| 23b | Give up · The dialog · 1440 and 390, light / dark, English and German | The kit's modal (a sheet on a phone), confirm held for a second, not in the danger colour; at rest and held halfway. |
| 23c | Give up · The Workspace of a Given up Winnie · 1440 and 390 | Summary with the Given up pill and Pick up again, rows' controls off, Winniebert and Faces at Snooze, the add row locked. |
| 23d | Give up · The Shared View · 390 and 1440 | The summary with the Given up pill; its highlight with the chip “Given up”, and “Paused” when picked up again. |
| 23e | Give up · The Overlay's Total Timer · 1920 × 1080 | Paused and Complete as today, beside Given up (light and dark). |
| 23f | Give up · The Profile's Winnie card · 1440 and 390 | The Given up card beside today's four states; the five state pills in English and German. |

### Part 6 · Profile sort and filter

| # | Frame | Notes |
|---|---|---|
| 21d | Profile · Sort and filter · 1440, light / dark, English and German | Nothing chosen (All); Running and Paused chosen; the sort menu open; nothing matches. |
| 21d-phone | Profile · Sort and filter · 390, light / dark, English and German | The same four states; chips wrap in their well; the sort menu is a sheet. |

### Part 7 · Wider Winnie settings and Create Winnie

| # | Frame | Notes |
|---|---|---|
| 20a | Workspace · Winnie settings, wider · 1440, light / dark, English and German | Discord not set up; webhook saved with three messages on; Track losses off; with a later Players group as a dashed placeholder. |
| 13a | Workspace · Create Winnie, wider · 1440 | Advanced settings closed (with its one-line summary), open, open and scrolled to the end; English and German. |
| 20a-phone | Workspace · Winnie settings · 390 (replaces Part 1's) | Not set up, webhook saved, Track losses off; top, scrolled, end; German. |
| 13a-phone | Workspace · Create Winnie, Advanced settings open · 390 (replaces Part 1's) | Top, scrolled, end; German. |

### Part 8 · Players (2.0 Showtime, #481)

Players, the named members of a team, on the Challenges they play: the colours, the Bench, chips on rows, a Player's menu, dragging, the Winnie settings group, and the Shared View's chips and legend. Tickets #682 (switch and Bench), #683 (put on Challenges), #684 (several at once, All), #685 (Shared View). The Overlay is not part of it (#687). Light and dark.

| # | Frame | Notes |
|---|---|---|
| 30a | Players · The 12 colours and the chip's states | The palette with initials and contrast, on a row, a running row and a well; desktop chip rest, hover with tooltip, focus, pressed, dragging, ghost, slot; Bench seat, All, + Player; phone chip (44 px target), seat, All. |
| 30b | Workspace · The Bench · 1440 | Players on with nobody yet (+ Player and its sentence); 5 Players with All first; 12 Players, + Player gone, two sharing BO. |
| 30b-phone | Workspace · The Bench · 390 | The same three cases; seats are a 44 px chip with the name under it. |
| 30c | Workspace · Rows with Players · 1440 | One chip, five chips (hover with tooltip), All, six overlapping, a Won row with none; the Bench with everyone on a Challenge. |
| 30c-phone | Workspace · Rows with Players · 390 | The same rows; chips on a line of their own, 36 px, 44 px targets. Tall frame. |
| 30d | Workspace · A Player's menu, Put on…, Rename · 1440 | The menu on a Bench seat; Put on… open beside it (one-Challenge rule, radios); the rename field in the seat's place. |
| 30d-phone | Workspace · A Player's menu, Put on…, Rename · 390 | The menu as a sheet (opened on a row chip); Put on… with “several at once” on (check boxes); the rename field on the Bench with the keyboard open. |
| 30e | Workspace · Dragging a Player · 1440 | From the Bench onto an Open row (row outlined, slot shown, ghost left behind); off the list back to the Bench (Bench ringed, “Back to the Bench”). |
| 30e-phone | Workspace · Dragging a Player · 390 | The same two drags with a finger. |
| 30f | Workspace · Winnie settings, the Players group · 1440 | Players off; Players on with “A Player can be on several Challenges at once”; the sentence that Viewers see the names. Replaces 20a's placeholder. |
| 30f-phone | Workspace · Winnie settings, the Players group · 390 | The same in the settings sheet. |
| 30g | Shared View · Chips and the legend · 1440 | Read-only chips before each row's status pill, All, a Won row with none; the legend card under the summary. |
| 30g-phone | Shared View · Chips and the legend · 390 | The legend in two columns; each row's chips on their own line. Tall frame. |

### Part 9 · Overlay settings (2.0 Showtime, #477)

A page of its own where the Streamer sets, once, how their Overlay looks for every Winnie, with a live 1920 × 1080 preview; and the Overlay's new looks. Tickets #688 (page, preview, paging), #689 (what shows), #690 (placement, width, size), #691 (fonts), #692 (background, colours), #693 (motion), #694 (Winniebert), #695 (Players). The page in light and dark; the Overlay with its light and dark card (it ignores the Owner's theme).

| # | Frame | Notes |
|---|---|---|
| 29a | Overlay settings · the page · 1440 | Eight groups on the left (What shows, Placement, Font, Size, Paging, Background, Colours, Motion) and Reset to default; the sticky preview on the right with the Winnie picker and “Live in OBS”; the reset confirmation. |
| 29a-phone | Overlay settings · the page · 390 | The preview above the settings, sticky while they scroll; the top of the page and scrolled to Colours. |
| 29b | Overlay · backgrounds · 1920 × 1080 | Light card, dark card with its outer ring, transparent with outlined text, and light and dark at 60 %, over very bright (snow) and very dark (cave) gameplay, whole and close up. |
| 29c | Overlay · placements, widths, sizes · 1920 × 1080 | The four corners and the sidebar left and right; narrow, normal and wide in a corner and in the sidebar (two-line rows); S, M, L, XL in light and dark (XL fits 4 a page). |
| 29d | Overlay · fonts, palettes, own accent | The six fonts with a long German game and Winnie name; the six palettes' swatches; Sky and Graphite on the card; an own accent (violet, cyan) on both cards and how it keeps 7:1. |
| 29e | Overlay · motion and what shows | A Won under Full, Full without confetti, Calm (light, dark); Won at the end and hidden; Challenge Timers off (rows tighten) and everything off but the names; Players' chips and All (corner and sidebar); Winniebert in the header in Ready, Cheer and Party. |

### Part 10 · The Gauntlet (2.0 Showtime, #698)

A Game Mode with Lives where the last Loss resets the Run: the picker in Create Winnie and the Winnie settings, the card and rows of a Gauntlet, In order, the last-Life dialog and the Reset, Runs, the Shared View's banner, the Overlay's line and Reset card, and Discord's Reset switch. Tickets #734 (Game Mode, Lives), #735 (the Reset), #736 (Runs), #737 (Viewers), #738 (Discord), #739 (In order). A Standard Winnie shows none of it. Kit: the Gauntlet block at the end of `kit/winnies-kit.css`; specimens on `00 Design System`.

| # | Frame | Notes |
|---|---|---|
| 25a | Create Winnie · the Game Mode · 1440 | Advanced settings with the Game Mode group first: Standard picked (default); Gauntlet picked with Lives (stepper), Lives are Shared / Per Challenge, In order; Track losses locked on; German. |
| 25a-phone | Create Winnie · the Game Mode · 390 | The same in the sheet, the modes stacked, the Gauntlet's controls full width under their text. |
| 25b | Winnie settings · the Game Mode section · 1440 | The section mid-Run; Lives below the floor (Shared “At least 3: this Run has lost 2.”, Per Challenge, German); the dialog before switching to Standard (what goes, what stays). |
| 25b-phone | Winnie settings · the Game Mode section · 390 | The section, the floor error and the switch dialog as a sheet. |
| 25c | Workspace · the card of a Gauntlet · 1440 | Chip, Run chip (opens Runs), Lives as shields with the number, “This Run” beside the Total Timer; 5 of 5, 1 of 5 (last Life), 1 Life, 37 of 50, Per Challenge, German, a Standard card; a Loss draining a shield with the Undo toast. |
| 25c-phone | Workspace · the card of a Gauntlet · 390 | The same states in the phone card; this Run's time as a line under the Total Timer. |
| 25d | Workspace · rows of a Gauntlet · 1440 | This Run's Losses and time large, totals small; Ready by this Run's time; Per Challenge Lives pills (3 each, 8 each); the danger ring on the Loss that would be the Reset; German. |
| 25d-phone | Workspace · rows of a Gauntlet · 390 | A line of their own for the totals and the Lives pill. |
| 25e | Workspace · In order · 1440 | “Up now” on the topmost Open row, locked rows (lock in place of Start), the chip beside Challenges; after the Run is played the grips lock and the chip says “Order locked until the Reset”; tooltip. |
| 25e-phone | Workspace · In order · 390 | The same two states. Tall frames. |
| 25f | Workspace · the last Life and the Reset · 1440 | The alert dialog (Cocoa confirm, held a second), held halfway, German; the Reset moment (stamp, rows turning Ready, shields filling); the note under the card after it. |
| 25f-phone | Workspace · the last Life and the Reset · 390 | The dialog as a sheet; the moment; the note. |
| 25g | Runs · 1440 | Dialog: none yet, three (Run 3 open with its table), thirty (scrolling); the Shared View's read-only Runs (light, dark German). |
| 25g-phone | Runs · 390 | The full sheet: none yet, three, thirty, Shared View. |
| 25h | Shared View · a Gauntlet and its Reset banner · 1440 | The banner for about 20 s with the summary's highlight chip “Run 5”; then the line in the summary; a Gauntlet mid-Run for reference. |
| 25h-phone | Shared View · a Gauntlet · 390 | Banner, line, mid-Run. Tall frames. |
| 25i | Overlay · the Gauntlet line and the Reset card · 1920 × 1080 | The line (chip, Run, Lives) in the corner (light; dark at the last Life) and close up; in the sidebar (Per Challenge; 37 of 50); the centred Reset card on light and dark cards. |
| 25j | Winnie settings · Discord, the Reset switch · 1440 | The fifth switch “A Run is reset” (Gauntlet only), off and on; the preview of the Reset post; German. |
| 25j-phone | Winnie settings · Discord · 390 | The switch and the preview in the sheet. |

### Part 11 · Surprise me in Create Winnie (2.2 Unplugged, #710)

Under the name in Create Winnie, “Or let Winnies surprise you” opens the Surprise: the hours (stepper and four quick picks), optional Genres, Surprise me, then the drawn list with reroll and remove per row and Reroll all. One modal, no second dialog; no time, count or person anywhere. Kit: `modal`, `disclose`, `sx`, `stepper`, `seg--picks` / `seg--grid`, `gtog`, `sx-head`, `sx-row`, `sx-note`, `sx-empty`. Light and dark.

| # | Frame | Notes |
|---|---|---|
| 27a | Create Winnie · Surprise closed · 1440 | 13a with the new disclosure between the quota line and Advanced settings, and its one-line help. |
| 27a-phone | Create Winnie · Surprise closed · 390 | The 13a-phone sheet with the same disclosure; Create Winnie and Cancel at the end of the content. |
| 27b | Create Winnie · open, nothing drawn · 1440 | No Genres with A day picked (10 h); three Genres with 7 h typed into the focused field (no quick pick on). |
| 27b-phone | Create Winnie · open, nothing drawn · 390 | The same two; the sheet rises to 40 px from the top, quick picks in a 2 × 2 grid, Genre toggles 44 px, footer pinned. |
| 27c | Create Winnie · a Surprise of six · 1440 | Six rows: an 80-character game (two lines, then ellipsis), one without Win Condition, row 3 rerolling, row 5 just replaced (gold ring); the name's placeholder becomes “Surprise · 10 h”. |
| 27c-phone | Create Winnie · a Surprise of six · 390 | The same at 390, scrolled to the list. |
| 27d | Create Winnie · a marathon of fifty · 1440 | Scrolled into the list with the list header stuck under the modal header; scrolled to the end; footer pinned with its shadow. |
| 27d-phone | Create Winnie · a marathon of fifty · 390 | The same two at 390. |
| 27e | Create Winnie · when the Catalog has too little · 1440 | Short: three found for 24 h and three Genres, with “That's all the Catalog has for this so far.”; nothing found for 2 h of Rhythm. |
| 27e-phone | Create Winnie · when the Catalog has too little · 390 | The same two at 390. |
| 27f | Winnie erstellen · German · 1440 | Ein Tag, three Genres, four drawn, one just replaced; „für etwa 10 Std.“, „Alles neu würfeln“, „Überraschung · 10 Std.“. |
| 27f-phone | Winnie erstellen · German · 390 | The same at 390; „Ein Nachmittag“ sets the quick picks' width. |
| 27g | Surprise · the new controls' states | Disclosure, stepper, quick pick (off, on), Genre toggle (off, on), Surprise me, Reroll all, a row's reroll and remove: rest, hover, focus, pressed, disabled; 1440 and the 44 px phone sizes. |

### Part 12 · Focus ring (1.7.1, #696)

A keyboard focus ring that fits the clay controls: five candidates next to today's violet outline. Chris picks one on the PR; ticket #697 builds only that one. Kit: `.is-focus` on the control, `data-focus="hug|tint|halo|lift|keyline"` on the frame.

| # | Frame | Notes |
|---|---|---|
| 28a | Focus ring · five candidates | Today, A Hug, B Tint, C Halo, D Lift, E Keyline side by side: the primary button (56 px), a secondary button and an icon button, on the page and on a card, light and dark, each with a line on what it is. |
| 28b | Focus ring · every control | Per candidate: primary and secondary button, icon button, play toggle (Pause on the running row), Won toggle (Won on page and card, Mark Won on the running row), text field, switch, menu item; on the page, a card and a running row; light and dark. |
| 28c-phone | What's new · the focused Got it · 390 | 20e-phone's sheet with focus on Got it, once per candidate and today; light row, dark row. |

### Part 13 · The Briefing (1.7.1, #763, #765)

A Winnie's Briefing: written by the Owner, shown in the Workspace's summary and as a card under the Winnie's head on the Shared View. Kit: `.brief` (`--ws`, `--phone`, `.is-folded`), `.ring-chip`.

| # | Frame | Notes |
|---|---|---|
| 31a | Briefing · The Winnie menu · 1440 | Running without a Briefing: Add Briefing (`assignment_add`) right after Rename; with one: Edit Briefing (`assignment`), the summary's panel folded. |
| 31a-phone | Briefing · The Winnie menu · 390 | The same two menus as a sheet. |
| 31b | Briefing · The dialog · 1440 | Empty (Add Briefing, placeholder); filled with line breaks and two links (Edit Briefing); 1013 characters, count in danger, “Briefing is too long.” |
| 31b-phone | Briefing · The dialog · 390, keyboard open | The same three as a sheet grown to the top, Cancel and Save riding on the keyboard (06b-phone). |
| 31c | Briefing · The Workspace summary · 1440 | The white panel across the summary: open while Not started, folded to one line while Running; a pencil to Edit Briefing. |
| 31c-phone | Briefing · The Workspace summary · 390 | The panel closes the summary under Start Winnie; open and folded. |
| 31d | Briefing · The Shared View card · 1440 | Under the summary, above Challenges, on the Broadcast keyline: open (Not started), folded (Running), opened again by a Viewer, 1000 characters. |
| 31d-phone | Briefing · The Shared View card · 390 | The same four. |
| 31e | Briefing · The change highlight · 1440 | Gold ring and the chip “Briefing updated”, on the open card and on the folded line. |
| 31e-phone | Briefing · The change highlight · 390 | The same two. |
| 31f-phone | Briefing · Duplicate and Play this myself! · 390 | “Comes with you” ends with Briefing, “The Briefing comes along.” |

### Part 14 · The give-up moment and Glum (1.7.1, #763, #767, #721)

Giving up gets its own beat, as Complete gets its celebration, and a Given up Winnie shows a new Mood, **Glum**, instead of Snooze. Kit: `.face--glum`, and the board-only storyboard pieces `.sb`, `.puff`, `.tl`. Proposed tokens `--color-glum` / `--color-glum-lip` in a `<style id="glum-tokens">` block on each page.

| # | Frame | Notes |
|---|---|---|
| 32a | Give up · Glum, the new Mood · light / dark | The Face (120, 50, 44, 28 px) and Winniebert (170 and 80 px) beside Snooze; what makes it Glum; a Paused row beside a Given up one. |
| 32b | Give up · The moment on the Workspace · 1440 and 390, light / dark | Five key poses from the hold's end to rest (hold ends, breath in, the sigh, the tear, at rest) at both widths, the timeline, then 23c's Given up Workspace at rest with Glum. |
| 32c | Give up · The moment on the Shared View · 390 and 1440, light / dark | The same five poses under the summary's highlight with the chip “Given up”, the timeline, then 23d at rest with Glum; picked up again shows Snooze. |
| 32d | Give up · Glum on the Overlay · 1920 × 1080, light / dark | 23e's Given up card with Glum Faces, at rest; no moment. |

### Part 15 · The Minimal Look (2.0 Showtime, #653, #715–#720)

A second Look beside Kawaii (the default, unchanged): calm and plain. Same pieces, same functions, same semantic token names; Minimal is a token block per theme (`data-look="minimal"` on `<html>`) and the kit's "Minimal" block. No Winniebert, no Faces, no clay cursors, no confetti, no WON! stamp, no wobbling Complete banner, no polka dots, no grain, no lips, no tilted wordmark. One font, Lexend, for text and digits. Proposed tokens in a `<style id="minimal-tokens">` block on each 26 page (02-tokens.md, "Minimal"). Light and dark side by side on every page.

| # | Frame | Notes |
|---|---|---|
| 26a | 00 Design System in Minimal | Tokens, Lexend, the material rule (no lips, 1 px lines), state marks instead of Faces, every kit piece in Minimal; "Minimal at a glance" against Kawaii. |
| 26b | Workspace · 1440 | Not started, Running, Paused, Complete (the entrance and at rest: a done card, no stamp, banner or confetti), Still running?, no Winnies, no Challenges. |
| 26b-phone | Workspace · 390 | The same states at 390. |
| 26c | Rows · 1440 | Open, Running, Pinned, Won, Counter, Losses, Players, Note; a row being dragged and its slot; the add row (typing, then an empty Game); the edit card. |
| 26c-phone | Rows · 390 | The same rows at 390, 44 px targets. |
| 26d | Profile · 1440 | Your Winnies with sort and filter and an account section; nothing matches the filter. |
| 26d-phone | Profile · 390 | The same at 390. |
| 26e | Shared View · 1440 | Not started, Running, Paused, Complete, Still running?, and Gone. |
| 26e-phone | Shared View · 390 | The same at 390. |
| 26f | 404 and 500 · 1440 | Both error pages, no Winniebert. |
| 26f-phone | 404 and 500 · 390 | The same at 390. |
| 26g | Dialogs and menus · 1440 | Create Winnie with Advanced settings open, Winnie settings, a confirmation, What's new, a menu and two toasts. |
| 26g-phone | Dialogs and menus · 390 | The same as sheets at 390. |
| 26h | The cog menu's Look · 1440 | Look under Theme (Kawaii / Minimal), in Kawaii and in Minimal; on the Landing with the note "The Look applies inside the app. This page stays Kawaii." |
| 26h-phone | The cog menu's Look · 390 | The same as a sheet at 390. |
| 26i | Overlay settings with Look · 1440 | 29a's page in Minimal with a Look as the page's first group (Kawaii, the default, or Minimal); Faces, Winniebert and Confetti switches hidden while the Overlay's Look is Minimal, with a line saying the choices are kept for Kawaii. |
| 26i-phone | Overlay settings with Look · 390 | The same at 390. |
| 26j | Overlay in Minimal · 1920 × 1080 | Light card, dark card with its outer ring, transparent with outlined text, 60 %; over bright (snow) and very dark (cave) gameplay; Full and Calm; Won, Complete, Gone. |

### Part 16 · The compact Gauntlet card (2.0 Showtime, #791 story 43, #801)

The Gauntlet's Workspace card redrawn as compact as a Standard card: the progress bottom left, this Run's time as the big clock and the Total Timer small under it in one well (`well--g`). Replaces 25c / 25c-phone for the card; the rows (25d), Runs, the Reset moment, the Shared View and the Overlay are unchanged. A Standard card doesn't change.

| # | Frame | Notes |
|---|---|---|
| 33a | Workspace · the compact Gauntlet card · Shared Lives · 1440 | Run 1 not started (5 / 5, 00:00), Run 4 running with 3 of 5 Lives, the last Life. The Standard card's three columns and height; the Gauntlet line (chip, Run chip, Lives) under the name; this Run at 66 px with “Total …” under it. |
| 33a-phone | The same · 390 | The Gauntlet chip and the Run chip (44 px target) beside Winniebert under the name; the Lives on their own line; the 84 px well with this Run at 50 px and “Total …” under it; no “This Run” line. |
| 33b | Workspace · the compact Gauntlet card · Per Challenge · 1440 | Run 1 not started and Run 4 running; the Lives become “3 Lives · Per Challenge” with one shield. |
| 33b-phone | The same · 390 | The same two states. |
| 33c | Minimal · the compact Gauntlet card · 1440 | Not started, running 3 of 5, the last Life, Per Challenge; no Winniebert, the state pill leads the progress line. |
| 33c-phone | The same · 390 | The Gauntlet line wraps under the name; the state pill on its own line, as 26b-phone. |
