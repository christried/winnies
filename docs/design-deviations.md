# Design deviations

Where the app's copy of a handoff file differs from the handoff's own, on purpose. The handoff stays the design's source of truth (ADR-0001), and the two do not differ, except inside a block in the token file's copy that starts with `/* winnies:deviation #<issue> start */` and ends with `/* winnies:deviation #<issue> end */`. One entry per deviation, newest last: the date, the issue, what changed, why, and what the handoff would need to take it in, so the block can go.

An entry about the engine, or any change that is not a token block, has no block to name: its text says "an engine change, not a token block" (#337). It is still an entry in the shape above, with its issue number in the heading.

The rule is `CODING_STANDARDS.md` § Design; this file is the log it points to.

Since 2026-12-09 the hand-off holds no prototypes, screenshots or token copy (`docs/design_handoff_winnies/README.md`). Entries that name `reference/…`, `tokens/…`, `06-copy.md` or a `.dc.html` board other than those in `frames/` point at files that are gone: the app is the reference for what they describe, and their "what the handoff needs" part needs nothing more.

## 2026-11-12 · #268 · Composites resolve under their Dialect

**What changed.** A block at the very end of `app/assets/css/winnies-tokens.css` declares again, under the Dialects, the tokens that hold `var()` and read a token a Dialect changes. Showcase gets `--shadow-raised`, `--shadow-raised-lg`, `--shadow-raised-hover` and `--shadow-popover`, with the light value and, under dark, the dark value. Broadcast gets `--btn-text`. Each has the same value text as in its theme block.

**Why.** A custom property holding `var()` is resolved on the element that declares it, and its children inherit the finished value. The handoff declares the composites on `<html>` (`:root` and `[data-theme="dark"]`) and the Dialect on `<body>`, so the lips Showcase sets (`--lip-lg: 12px`, `--lip-xl: 16px`) and the `--text-base` Broadcast sets never reached them: Showcase's clay shadows kept the Workspace's 8px and 12px lips, and Broadcast's buttons kept 17px text. Found in review of #261.

**What the handoff needs to take it in.** Declare the same composites under `[data-dialect="showcase"]` and `[data-dialect="broadcast"]`, and under `[data-theme="dark"] [data-dialect="showcase"]` (and the same element), as the block does. Then the block and this entry go.

## 2026-11-13 · #337 · A rollover's tick counts its stagger into the 95% clamp

**What changed.** In `app/utils/motion/engine.ts`, `m.tick`'s minute and hour rollover gives each digit slot the duration `min(clamped duration, 0.95 × interval − its stagger delay)`, never below 1 ms. The stagger (`min(i × 50, 30% of the interval)`), the keyframes, the easing and the backwards fill are the handoff's. At the product's 1000 ms interval the hour rollover's six slots now last 950, 900, 850, 800, 750 and 700 ms (the reference: 950 ms each), and the minute rollover's last slot lasts 700 ms (the reference: 720 ms), once a minute. A second tick, the minute rollover's other five slots and every rollover on a slower interval are unchanged. On a fast clock (the Ticks story's 250 ms) the later slots get shorter in the same way. This is an engine change, not a token block, so no block in a token file carries it.

**Why.** The reference's `tick` clamps the duration alone, to 95% of the interval, and adds the stagger delay on top. A slot's rollover can then end after the next beat has ticked the same digit: at 250 ms the last digit's rollover ends at 312.5 ms and the next beat ticks it at 250 ms, and at 1000 ms the full hour's last digit (250 ms of delay plus 950 ms) ends at 1200 ms while the next second ticks it at 1000 ms, so once an hour its hop is cut off mid-way. Two tick animations on one digit are what the 95% clamp is there to prevent (`04-motion-and-sound.md`, rule 5). Found by the Ticks story's play function in a real browser (#305).

**What the handoff needs to take it in.** In `tick` (`reference/motion/winnies-motion.js`), set each rollover slot's `duration` to `Math.max(1, Math.min(dur, iv * 0.95 - delay))`, with `delay` taken out into a constant, and describe in `04-motion-and-sound.md` that the hour rollover's last digits move for a shorter time than `--dur-hour`, and the minute rollover's last digit for 20 ms less than `--dur-minute`, at a 1000 ms interval. Then this entry goes.

## 2026-12-02 · #402 · The error pages follow the spec's copy

**What changed.** Frames 16a and 16b (`app/components/error-state.vue`, `app/error.vue`) draw the 404 with a body that ends at "…The link might have a typo." (the handoff adds "…, or the Winnie it pointed to was deleted.", which #185 drops), its chip shows the real requested path, and a signed-out visitor gets "winnies home" in place of "Go to your Workspace" (#170). The buttons are `UiButton` at its `md` size (50px; the frame draws 56px). A signed-in Owner's error page always has the nav's no-winnies form: no picker, no Share and no Create Winnie, also when the Owner has Winnies (the spec asks for "the nav that fits the session"). This is a component change, not a token block.

**Why.** The copy follows the spec and #185 over `06-copy.md`. The error page is its own shell and does not read the Winnies store: a store that throws must not take the error page down with it, so the page cannot know the Owner's Winnies.

**What the handoff needs to take it in.** Frames 16a and 16b with the spec's 404 body, a signed-out 404 with "winnies home", and an Owner's nav without picker, Share and Create Winnie. Then this entry goes.

## 2026-12-02 · #399 · The welcome follows the spec's copy

**What changed.** Frame 02 (`app/components/welcome-card.vue`) draws the welcome with a body that has no "…up to 50 of them…", and its third step reads "Share your Winnie" in place of "Put the Overlay on stream" (#187, #189). The nav is its no-winnies form: no Create Winnie and no disabled Share (#326). The name field and Create Winnie are the kit's `UiTextInput` (through `WinnieNameField`) and `UiButton` at its `md` size side by side, not the frame's raised input and 56px button inside one sunken bar, so the field's message, counter and Quota state are Create Winnie's own. This is a component change, not a token block.

**Why.** The copy follows the spec over `06-copy.md`, and the welcome's form is Create Winnie's (#399).

**What the handoff needs to take it in.** Frame 02 with the spec's body, steps and nav, and its create bar drawn with the kit's field and button. Then this entry goes.

## 2026-12-02 · #401 · The offline banner's icon is 18px

**What changed.** Frame 11's offline banner (`app/components/offline-banner.vue`) draws `cloud_off` at 18px, `UiIcon`'s `sm` size. The prototype's `offline` pill under the nav draws it at 20px. This is a component change, not a token block.

**Why.** `UiIcon` has no 20px size: its nearest are `sm` (18px) and `md` (24px), and the `offline` state pill already draws the same icon at `sm`.

**What the handoff needs to take it in.** The banner's icon at 18px in frame 11, or a 20px icon size in the kit. Then this entry goes.

## 2026-12-02 · #409 · The mascot's tokens and recipes are named Winniebert

**What changed.** In `app/assets/css/winnies-tokens.css`, three `winnies:deviation #409` blocks rename the mascot's tokens: `--p-nini-hi`, `-mid`, `-low`, `-lip`, `-lip-angry`, `-band`, `-band-knot` and `-crown` are `--p-winniebert-*`, and `--nini-workspace` (also under Showcase) and `--nini-min` are `--winniebert-workspace` and `--winniebert-min`. The values are the handoff's. In the motion engine (`app/utils/motion/engine.ts`), the recipes `niniJump` and `niniHop` are `winniebertJump` and `winniebertHop`, with the handoff's keyframes and timing. This is a rename, not a change of look or motion.

**Why.** The mascot is Winniebert, and names in code follow the glossary (`GLOSSARY.md`, `CODING_STANDARDS.md` § Copy); spec #406 names everything `winniebert` in code. `CODING_STANDARDS.md` § Motion carries the exception for the two recipes.

**What the handoff needs to take it in.** The tokens renamed to `--p-winniebert-*`, `--winniebert-workspace` and `--winniebert-min` in `tokens/winnies-tokens.css` and `02-tokens.md`, and the recipes to `winniebertJump` and `winniebertHop` in `reference/motion/winnies-motion.js` and `04-motion-and-sound.md`. Then the blocks and this entry go.

## 2026-12-02 · #412 · The summary's rename is the kit's inline edit, and the card has no gloss

**What changed.** In frame 06a the rename (`app/components/winnie/winnie-summary.vue`) is `UiInlineEdit`: no Save and Cancel buttons beside the input, the counter `n / 30` only from 10 characters before the limit, and an empty name closes the rename silently instead of saying "Give your Winnie a name." The summary card draws neither the prototype's sweeping gloss nor its fingerprint texture, as the welcome card draws neither (#399). The Winnie name is 46px, the prototype's, not `03-components.md`'s 54px; "created dd.mm.yy" sits under it, which the frames do not show.

**Why.** Enter and blur save and Esc cancels (#186), so the buttons repeat the keys; the soft counter and the silent cancel are #172's and #186's rules. The gloss and the fingerprint wait for one change across every card. The date line is `03-components.md`'s and the spec's.

**What the handoff needs to take it in.** Frame 06a without the buttons and with the soft counter, the summary in frames 04 to 06a with "created dd.mm.yy" under the name, and either the cards without the gloss and fingerprint or a ticket that adds them to every card. Then this entry goes.

## 2026-12-03 · #418 · The Challenge's menu keeps every item enabled, and Reset timer its toast

**What changed.** Frame 08e's menu (`app/components/challenge/challenge-overflow-menu.vue`) has the prototype's six items in its order, but none is ever disabled: Pin stays on a Won Challenge, Reset timer on a timer at zero, and Duplicate on a full Winnie, which the server refuses with the full-Winnie message as an error toast (the prototype greys it out with the meta "FULL"). A Duplicate's copy keeps the game as it is, without the prototype's " (copy)". Reset timer still shows the success toast "Timer reset", which R34 does not have. This is a component change, not a token block.

**Why.** Behaviour stays as it is unless a ticket says otherwise (ADR-0001), and neither #418 nor spec #406 asks for the disabled items, the renamed copy or the dropped toast.

**What the handoff needs to take it in.** A decision on each: the disabled items and their meta, the copy's name and the toast after Reset timer. Then this entry goes, or the code follows the handoff.

## 2026-12-03 · #413 · The Winnie's overflow menu has no Reset all timers

**What changed.** In frame 08d the Winnie's overflow menu (`app/components/winnie/winnie-overflow-menu.vue`) holds Rename, Duplicate Winnie and Delete Winnie: the prototype's Reset all timers is not built. Its trigger is `UiIconButton` at its default 52px, not the prototype's 58px button, and the menu is named by its trigger, "More Winnie options", not "Winnie options", as every `UiMenu` is. This is a component change, not a token block.

**Why.** Reset all timers is cut (#177). `UiIconButton` has no 58px size, and `UiMenu` names its panel after its trigger (#313).

**What the handoff needs to take it in.** Frame 08d and `03-components.md` `winnie-overflow` without Reset all timers, and with the kit's 52px icon button as the trigger. Then this entry goes.

## 2026-12-03 · #424 · Frame 10's Complete area has no block reserved for statistics

**What changed.** The Complete area (`app/components/winnie/winnie-complete-area.vue`) is the prototype's left column only: the "Complete" pill, "Every Challenge Won!", the line and the two buttons, across the card's full width. The prototype's right column, the dashed block of six tiles "Reserved for statistics (P6)", is not built, and the card keeps no room for it: it ends after the two buttons. The line ends "Share it, or run it again." (#187 as #189 amends it), not "Share it, or line up the next run.". This is a component change, not a token block.

**Why.** Statistics are not part of the product (#177), and spec #406 asks for an area that reserves no space for them.

**What the handoff needs to take it in.** Frame 10 and `03-components.md` `completion-area` without the statistics block and its `completion-stats` reservation, with the line's new end. Then this entry goes.

## 2026-12-03 · #421 · The drag-over move is a recipe, a drag stays in its Group, and the grip waits for a hover

**What changed.** The motion engine (`app/utils/motion/engine.ts`) has a recipe the handoff's engine does not: `over(el, from, to)`, `translateY(from → to)` over `--dur-base` with `--spring-snappy`. It moves a dragged row's neighbours and the dashed slot (R20), which the prototype moves with a stylesheet transition of the same timing; the slot shows and hides without a fade. A drag (`app/composables/use-reorder.ts`) opens a slot only inside the row's Group, so a row carried past the Group's edge lands at that edge: there is no revert for another Group and neither "Won Challenges stay in the Won group." nor "Pinned Challenges stay on top. Unpin to move it." is shown. R22's revert plays only when the save fails, with the toast "Couldn’t save the new order. It’s back where it was." In frame 07 the grips of the rows that are not held are out of sight: a grip (`app/components/ui/drag-handle.vue`) shows when its row is hovered or holds the focus, while it is dragged, and always on a device that cannot hover; the prototype draws every grip at 55%. This is an engine change and a component change, not a token block.

**Why.** Every animation is a recipe of the engine, so Reduce motion and the Responsive tier switch it off in one place (ADR-0003, `CODING_STANDARDS.md` § Motion). The Group rule, the cut messages and the grip's showing are #181's and #326's decisions, as spec #406 and #421 state them.

**What the handoff needs to take it in.** `over` in `reference/motion/winnies-motion.js` and R20 in `04-motion-and-sound.md` naming it; R22's trigger as a failed save only, with its toast, and the two Group messages gone from `03-components.md` and `06-copy.md`; frame 07 with the grip on the held row only. Then this entry goes.

## 2026-12-03 · #422 · A press elsewhere puts a row picked up with the keyboard back

**What changed.** A row picked up with the keyboard (`app/composables/use-reorder.ts`) goes back where it started when the focus leaves its grip by anything but Tab, such as a press elsewhere on the page, with Escape's sentence "Reorder cancelled. {game} is back at position {p}." and nothing saved. The prototype's grip ignores a blur (WorkspaceP6.dc.html `onGripBlur`), so its row stays picked up. Tab drops the row and saves it, as the prototype's `gripKey` does. At a Group's edge the row shakes and the edge is announced, as the prototype's `kMove` does, where #422 says the edge is only announced. This is a component change, not a token block.

**Why.** A row left picked up while the focus is elsewhere would take the next Space or arrow on its grip as a move nobody meant; a press elsewhere is a change of mind, as Escape is, so it saves nothing (review of spec #406). The shake is the kit's sign for a step that cannot happen, as at a Counter's ends (#417).

**What the handoff needs to take it in.** The keyboard reorder in `07-accessibility.md` and WorkspaceP6.dc.html with focus leaving the grip, other than by Tab, as a cancel. Then this entry goes.

## 2026-12-03 · #427, #430 · On touch a cut line has no tooltip

**What changed.** A game or Variant cut with an ellipsis (`app/components/challenge/clipped-text.vue`) shows its whole text in R10's tooltip on a mouse's hover and on a keyboard's focus only. A tap brings up none: the press that focuses the line hides the bubble (`app/components/ui/tooltip.vue`), so on a phone the whole text is read in the edit card, which a tap on the game or the menu's Edit opens. R10 and spec story 58 bring the tooltip up on focus, which a tap also gives. This is a component change, not a token block.

**Why.** Touch never hovers, and a press hides every tooltip of the kit, so a bubble does not sit on the menu or card that the same press opens (#430). The edit card already holds the whole text (`03-components.md` `challenge-row`, long content).

**What the handoff needs to take it in.** R10 in `04-motion-and-sound.md` and the long content of `03-components.md` `challenge-row` saying that on touch the edit card, not the tooltip, shows the whole text. Then this entry goes.

## 2026-12-03 · #435 · The Shared View's rows wrap to two lines and have no Idle word

**What changed.** From 640px up, on the Shared View's rows (`app/components/shared/shared-challenge-row.vue`) the game and the Variant each wrap to two lines and are then cut with an ellipsis, with no tooltip. SharedView.dc.html keeps each on one line with an ellipsis, and no frame draws a wrapped row. An open row, never started or paused, shows no word in the state column, where the prototype's rows show an "Idle" pill with `pause`; running and Won rows keep their "Running" and "Won" pills, and Pinned keeps its pin and word beside the game. This is a component change, not a token block.

**Why.** Spec #432 decided the wrapping: a Viewer has no edit card and the Broadcast Dialect no tooltip, so two lines are where nearly all of a long text is read. "Idle" is not a glossary word (it blurs Not started and Paused, `GLOSSARY.md`), and the Workspace's row (`challengeRowLook`) has no word for an open Challenge either.

**What the handoff needs to take it in.** `03-components.md` `challenge-row`, variant broadcast, and SharedView.dc.html's rows with the game and the Variant on up to two lines each, then the ellipsis, and with no word for an open row. Then this entry goes.

## 2026-12-03 · #447 · The Overlay with no Challenges

**What changed.** The Overlay's corner card of a Winnie with no Challenges (`app/components/overlay/overlay-card.vue`) is the normal card: the Winnie's name, the "0 / 0 won" pill, the Total Timer at 00:00, and one muted line, "No Challenges yet", in the display face at 22px, centred in the height of one row (`--overlay-row-h`), where the rows go. No page dots. The handoff draws no such state: `01-screen-index.md` § Overlay has frames 18a to 18i, all with Challenges. This is a component change, not a token block.

**Why.** #185 settled the state with no frame ("The normal card: Winnie name, Total `00:00`, and one muted line 'No Challenges yet' where the rows go. It never goes transparent."), and spec #432 lists it among the own builds made from existing tokens and components.

**What the handoff needs to take it in.** A frame of the Overlay with no Challenges in `01-screen-index.md` § Overlay and on `Overlay.dc.html`, with the empty line's size, colour and place, and the state in `03-components.md` `overlay-card`. Then this entry goes.

## 2026-12-03 · #437 · The freshness line's thresholds, its neutral disc and its Reconnecting spinner

**What changed.** The Shared View's freshness line (`app/components/shared/shared-freshness-line.vue`, `app/utils/freshness-line.ts`) reads "Updated just now" under 10 s, "Updated {n}s ago" from 10 s and turns stale (the Butter disc with `schedule`, T10's pop) from 30 s, counting in minutes as "Updated {m}m ago" from 60 s. SharedView.dc.html switches at 5 s and 20 s and writes "Updated {m} min ago". From 10 s to 29 s the disc is neutral: `sensors` on the sunken surface with the border's inset ring, a disc no frame draws. While Reconnecting the disc spins `progress_activity` on the Mist disc, where the prototype draws `cloud_off`. The icon is `UiIcon`'s `lg` size, 28px, where the prototype draws 26px. The line is no live region: the prototype makes it `role="status"`. This is a component change, not a token block.

**Why.** The thresholds, the minute format, the neutral disc and the spinner are #173's and spec #432's. A screen reader never hears the seconds or the stale state, and Reconnecting and Back live are announced by the banner (#173, #441). `UiIcon` has no 26px size.

**What the handoff needs to take it in.** SharedView.dc.html's freshness bar and `03-components.md` `freshness-line` with the 10 s, 30 s and 60 s thresholds, "Updated {m}m ago", a neutral disc from 10 s, a spinner for Reconnecting, a 28px icon and no live region. Then this entry goes.

## 2026-12-03 · #441 · The reconnect banner's last update, its Retry now and its live region

**What changed.** The Shared View's banner over the header (`app/components/shared/shared-reconnect-banner.vue`, `app/utils/reconnect-banner.ts`) shows "Last update {m:ss} ago" after "Reconnecting…", with a small dot before it, as the Workspace's offline banner shows its last save. SharedView.dc.html's banner draws only "Reconnecting…" and Retry now, and puts the time in the freshness line. Retry now is `UiButton` at `sm`, 38px tall, where the prototype draws a 36px button; the pill keeps the prototype's 48px height. The banner is no live region (the prototype makes it `role="status"`): the page's one polite region says "Reconnecting…" and "Back live." once each. On a narrow page the banner wraps instead of running off the screen. This is a component change, not a token block.

**Why.** `03-components.md` `reconnect-banner` and #173 put "Last update 0:42 ago" in the banner, and #441 asks for it there. A text button is `UiButton` (`CODING_STANDARDS.md` § Design), whose small size is 38px. A status around a line that counts every second would speak each second (#173: never the seconds counter).

**What the handoff needs to take it in.** SharedView.dc.html's `data-rbanner` with "Last update {m:ss} ago" and its dot, a 38px Retry now, no `role="status"`, and its wrapping at 390px, and frame 17e drawn with them. Then this entry goes.

## 2026-12-03 · #440 · Frame 17i's Complete card names no Owner, and C05's gold ring lives in the summary

**What changed.** The Shared View's Complete card (`app/components/shared/shared-complete.vue`) says "8 Challenges Won. The Total Timer stopped at 14:31:57." (`sharedCompleteLine` in `app/utils/shared-view.ts`) where frame 17i and `SharedView.dc.html`'s `completeLine` say "kittyspeedruns won all 8 Challenges. The Total Timer stopped at 14:32:07.". C05's gold ring is a hidden layer of the summary card (`app/components/shared/shared-summary.vue`, `data-complete-ring`) that `m.highlight` shows and fades, where the prototype adds the ring with `heroHl` for 3 s. This is a component change, not a token block.

**Why.** No public surface names the Owner in 1.0 (#184), and #187 gives the card no line of its own. The ring is drawn the same with either; a layer that is always there keeps the server's render the reduced-motion end state ("Banner + 100%", C05) without a timer to take it away.

**What the handoff needs to take it in.** Frame 17i and the `completeLine` of `SharedView.dc.html` without the Owner, with the line's wording, and `06-copy.md` section C with it as a `sv.complete` string. Then this entry goes.

## 2026-12-03 · #442 · Copy link sits in the header, and the link shows only when the clipboard refuses

**What changed.** The Shared View's Copy link (`app/components/shared/shared-copy-link.vue`) is a button in the header, between "View only" and the theme control, where frames 17f and 17g draw it at the end of the freshness bar beside a field that always shows the Share Link. The field is not drawn at rest: it appears beside the button only when the clipboard refuses, selected and ringed with the focus colour, with the sticky error toast. The button is `UiButton` at its `md` size (50px) in the Pink primary, Matcha with a check while it reads "Copied!". Under 640px wide it shows only its icon, and its label stays its accessible name. This is a component change, not a token block.

**Why.** Spec #432 and #442 put Copy link in the header ("The header holds the wordmark, the "View only" marker, Copy link and R3a's theme popover"), where a permanent field for the link would not fit a phone's header.

**What the handoff needs to take it in.** Frames 17b to 17g and `SharedView.dc.html` with Copy link in the header and the freshness bar without the link field and the button, and frame 17g with the field showing beside the button in the header. Then this entry goes.

## 2026-12-03 · #449 · The WON! stamp's second line, its silence and its queue

**What changed.** The Overlay's WON! stamp (`app/components/overlay/overlay-won-stamp.vue`) reads "WON · {game}" under "WON!", where OverlayFrame.dc.html and frame 18d draw the game alone. It is no live region: the prototype's is a `status`. Its time is one for every motion setting (`app/utils/overlay-paging.ts`): 2.7 s, then the exit, where the prototype holds it 2.2 s under reduced motion. Several Wons play one after another, which the prototype has no case for: a Won that waits for its stamp keeps its open row and is not yet counted in the pill, and between two stamps the card waits 1.33 s for the first row's travel to the Won Group. Before a stamp on another page the card waits 1.32 s for the flip, also under reduced motion, where the prototype waits for the flip's own animations. This is a component change, not a token block.

**Why.** `06-copy.md` (`ov.won`), B05's reduced end state and #449 word the line "WON · {game}". The Overlay announces nothing (spec #432). The queue is #174's, and its timings sit in the paging's pure state function, which knows no motion setting and no animation (spec #432, "Overlay").

**What the handoff needs to take it in.** Frame 18d and OverlayFrame.dc.html's stamp with "WON · {game}" and no `status`; `03-components.md` `won-stamp` and B05 in `04-motion-and-sound.md` with the queue: a waiting Won's row open and uncounted, one stamp time for every motion setting, and the waits for the flip and for the row's travel. Then this entry goes.

## 2026-12-03 · #451 · The Overlay's offline chip is the kit's Offline pill, and its Gone card is no live region

**What changed.** While Reconnecting, the Overlay's card (`app/components/overlay/overlay-offline-chip.vue`) shows the kit's `offline` state pill between the Winnie's name and the won-count pill: `cloud_off` and "Offline" on Mist, 34px high, popping in with `m.pop`. The handoff names a `cloud_off` chip in the header (B02, 03-components.md `overlay-card`, "reconnecting chip") but draws it in no frame, so its size, word and place are not given. The Gone card of frame 18h (`app/components/overlay/overlay-gone.vue`) is a region named by its heading, not the prototype's `role="status"`, and "(anymore)." waves again every 5 s on the surface's clock. This is a component change, not a token block.

**Why.** #173 and spec #432 ask for the `cloud_off` chip only; the kit's state pill is the chip the app already has for Offline, with its word, so the state does not read by colour alone (07-accessibility.md). The Overlay announces nothing (spec #432), and time on a surface comes from its clock (`CODING_STANDARDS.md` § Motion).

**What the handoff needs to take it in.** A frame of the Overlay while Reconnecting with the chip drawn, in `01-screen-index.md` § Overlay and on `Overlay.dc.html`, and frame 18h's Gone panel without `role="status"`. Then this entry goes.

## 2026-12-03 · #436 · The Shared View's empty state shows a Ready Face

**What changed.** The Shared View's empty state (`app/components/shared/shared-empty.vue`) draws the Face in the Ready Mood, 80px, where frame 17h and `SharedView.dc.html`'s `noCh` section draw the ClayFace mood `new`. The app's Face has no `new` Mood (`FaceMood`), and the Workspace's empty Challenge list (frame 03) shows Ready the same way. The card, the bob and the jelly after 500 ms follow the prototype. This is a component change, not a token block.

**Why.** The Moods of the Face are the six Fatigue stages, Ready, Snooze, the three Won Moods and Party (#408); a `new` Mood is none of them, and Ready is the Mood of a Challenge that has not started, which is what an empty Winnie is the nearest to.

**What the handoff needs to take it in.** Frame 17h and `SharedView.dc.html`'s `noCh` section with the ClayFace mood `ready` where they have `new`, or `new` added to the Face's Moods in `03-components.md` `face-disc`. Then this entry goes.

## 2026-12-03 · #450 · The Overlay's Complete banner has a second line, and its calm entrance has no cannon

**What changed.** The Overlay's Complete banner (`app/components/overlay/overlay-complete-banner.vue`) reads "Every Challenge Won · {won} / {n} won" under "Complete!", where frames 18e and 18f and OverlayFrame.dc.html's corner banner draw "Complete!" alone, 100px high. The line takes the type of the prototype's sidebar banner (the body face, 19px, weight 800), and the banner grows to two lines. It is no live region: the prototype's is a `status`. Under reduced motion the entrance (C03) fades the banner in and plays nothing else, where C03's calm variant also fires one small cannon. The gloss sweep (A05) runs on the card only while it is Complete, where the prototype runs it on every card. This is a component change, not a token block.

**Why.** #184 § 5 and spec #432 (story 99) put the line in the resting Complete. The Overlay announces nothing (spec #432). Reduced motion makes no particles on any surface (ADR-0003), and #450 lists the sweep among the Complete's sustained loops (C04).

**What the handoff needs to take it in.** Frames 18e and 18f and OverlayFrame.dc.html's corner banner with the line and no `status`; C03's reduced end state in `04-motion-and-sound.md` with the banner fading in and no cannon; the card's gloss only on Complete. Then this entry goes.

## 2026-12-03 · #432 · Loading while the first snapshot cannot be fetched

**What changed.** A first load that fails with anything but a 404 leaves the Shared View and the Overlay without a snapshot while the poll retries (`app/utils/shared-poll.ts`). The Shared View shows frame 17a's Loading (`app/components/shared/shared-loading.vue`), and once the poll is Reconnecting the banner of frame 17e over it without "Last update {m:ss} ago" (`reconnectBanner`), and the freshness line with "Reconnecting…" over 17a's "Fetching the latest." (`freshnessLoading`); the skeleton is not desaturated. The Overlay shows frame 18a's skeleton, and once the poll is Reconnecting the offline chip in the skeleton's header, before the pill's block (`app/components/overlay/overlay-card.vue`). The first good answer shows the Winnie at once, on the Shared View under the Back live banner. No frame draws either state. This is a component change, not a token block.

**Why.** Spec #432 makes every failure that is not a 404 the poll's to retry, keeps Gone for a deleted or unknown Share Link, and lets neither surface show an error page (stories 54 and 108). Without a snapshot there is no last update to name and no content to mute, so the Reconnecting signs keep only what still holds. Every word is one a frame already has.

**What the handoff needs to take it in.** A frame of the Shared View's Loading under the Reconnecting banner, and one of the Overlay's skeleton with the chip, or other ones the code then follows. Then this entry goes.

## 2026-12-03 · #454 · The Shared View's change highlight has a Reset chip

**What changed.** A Challenge Timer the Owner set back to zero gets the gold ring and a "Reset" chip on the Shared View (`app/utils/snapshot-comparison.ts`, `app/utils/change-highlight.ts`), also in the catch-up after Back live. The chip order of spec #432 ("Won" or "Open"; the count; "Started" or "Paused") becomes "Won" or "Open"; the count; "Reset"; "Started" or "Paused", and a reset stands for the timer's change: a running timer that was reset shows "Reset" and no "Paused", and one reset and started again between two polls shows "Reset" and no "Started". This is a component change, not a token block.

**Why.** Spec #456 (user stories 26 and 27): a reset read as "Paused", or not at all for a paused timer, though the timer went back to 00:00.

**What the handoff needs to take it in.** "Reset" among B01's chips in frame 17c, `01-screen-index.md`, `03-components.md` and `06-copy.md`'s `sv.update.chips`, with the chip order above. Then this entry goes.

## 2026-12-03 · #458 · The Landing's nav, hero and footer without Twitch, Beta or the desktop-only line

**What changed.** The Landing at `/` (`app/components/landing/`) differs from frame 19a and `LandingPage.dc.html` in these places. The hero has no Sign in with Twitch "Soon" button, which amends #170, where the disabled button was kept; the final call loses it too. The hero has no "Now in beta · free while it lasts" badge and no "Desktop only for now. Phones, we see you." line. The nav holds the 40px wordmark, the theme popover with Reduce motion and Sign in with Discord: none of the prototype's section links (How it works, Example run, For streamers, Changelog), no Beta chip, and the theme popover in place of the prototype's three-way switch. The nav's button reads "Sign in with Discord" and "Redirecting to Discord…", not the short "Sign in" and "Redirecting…". The footer is the kit's footer (`app-footer.vue`) with the 32px wordmark before its links: Imprint, Privacy Policy, Changelog, GitHub, and "winnies v{version}" with nothing after it. The buttons are the kit's `UiButton` sizes (`md` 50px in the nav, `lg` 62px in the hero) where the prototype draws 54px and 68px. This is a component change, not a token block.

**Why.** Spec #456: no Twitch button, so nothing promises a sign-in that does not exist; no copy says "free", "beta" or "soon" (`CODING_STANDARDS.md` § Copy); the page has a phone floor, so no line calls it desktop only; the nav is the wordmark, the theme popover and Sign in with Discord. The theme popover is the one every surface's nav already has (#397). The full button label is the name the e2e tests and a screen reader find in the nav and the hero alike.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` without the Twitch button, the badge, the desktop-only line, the section links and the Beta chip, with the theme popover in the nav and the footer line ending after the version. Then this entry goes.

## 2026-12-03 · #461 · The Landing's How it works, Made for going live and final call without the copy of the demo, the cap and Twitch

**What changed.** The three sections (`app/components/landing/landing-how-it-works.vue`, `landing-going-live.vue`, `landing-final-call.vue`) differ from frame 19a and `LandingPage.dc.html` in these places. How it works: "A named list of up to 50 Challenges" reads "A named list of Challenges", and "+ 5 more Challenges · room for 50" reads "+ 5 more Challenges"; the Winnie picture's rows say "Running" and "Won" and an open row has no word, where the prototype's third word is "Idle" (deviation #435). The Challenge's picture is the kit's `UiFace`, `UiCounter` and `UiWinToggle` with a local state, so its Counter and Won toggle work and store nothing; the prototype drew its own. Made for going live: the lead line reads "Two links. One for chat, one for OBS." (no "both free"); the Shared View's picture has no Copy link button and no "Updated 5s ago" line, its address bar reads `winnies.christried.me/shared/` and one made-up UUID cut short with an ellipsis (#191), and it is a still with its own compact rows, not the live board; the Overlay card has no link field and no "Copy Overlay link" button; its chips drop "Calm preset for chill streams", which is not in 1.0 (#184); the first chip, Transparent, takes the `contrast` icon where the prototype draws `layers`, which the handoff's icon files do not hold. The final call has no Sign in with Twitch "Soon" button and no "Free during beta. Up to 10 new Winnies a day…" line (#187, spec #456); its button is `SignInButton` at `lg`, 62px, where the prototype draws 68px. Five icons the handoff ships (`sports_esports`, `format_list_numbered`, `menu_book`, `videocam`, `view_carousel`) join `app/assets/icons/`.

**Why.** Spec #456 and #461: no copy says "free", "beta" or "soon" and none names the daily cap or the 50 Challenges (#187, #189, #191); nothing on the Landing copies a link, so nobody pastes a demo link into a real OBS; the Landing's example of a Winnie must use the glossary's words.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the copy above, without the two Copy buttons, the link field, the Twitch button and the daily-cap line, with the Shared View's address as the site's, and with an icon for the Overlay's Transparent chip among the handoff's icon files. Then this entry goes.

## 2026-12-03 · #465 · The Changelog's header and narrow widths

**What changed.** The Changelog's header (`app/components/changelog/changelog-nav.vue`) is the Landing's Showcase pill with the 40px wordmark and no version badge, the theme popover with Reduce motion, and Sign in with Discord, or one "Open Workspace" for a signed-in Owner (#190). Frame CL-a's header has a "Beta" badge, the links Changelog and GitHub, and three theme radios: the badge goes because no page says "beta", the two links are the footer's, and the theme control is the one the Workspace's nav has (#397). Under 1024px the rail sits above the cards in one column; no frame draws that width (spec #456 gives the Changelog the 390px floor only, which #466 logs). This is a component change, not a token block.

**Why.** Spec #456 and #190 name what the header holds; CL-a was drawn before both. The narrow widths keep the page from scrolling sideways.

**What the handoff needs to take it in.** CL-a with this header and without "Beta", and a Changelog at 390px. Then this entry goes.

## 2026-12-03 · #459 · The hero's chips glide toward the pointer, and the nudge takes the prototype's timing

**What changed.** Where `04-motion-and-sound.md` and `LandingPage.dc.html` disagree about the hero's motion, the code picks one (`app/utils/motion/engine.ts`, `app/components/landing/`). S04: the chips glide toward the pointer, as the table, frame 19e and the ticket say; the prototype's `heroMove()` moved them away from it. The glide is the prototype's 36px per unit of depth (depths 1.3, 1.8, 0.9, 1.5, 2.2), not the table's ".02–.08", and a recipe of the prototype's transition timing (`--dur-land`, `--ease-out`) rather than a stylesheet transition. Winniebert's own glide (the prototype's depth 0.5) is not part of S04's five chips and is left out. S05: the wiggle is the prototype's `nudge()`, 900ms with −4°, 4°, −3°, 2° and a slight scale, on `--ease-in-out`, not the table's 600ms with −4°, 4°, −2°; it also skips a focused button, as the ticket asks. The chips bob on a wrapper, so a tilted chip keeps its tilt while it bobs, where the prototype's loop replaced it. This is a component change, not a token block.

**Why.** The ticket and the table name the direction; for the numbers the prototype is the one that runs, and the table's depths name no unit.

**What the handoff needs to take it in.** One set of S04 and S05 values in `04-motion-and-sound.md` and `LandingPage.dc.html`. Then this entry goes.

## 2026-12-03 · #460 · The Landing's video frame has one control and no chip, scrubber or Mute

**What changed.** The Landing's video frame (`app/components/landing/landing-video-frame.vue`) differs from frame 19c in these places. The clip is silent (#193), so the frame has no Mute button, no status chip ("Playing · muted", "Paused · reduced motion") and no scrubber; its one control is Play and Pause, named "Pause video" while it plays and "Play video" while it does not. The disc is the kit's 52px `UiIconButton` in the primary colour inside a 4px keyline ring, where 19c draws a 64px disc with the keyline as a shadow. The bezel has the clay's grain but not the gloss sweep that runs across it in the prototype. The `<video>` has no `autoplay` attribute: the sources join it after the first paint, and a script starts it unless motion is reduced (the switch or the browser's own setting). This is a component change, not a token block.

**Why.** Spec #456: the clip is silent, so a mute control, a chip and a scrubber would control nothing, and one control is the least that WCAG 2.2.2 asks of a clip that plays longer than five seconds. The 52px disc is the size the kit's icon button has; the larger one was not drawn anywhere else. The gloss sweep is an ambient loop that no ticket of the spec builds.

**What the handoff needs to take it in.** Frame 19c's `videoSpec` Controls and Reduced motion rows with the single Play and Pause control and no chip, scrubber or Mute, and the kit's icon button for the disc. Then this entry goes.

## 2026-12-03 · #462 · The Landing's example run is drawn by the real components

**What changed.** The example run of frame 19a (`app/components/landing/landing-example-run.vue`) differs from `LandingPage.dc.html` in these places. Its three parts are the app's own components, each under its own Dialect (`<DialectPart>`), where the prototype draws look-alikes in Showcase: the Workspace card is the Workspace's summary over its Challenge rows, one under the other at up to 1080px, not the prototype's one card of 420px beside the rows; the Overlay part is the Overlay's corner card with its own stamp and banner; the Shared View part is the Shared View's summary and rows. The Shared View frame, which the prototype has in "Made for going live" only, is also the example's third part, under the stage, there as the live board where "Made for going live" keeps a still (#461). The address bar reads `winnies.christried.me/s/kitty-vs-the-world-x7k2qp`, the sample Winnie's real Share Link (ADR 0009, #610) with a made-up code, not `winnies.app/shared/k1tty-vs-world`. The Shared View frame has no Copy link button, no "View only" pill and no freshness line; the Overlay has no link field and no "Copy Overlay link"; neither demo toast exists (#191). The stage's chip reads "Live", without an Owner's name (#184). The stage's four notes beside it are not built: the stage stands alone, centred. The pitch reads "A Winnie playing itself.", without "real" (#191). A Counter in the script counts in steps of the clock, and its last step reaches the Target, which wins the Challenge by the Counter's own rule, where the prototype counts in its own timer and wins in a step of its own. Autoplay is the kit's switch in a pill with its word. The run plays from the page's load, not from the moment the section scrolls into view. To make room for a part's own Dialect, `app/assets/css/dialect-parts.css` gives an element with a Dialect other than Showcase the root's value of every token a Showcase block redeclares, and the `showcase:` variant stops at such an element (`main.css`); the token file itself is unchanged.

**Why.** Spec #456: the example's parts are the real components fed with one state, each under its own Dialect, so the Landing shows what a Streamer gets and cannot drift from it. #191: no copyable demo link, the real domain, no "real". #184: no public surface names an Owner. The stage's notes name features in words that "Made for going live" (#461) already carries, and one of their icons (`layers`) is not among the handoff's cuts.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the example drawn from the three surfaces' own frames (04, 18b, 17b) in their Dialects, the Shared View frame in the example's section, the address, the chip and the pitch as above, and without the copy buttons, the link field, the toasts and the stage's notes, or with notes the code then follows. Then this entry goes.

## 2026-12-04 · #470 · The Landing's Preview Card has no right column

**What changed.** The Landing's Preview Card (`app/components/OgImage/landing-card.takumi.vue`, prerendered to `/_og/s/c_LandingCard.png`) differs from frame 19d (`19d-og-landing-light.jpg`) and `OGCard.dc.html`'s `landing` variant in these places. It draws only the left column: the 128px wordmark, "Challenge runs, but make it a party." and the chip with the site's address. The template's right column, the mock Winnie card with its "WON!" chip and the mochi Winniebert, is left out, so the card's right half is the empty pink ground. The second line, "Free for streamers", is gone, and the chip reads `winnies.christried.me`. Only the light card exists. The card is derived in code from the template with the tokens' values written out, since the renderer (Takumi) reads no custom property and no stylesheet. This is a component change, not a token block.

**Why.** #189 and ticket #470 name what the card holds: the wordmark, the line and the chip with the site's address, no second line, light only. No copy says "free" (`CODING_STANDARDS.md` § Copy). The right column is not among what the ticket lists, and its mock card would show a Winnie that does not exist.

**What the handoff needs to take it in.** Frame 19d's Landing card with the left column only and the address chip, or a right column the code then draws. Then this entry goes.

## 2026-12-04 · #468 · On the Changelog Winniebert rests in Ready, not in Cheer

**What changed.** Frame CL-a draws the Changelog's Winniebert in the Cheer face ("Yay"). As the button "Boop Winniebert" (`app/components/ui/winniebert-button.vue`, placed in `app/components/changelog/changelog-hero.vue`) he rests in Ready, and a boop shows Cheer for `--dur-cheer`, then Ready again. Under reduced motion, where the token reads 0ms, the face holds Cheer for the handoff's 1800ms. This is a component change, not a token block.

**Why.** Spec #456, S02: under reduced motion the face change is a boop's only answer. Resting in Cheer, a boop to Cheer and back would show nothing there.

**What the handoff needs to take it in.** CL-a with Winniebert in Ready, or S02 naming a face for a boop on a Winniebert that rests in Cheer. Then this entry goes.

## 2026-12-04 · #463 · Taking the wheel in the example run: one line, no toast, and the card's toggles only

**What changed.** Where a visitor takes over the Landing's example run (`app/components/landing/landing-example-run.vue`), the code differs from `LandingPage.dc.html` in these places. With Autoplay off the line beside the switch reads "You’re driving now. Autoplay is off until you flip it back on.", whatever switched it off; the prototype shows that sentence as a toast and the line as "You’re driving. Everything in this Winnie is clickable.". The line is plain text, not the prototype's `role="status"`. Replay demo is the kit's secondary button with `restart_alt`, where the prototype draws a 52px button of its own in the display font. In the Workspace card only the toggles are controls: a Challenge's play and Won toggles, its Counter, and Start or Pause Winnie; the name is a plain heading with no rename, and the rows have no grip and no edit card (`togglesOnly` on `WinnieSummary` and `ChallengeRow`); the empty grip column stays. Start Winnie starts again what Pause Winnie stopped, as the Workspace does, and where Pause Winnie stopped nothing it starts the first open Challenge, as the prototype's `onTotal` does. This is a component change, not a token block.

**Why.** Spec #456: the line is the sentence the spec names, and the Landing has no live region and no toast for the example. The other controls of the real components lead to edit cards and reordering that the example does not keep. The example's Total Timer runs only while a Challenge runs, so a Start Winnie must start one.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the line above and no toast, Replay demo as the kit's button, and the card's controls as listed. Then this entry goes.

## 2026-12-04 · #466 · The Changelog's rail, its links to a release and the 390px floor

**What changed.** The rail and the release cards (`app/components/changelog/changelog-rail.vue`, `changelog-release.vue`, `changelog-copy-link.vue`) differ from frame CL-a and `ChangelogPage.dc.html` in these places. A rail entry is a link to the section's anchor (`#0.9.0`, `#whats-next`), where the prototype draws buttons that scroll by script, so the page's address names the release and a press scrolls to it with no gold highlight ring and no jelly on the card it lands on; since #571 the scroll is smooth, as the prototype's, and at once under Reduce motion (it was at once before). The current mark follows the section whose top has passed 30% of the window's height, or the last one once the page is scrolled to its end, where the prototype watches a band from 25 to 35%. A release card's copy link is the kit's 52px round icon button, not the prototype's 54px disc, and it behaves as the Shared View's Copy link does: "Copied!" in place for 2s with the check and Matcha, with six sparks and no toast, where the prototype toasts "Link to {version} copied. Go forth and spread the news." and bursts ten; a clipboard that refuses shows the link selected and ringed on a line of its own under the card's heading, with the Shared View's sticky error toast. The version's wave plays at most once in 900ms, as in the prototype. Below 1024px the rail is not sticky and sits above the cards as a list of the same links, at every width down to 390px; below 640px a release's version is 48px, not 64px. Below 768px Winniebert, the button "Boop Winniebert", stands centred under the hero's text at 230px, so the boop stays reachable on a phone. This is a component change, not a token block.

**Why.** Spec #456 and ticket #466: the copy link has the Shared View's "Copied!" and clipboard-failure behaviour, and the rail is not sticky at the 390px floor and sits above the list as a plain list of links, an own build with no frame. A link is what a list of places on a page is, and it keeps the address that a copied link opens. At 390px every action stays reachable, Boop Winniebert included, and a 64px version beside the copy link would scroll the page sideways.

**What the handoff needs to take it in.** CL-a and `ChangelogPage.dc.html` with links in the rail, the copy link's behaviour and look as above and no copy toast, and a Changelog at 390px with the rail above the cards, Winniebert under the hero's text and the 48px version. Then this entry goes.

## 2026-12-04 · #464 · The Landing at 390px: an own build with no frame

**What changed.** The handoff draws the Landing at 1440px only (frames 19a to 19c, 19e); below 640px the code lays it out on its own, with Tailwind's `max-sm:` and `max-lg:` variants and no new token. At 390px the Showcase layout keeps 12px at the sides (`app/layouts/showcase.vue`) and the sections drop their own side padding. The nav keeps the wordmark, the theme popover and Sign in on one line: the wordmark is drawn at 70% (28px) and Sign in reads "Sign in", its name staying "Sign in with Discord" (`compact` on `SignInButton`). Below 1024px the hero stacks the art column under the text; at 390px the 136px wordmark is drawn at 60% (about 82px), the headline at 32px and the pitch at 18px, and the art column, Winniebert with his five chips, is scaled down as one picture to 60% (Winniebert about 192px). The section headings are 40px and their lead lines 18px. How it works and Made for going live stack their two cards below 1024px; on a phone the cards have 20px of padding, their legends one column, and How it works' Challenge picture wraps into two lines: the Face, the game and the Challenge Timer, then the Counter and the Won toggle. The Shared View still in Made for going live puts its Total Timer under the name and drops the rows' Counter chips. The video frame's bezel is 10px and the well's radius 26px, and its Play and Pause control sits 12px from the well's corner. In the example run the Total Timers of the Workspace card and the Shared View are 46px high digits in a 76px well, not 66px in 100px. The final call's line of Faces is drawn at 42%. This is a component change, not a token block.

**Why.** Spec #456: the Landing works at 390px with no sideways scroll and every action reachable; it is an own build with no frame, logged here. The wordmark, Winniebert, the chips and the line of Faces are pictures, so they scale as one; the controls keep their sizes, so they stay as easy to tap. The sample's Total Timer runs for hours, and eight digits at 66px are wider than a phone.

**What the handoff needs to take it in.** Phone frames of the Landing at 390px, the nav, the hero, both card sections, the video frame, the example run and the final call, which the code then follows. Then this entry goes.

## 2026-12-04 · #471 · The Shared View's Preview Card has no timer, chip, Owner or running pip

**What changed.** The Shared View's Preview Card (`app/components/OgImage/shared-card.takumi.vue`, rendered on request) differs from frame 19d (`19d-og-winnie-*.jpg`) and `OGCard.dc.html`'s `winnie` variant in these places. The Total Timer well is left out, so the pips, the bar and the count take the card's full width. The state chip ("Live now · watch along", "Paused · watch along", "Complete") is left out and its slot beside the wordmark stays empty. The Owner line with its initial avatar is left out. The pip of the running Challenge (the pink pip with the timer icon) is drawn as an open pip: a pip is won or open. The count reads "N / M won" without the template's "· N%". A Winnie with no Challenges shows "No Challenges yet" where the pips, the bar and the count go. The card's grain texture is not drawn. Only the light card exists. The name's two lines take the display font and, for characters it lacks, Noto Sans JP and Twemoji's colour emoji. The card is derived in code from the template with the tokens' values written out, since the renderer (Takumi) reads no custom property and no stylesheet. This is a component change, not a token block.

**Why.** #189: a card is a snapshot cached by unfurlers for up to days, so nothing on it claims the present (the timer, the live chip, the running pip), and no public surface names an Owner (#184). Ticket #471 names the count as "N / M won" and the empty state's line. The grain is a texture the renderer does not take from the stylesheet. The fallback fonts are spec #456's: a name's emoji and CJK characters are never empty boxes.

Since #611 the card has the Total Timer's well again, as a still value, and more besides: the #611 entry below says how it differs now; what this entry says of the state chip, the Owner line, the running pip, the "· N%", the grain and the fonts still holds.

**What the handoff needs to take it in.** Frame 19d's Winnie card without the Total Timer, the state chip, the Owner line and the running pip, with "N / M won", a "No Challenges yet" state, and fallback fonts named for a name's characters the display font lacks. Then this entry goes.

## 2026-12-04 · #467 · The Changelog's failure state: no staged failure, a shorter line, no chip and no GitHub link

**What changed.** The Changelog's failure state (`app/components/changelog/changelog-failure.vue`, shown by `app/pages/changelog.vue`) differs from frame CL-b and `ChangelogPage.dc.html` in these places. Try again really loads again and does not fail once on purpose; each Try again that fails shows the line "Still nothing…" and shakes the card, where the prototype reads "Still nothing. Try once more, the second try is the lucky one.". The `CHANGELOG.md · 404 Not Found` chip and "Read the release notes on GitHub instead" are gone. Back to winnies carries `arrow_back`, as the app's 404 button does, not `home`, which the app does not ship. Try again's busy label is "Looking again…" with the kit's spinner. The card has no grain, fingerprint or gloss sweep. Below `sm` the "4 · Winniebert · 4" row is zoomed to 60 % and the heading is 40px, so the card holds a 390 px phone with no sideways scroll; an own build. This is a component change, not a token block.

**Why.** #190 and spec #456: no staged fail-once, so a promise that the next try works would be false; the release notes no longer live in one file or on GitHub. The icon set is the handoff's cuts the app ships (`app/utils/material-icons.ts`). The 390 px floor allows no sideways scroll, and at the handoff's 190px numerals the row is wider than the phone.

**What the handoff needs to take it in.** Frame CL-b without the chip and the GitHub link, with "Still nothing…" as its line, the button's icon and busy label as above, and its 390 px form. Then this entry goes.

## 2026-12-04 · #472 · The hero clip shows the app's example run, loops softly and has a JPEG poster

**What changed.** The clip in the Landing's video frame (`public/hero/hero.mp4`, `hero.webm`, `hero-poster.jpg`, made by `pnpm clip`) differs from frame 19c's `videoSpec` in these places. It shows the app, not a stream: the Landing's example run played by hand, as four shots of about five seconds each: the Workspace card (a Challenge is started and its Counter ticks), the Shared View at its Share Link, the Overlay over the handoff's busy gameplay stand-in with a WON! stamp, and the Workspace card again as the last Challenges are Won and the Winnie is Complete. There is no real gameplay, and Winniebert reacts where he lives, in the Workspace card, never over the gameplay (#193). "Share" is the Shared View: the Share menu is the signed-in Workspace's and the Landing's example has none (#191). Between two shots the picture dips to the page's colour, and at the end it dips out and back in to its first frame, a soft loop where 19c asks for a seamless one. The two videos are together under 6 MB, where 19c allows 6 MB each. The poster is the clip's first frame as a JPEG only, with no AVIF beside it: a `<video>` takes one poster. The clip is drawn in the light theme and serves the dark Landing too. Since #578 the clip is the Overlay alone over four game clips, with hard cuts and a hard loop: the four shots, the dips between them and the soft loop above are gone, and the size, the single poster and the light theme stand (the #578 entry). This is an asset and a script, not a token block.

**Why.** #193: the clip is about the app, nobody records gameplay, the stand-in is the only gameplay, Winniebert stays where he lives, and the loop closes by fading through the background. Spec #456: the clip is captured by a committed script from the built Landing, so it can be made again when the look changes, and its two files are together under 6 MB. The built Landing has no signed-in Workspace and no database, so the Share menu cannot be in a capture of it.

**What the handoff needs to take it in.** Frame 19c's `videoSpec` with the app's story in place of "real gameplay with Winniebert reacting", a soft loop, 6 MB for both files together and a single poster. Then this entry goes.

## 2026-12-04 · #489 · Play this myself!'s prompt names no Owner and lists only what a Copy carries

**What changed.** The prompt of frames 04b, 04f, 04g and 04h (`app/components/shared/play-myself-prompt.vue`) never names the source Owner: its subtitle reads "Copy “{Winnie name}”" and, once made, "Copied from “{Winnie name}”", where the prototype reads "… by kittyspeedruns" and "Copied from kittyspeedruns". "Comes with you" lists the Challenges, their order ("Exactly as they are here", for "Exactly as kittyspeedruns has it"), the Pins and the Counter Targets with the snapshot's real counts, leaves out a line whose count is 0, and words the Target's example with the first real Target ("Like 0 / {Target}"). "Starts fresh" lists every timer, the Counter counts and the Won states, without "Losses". The footnote is "The original never changes." alone, without "Notes come along too. Players and Discord stay with kittyspeedruns.". 04h has no Winniebert beside the name. The name's counter `n / 30` shows at any length, as the prototype draws it, where Create Winnie's shows only within 10 characters of the limit. The prompt is the kit's modal at 660px with a subtitle under the title (`UiModal`'s `wide` and `subtitle`); on a phone it is the sheet of frame 6a-04-phone (#672). This is a component change, not a token block.

**Why.** Spec #486: the Owner's Discord name stays off public surfaces (#184); a Copy carries no Losses, Notes or Players because they do not exist yet (#479, #480, #481). Winniebert never appears on the Shared View (`GLOSSARY.md`).

**What the handoff needs to take it in.** Frames 04b to 04h without the Owner's name, the trimmed lists and footnote, no Winniebert in 04h, Then this entry goes.

## 2026-12-04 · #491 · Play this myself!'s 04i waits a relative time, has a Challenge Quota variant, and no Copy says why

**What changed.** Frame 04i (`app/components/shared/play-myself-prompt.vue`) reads the Winnie Quota's refusal as Create Winnie and Duplicate word it: the server's "You can create 10 Winnies per day." in bold, then the relative "Try again in 3 h 12 min.", where the prototype reads "You’ve made 10 Winnies today, and copies count too." and "Come back after midnight and this button will be waiting. Or delete a Winnie you made today to free up a spot.". Its title is "That’s {limit} for today". The Challenge Quota, which no frame draws, gets the same box under the title "Not enough Challenges left today", with "You can add 200 Challenges per day." and "It has {n} Challenges, and you have {left} of today’s 200 left.". Both have "Go to my Workspace" (the plain Workspace in a new tab) and "Keep watching", which takes the focus. The prompt never shows the prototype's "{left} of 10 Winnies left today" help line, in 04h or anywhere. A Winnie deleted or emptied of its Challenges while the prompt was open, and a failed request, which no frame draws either, show the kit's error box (Delete Winnie's): for a Gone or emptied Winnie in place of the form, with "Keep watching" alone; for a failed request under the form, whose name stays and whose action reads "Try again". Each outcome is said in a live region inside the prompt. This is a component change, not a token block.

**Why.** Spec #486: the Quota counts a rolling 24 hours, so there is no midnight to wait for (hand-off Q4, settled as relative); the Quota speaks only when it refuses, and no endpoint tells the prompt how many are left before (out of scope). A Copy can be refused by either Quota (story 34), and a Winnie can go or empty while the prompt is open (stories 38 and 39).

**What the handoff needs to take it in.** Frame 04i with the relative wait and without "midnight", its Challenge Quota variant, no "{left} of 10 Winnies left today" line, and frames for a Gone or emptied Winnie and for a failed request with Try again. Then this entry goes.

## 2026-12-04 · #492 · Back from sign-in is a chip in the prompt, with no avatar in the Shared View's header

**What changed.** Frame 04e draws the signed-in Viewer twice: an avatar disc with their initial at the end of the Shared View's header ("Signed in as beanbag"), and the chip "Signed in as {name}. Picking up where you left off." in the prompt. The app shows the chip alone (`app/components/shared/play-myself-prompt.vue`), with the Viewer's own display name and their initial on its Ready disc; the header stays as it is for everyone, signed in or not. The chip shows only on the arrival from the sign-in the prompt started, not when the button opens the prompt later, and it has no pop: `04-motion-and-sound.md` names no moment for it. A display name too long for one line wraps inside the chip, where the prototype's chip is one line of 40px. Its Sign in with Discord is the kit's medium button (50px) where the prototype's is 60px: the large one's "Redirecting to Discord…" is wider than the card at 390px. 04c and 04d have no Owner's name in the subtitle, like the other frames (#489). A sign-in the server refuses to start, which no frame draws, is said under the prompt's Sign in with Discord as the kit's field message, "Couldn’t sign you in with Discord.", and the button starts it again: the app's toast for it would lie under the open prompt, out of reach. This is a component change, not a token block.

**Why.** Spec #486: an avatar, a menu or sign-out on the Shared View's header are out of scope, and the Shared View is a view-only page that looks the same to every Viewer. The chip already says which account the Copy goes into.

**What the handoff needs to take it in.** Frame 04e without the header's avatar, a chip that wraps a long name, and a frame for a sign-in that could not start. Then this entry goes.

## 2026-12-04 · #490 · 04h's celebration follows the motion notes, not the prototype's confetti

**What changed.** When the prompt reaches 04h (`app/components/shared/play-myself-prompt.vue`, recipe `m.copyReady` in `app/utils/motion/engine.ts`), the card jellies at half amplitude and C01's fountain bursts from "Open my Winnie" at the surface's particle count (28 on the Shared View), with C01's cue `won.yay` at 18 % of the jelly. The prototype's `playConfetti` (`SharedViewP6.dc.html`) instead bursts 36 pieces with a wider spread (380), cone 3 and gravity 140 from 04h's icon disc, and cues `play.done` (C10). The card's .5 amplitude is the prototype's, since the motion notes name none. This is a recipe, not a token block.

**Why.** Spec #486 and the ticket ask for the row "Play this myself! copy ready" of `04-motion-and-sound.md`'s Planned features: "Prompt card jelly + C01 fountain from the button (Shared View 28 particles)", cue `won.yay`. The two parts of the handoff disagree, and the motion notes are where a recipe's name and timing come from (`CODING_STANDARDS.md`).

**What the handoff needs to take it in.** One version of 04h's celebration in both the motion notes and the prototype, with the card's amplitude and a moment ID. Then this entry goes.

## 2026-12-05 · #499 · No state pills and no "created" on the Workspace and the Shared View

**What changed.** The Workspace's and the Shared View's Challenge rows draw no Pinned, Running or Won pill beside the game (`app/components/challenge/challenge-row.vue`, `app/components/shared/shared-challenge-row.vue`), and the Shared View's row loses its state column: its grid is Face · game and Variant · Counter · Challenge Timer. The Winnie summary and the Shared View's summary draw no Winnie state pill and no "created dd.mm.yy" (`app/components/winnie/winnie-summary.vue`, `app/components/shared/shared-summary.vue`). Neither Complete area draws the "Complete" pill (`app/components/winnie/winnie-complete-area.vue`, `app/components/shared/shared-complete.vue`). No state is lost to a screen reader: the Challenge Timer's and the Total Timer's spoken state say running, paused, won and Complete, the toggles' names say them on the Workspace, the Complete areas are named "Winnie Complete" with their heading, and a Pinned row carries a visually hidden "Pinned" after its game. `UiStatePill` keeps only its `offline` variant, for the Overlay's offline chip; the other eight variants, the loading spinner and the slot are gone. The public Shared View payload still carries the creation date. This is a component change, not a token block.

**Why.** Spec #494 (1.1.1, the review of 1.1.0): every state was said twice, by the Face, the timer, the colours and the toggles, and then by a pill. "created" is no longer needed on either summary.

**What the handoff needs to take it in.** Frames 04, 05, 06a, 10, 17b and 17i, the `challenge-row` and `winnie-summary` components and the `state-pill` component without the pills, the Shared View's row without its state column, and both summaries without "created". Then this entry goes.

## 2026-12-05 · #497 · The nav without version badge and Report an issue; the footer's Report an issue

**What changed.** The Workspace's nav (`app/components/app-nav.vue`, `app-wordmark.vue`) has no version badge beside the wordmark and no Report an issue, in all three of its forms. Its order is the wordmark, the picker, Create Winnie, Share, the theme control and the avatar (or Sign in with Discord). On a phone it is the one row of frame 04-phone (#673), which the hand-off now draws. The footer (`app-footer.vue`) reads Imprint, Privacy Policy, Changelog and Report an issue, a plain link to the new-issue page in a new tab without an icon, and the version at its right; it has no GitHub link. This is a component change, not a token block.

**Why.** Spec #494: the header holds only what an Owner acts on, and the footer's version is the one version marker.

**What the handoff needs to take it in.** The nav's desktop frames without the badge and Report an issue, and the footer with Report an issue in place of GitHub. Then this entry goes.

## 2026-12-05 · #502 · The Target field sits left of the Counter switch, takes room only while the Counter is on, and hugs its digits

**What changed.** In the add row (`app/components/challenge/challenge-add-row.vue`) the Target field comes before the Counter switch, where frame 03 puts it after. It is there only while the Counter is on (#629, #638, which reversed #502's held place): with the Counter off it takes no room and Game and Variant fill the row up to the switch, and switching the Counter on brings it in between Variant and the switch, taking its room from them, while the switch does not move either way. Its well is two digits wide, with one digit's room more for the caret, and grows with a longer number up to the four digits of the largest Target (`UiTextInput`'s `digits`), where the hand-off's is 180px, plus 8px of room a side, which is no padding, so the placeholder sits centred in the well. As it grows it takes more room from Game and Variant: it stays 12px from Variant and from the switch. Its placeholder reads "Target" in the body font at 11px, where the hand-off's reads "Target (optional)" in the well's display font, and is gone while the field has the focus. Its message may run past the narrow well, up to 16rem, under the switch and Add Challenge. The edit card's Target (`app/components/challenge/challenge-edit-card.vue`) is labelled "Target", without "(optional)", has no placeholder ("No counter" would not fit; the hint under it still says what an empty Target means), and its well is sized the same way inside its 190px column. The add row stands 12px further from the Winnie card, so the card's lip no longer lies over it. This is a component change, not a token block.

**Why.** Spec #494: the switch moved sideways when switched on, and a 180px field for a one or two digit number with a placeholder that did not fit read as rough in the review of 1.1.0.

**What the handoff needs to take it in.** Frame 03's add row with Target left of the switch and present only while the Counter is on, its narrow well and placeholder, the edit card's label "Target" without a placeholder, and the larger gap under the Winnie card. Then this entry goes.

## 2026-12-05 · #504 · The Overlay deals its pages evenly, and its card keeps one height

**What changed.** The Overlay's pages (`app/utils/overlay-paging.ts`) hold at most 5 Challenges, as before, but deal them evenly: the page count is the count divided by 5, rounded up, every page holds the count divided by the pages, rounded down, and the first pages take one more until none are left over. Frame 18c's eight Challenges page as 4 + 4, where the frame draws 5 + 3; seven page as 4 + 3 and eleven as 4 + 4 + 3. With more than one page the card (`app/components/overlay/overlay-card.vue`) is as tall as its fullest page on every page: the rows sit at the top, and a page with one row fewer keeps the free room below them, above the page dots. A card of one page hugs its rows as before. This is a component change, not a token block.

**Why.** Spec #494: a page of 5 followed by a page of 2 left the second page nearly empty, and the card changed its height on every flip, which moves a lot on stream.

**What the handoff needs to take it in.** Frame 18c and `01-screen-index.md` with eight Challenges as 4 per page, the even split in `03-components.md` `overlay-card`, and the card's one height across its pages. Then this entry goes.

## 2026-12-05 · #498 · The Shared View's header and summary cast a smaller shadow

**What changed.** The Shared View's header and summary (`app/components/shared/shared-header.vue`, `app/components/shared/shared-summary.vue`) cast `--shadow-raised-shared` (`app/assets/css/winnies-tokens.css`): Broadcast's raised shadow with the same keyline and lip and a drop of `0 14px 16px -8px` where `--overlay-shadow`'s is `0 30px 50px`, in both themes. The drop now ends inside the 24px gap below, so the header's no longer reaches the summary and the summary's no longer lies over the "Challenges" heading; the gaps are unchanged. The Overlay keeps `--overlay-shadow`. The token is a `winnies:deviation #498` block in each theme.

**Why.** Spec #494: on the Shared View the header's shadow touched the summary and the summary's cut into the "Challenges" heading.

**What the handoff needs to take it in.** A smaller raised shadow for the Shared View's header and summary in `02-tokens.md`. Then this entry goes.

## 2026-12-05 · #503 · Steam and the Fuming vibrate are smooth, and the gloss leaves the timer

**What changed.** Steam on a Fuming Face (loop `steam`, `app/utils/motion/loops.ts`) and the Fuming vibrate of a Face and of Winniebert (fatigue beat 5, `app/utils/motion/engine.ts`) keep their keyframes and durations but ease smoothly, steam with `--ease-in-out` and the vibrate linearly like stage 4's, where the handoff gives both `--ease-stepped` (`steps(6, end)` and `steps(4, end)`, "on twos"). The token `--ease-stepped` is gone, since nothing else reads it. The gloss sweep (A05, loop `shimmer`) ends at 650 % of its band's width, not 350 %, so that it leaves the Total Timer on the right and rests out of sight between sweeps on every surface that draws it (bands 26 %, 24 % and 18 % wide), where the handoff's end stops the band at about 91 % of the timer's width. This is a recipe and a token change, not a component change.

**Why.** Spec #494: the review of 1.1.0 read the stepped easing as a low frame rate, and the gloss stayed visible in the timer's bottom right corner until the next sweep.

**What the handoff needs to take it in.** Steam and the vibrate with a smooth easing in `04-motion-and-sound.md` and the token file, without `--ease-stepped`, and the gloss sweep's end keyframe past the timer's right edge for every band width. Then this entry goes.

## 2026-12-05 · #500 · The tape says "Pinned", a Won toggle draws an undo arrow, and the running glow sits closer

**What changed.** The Pinned row's tape (`app/components/challenge/challenge-row.vue`, `app/components/shared/shared-challenge-row.vue`) carries the word "Pinned" in 12px body type at weight 800, without an icon, in the new semantic token `--color-tape-ink` (`--p-cocoa-900`, as the tape is Lilac in both themes), where the handoff's tape is bare. The word stays hidden from a screen reader, which hears the visually hidden "Pinned" after the game (#499). The "Challenges" heading stacks above the rows (`app/components/challenge/challenge-heading.vue`, `app/components/shared/shared-view.vue`), so the topmost row's tape no longer lies over it. A Won win toggle (`app/components/ui/win-toggle.vue`) draws the filled `undo` glyph where the handoff draws the filled `check`; an Open one keeps the outline check, and the names are unchanged. The `undo` glyph is not among the handoff's icon files: its four cuts are Material Symbols Rounded's own (Apache 2.0, like the others) and join `app/assets/icons/`. The breathing ring (A06) sits 2px out from a running Workspace row and from the play toggle (`app/components/ui/play-toggle.vue`), where the prototype has 6px, and 4px out from a running Shared View row, where it sat 12px out; its corners follow the row's radius. The Overlay's row is unchanged. The token is the `winnies:deviation #500` block in `app/assets/css/winnies-tokens.css`; the rest is a component change.

**Why.** Spec #494: the bare tape did not say what it meant and covered the heading, nothing showed that pressing a Won toggle un-wins, and the glow sat too far from the row and the toggle to read as their own edge.

**What the handoff needs to take it in.** The tape with its word and ink, and the heading above it, in `03-components.md` `challenge-row` and frame 03; the Won toggle with `undo` in `win-toggle` and the `undo` cuts in `assets/icons/`; the ring's smaller inset in the row's glow (WinniesWorkspace.dc.html) and the motion notes for A06; `--color-tape-ink` in the token file. Then the block and this entry go.

## 2026-12-05 · #507 · Delete Winnie's confirm is held for a second instead of clicked

**What changed.** The kit's button has a hold form, `app/components/ui/hold-button.vue` (`UiHoldButton`), which `UiModal` (`app/components/ui/modal.vue`) uses for its action when it is given `hold`. Delete Winnie's confirm and its Try again (`app/components/winnie/delete-winnie-modal.vue`) take it, and so do the Copy dialog's "Make my copy", "Duplicate" and Try again (`app/components/shared/play-myself-prompt.vue`, #509), and since #674 Delete Challenge's confirm and its "Delete and complete" (`app/components/challenge/delete-challenge-modal.vue`; spec #165, D45, frame 20c-phone); Create Winnie and "Sign in with Discord" stay a single press. In the Copy dialog the name is checked as a hold would start, so a refused name shows the field's error and no fill (`UiHoldButton`'s `mayStart`), and Enter in the name field moves the focus to the confirm instead of submitting, where frame 04b's form submits on Enter. The button reports "confirmed" once it has been held for one second by a pointer or by Space or Enter (`app/utils/hold-to-confirm.ts`, `HOLD_MS`), and the action starts then, without waiting for the release. While held, a layer inside the button fills from left to right in `currentColor` at 22% over the variant's colour, under the icon and the words; letting go early, moving off, blur or closing the dialog empties it over `--dur-fast`. A press too short shows "Hold to confirm" for a moment in the handoff's tooltip bubble (`UiTooltip`, which now exposes `show` and `hide` for this; its own behaviour is unchanged). The accessible name adds ", hold to confirm". The fill is two engine recipes the handoff does not have, `m.holdFill` and `m.holdEmpty` (`app/utils/motion/engine.ts`); `m.holdFill` plays under reduced motion too (CODING_STANDARDS § Motion). This is a component and engine change, not a token block.

**Why.** Spec #495: a stray click deleted a Winnie, which nothing brings back.

**What the handoff needs to take it in.** The button's hold form in `03-components.md` `button`: the fill's colour, direction and layer, the hint in the tooltip bubble, and the name's suffix; the fill and its emptying as moments in `04-motion-and-sound.md`, with the note that the fill plays under reduced motion; frame 14a's confirm as a held button. Then this entry goes.

## 2026-12-05 · #508 · Duplicate opens the Copy dialog, and the prompt drops its footnote

**What changed.** Duplicate in the Winnie's menu and "Run it again" in the Complete area open a dialog before any Copy is made, where the handoff makes the Copy at once (`03-components.md` `winnie-overflow` and `completion-area`). The dialog is Play this myself!'s prompt in a Workspace form (`app/components/shared/play-myself-prompt.vue` with `kind="duplicate"`, container `app/components/workspace-duplicate-modal.vue`): titled "Duplicate Winnie" with the `control_point_duplicate` disc, the subtitle "Copy “{name}”", the name field prefilled with "{name} (copy)" under the prompt's 30-character rule, the "Comes with you" and "Starts fresh" lists with the Winnie's real counts, and "Duplicate" for its action. It has no sign-in and no ready step: a made Copy closes it, is selected, and the caller's toast says so as before. A Quota's refusal shows in the dialog as frame 04i draws it, titled as the prompt's, with the words of Duplicate's error toast and "Got it" alone in place of "Go to my Workspace" and "Keep watching"; a failed request shows the prompt's error box with Duplicate's toast words and Try again, the typed name kept. The footnote "The original never changes." under the lists is gone from the form, on the Shared View too, where the #489 entry still names it. This is a component change, not a token block.

**Why.** Spec #495: Duplicate made a Copy with no way back but deleting it, and both ways of making a Copy should read alike; the footnote said one line too many.

**What the handoff needs to take it in.** The Duplicate dialog as a frame beside 04b, with its refused and failed states, the Winnie menu's Duplicate and "Run it again" opening it, and frames 04b to 04h without the footnote. Then this entry goes.

## 2026-12-05 · #506 · A theme change is a reveal that spreads from the chosen option, not a wipe

**What changed.** The engine's `m.themeWipe` (R28) is gone, and `m.themeReveal(x, y, swap)` takes its place (`app/utils/motion/engine.ts`). The handoff's wipe grows a disc in the next page colour over the page, sets `data-theme` under it and fades the disc out. The reveal starts a View Transition, swaps the theme inside it, and animates the `clip-path` of the new picture of the page (`::view-transition-new(root)`) as a circle from the chosen radio's centre to the farthest corner of the window, over `--dur-theme` with `--ease-in-out`: inside the circle the page is already the new theme, outside still the old. No element is drawn over the page, so the disc and the probe that read its colour in `app/components/ui/theme-switch.vue` are gone, and the recipe takes no layer and no colour. The rules for the two pictures are in `app/assets/css/main.css` (`html[data-theme-reveal="spread"]`): their own cross-fade is off, and they let the pointer through. It is the one recipe that animates `clip-path` where the handoff's rule is transform, opacity and filter. A second choice during a reveal skips the running one, and each choice still swaps once. In a browser without View Transitions the colours cross-fade over `--dur-fast` with `--ease-out`, a stylesheet transition while `<html data-theme-reveal="fade">` is set (`main.css`), which is an exception to "every animation is a recipe" (`CODING_STANDARDS.md` § Motion). Reduced motion swaps at once, as before. The technique is the one of Compies's theme reveal, without its edge on the circle. This is an engine change, not a token block.

**Why.** Spec #495: the review of 1.1.0 found that the wipe looks cheap, since the disc covers the whole screen in one flat colour for a moment before the theme shows.

**What the handoff needs to take it in.** R28 in `04-motion-and-sound.md` and `themeWipe` in `reference/motion/winnies-motion.js` rewritten as the reveal: a View Transition, the swap inside it, the new picture's clip growing as a circle from the picker over `--dur-theme` with `--ease-in-out`, the pictures' default cross-fade off, a cross-fade of the colours over `--dur-fast` without View Transitions, and `clip-path` named as this moment's exception to the transform, opacity and filter rule. Then this entry goes.

## 2026-12-05 · #511 · The nav's wordmark drops in on a page load, and a gentle wave runs through every live wordmark

**What changed.** One component, `app/components/wordmark-letters.vue`, now draws the nav and header wordmarks of every surface: the Workspace's and the Shared View's (through `app/components/app-wordmark.vue`, which no longer keeps its own letters), the Landing's and the Changelog's, as well as the hero's and the Landing footer's. The Workspace's 30px letters therefore take the lip and shadow that `app/utils/wordmark.ts` scales to the size (a soft shadow 7px down with an 8px blur, where the 30px drawing had 8px and 9px). With `drop`, a nav's letters drop in once per page load: S03's drop, which the handoff gives only the hero, with its heights scaled to the size (`m.wordmarkDrop(letters, wordmark, { scale, sparkles: false })` in `app/utils/motion/engine.ts`), without the 26 sparkles and without the `hero.drop` cue. Its on-load pose in `app/assets/css/main.css` scales by `--wordmark-drop-scale`. After the drop, and on the hero after its own, a new Ambient loop `wordmark` (`app/utils/motion/loops.ts`) runs on each inner letter, 100ms after the one before: the letter rises 3px and settles within 420ms, then rests for the rest of a 6s period. The handoff's A08 (`hop`: −14px with squash and stretch, −22px on the Showcase, over `--dur-wave` with `--stagger-wordmark`) stays in the table unused. Calm turns the new loop off with the other decorative loops. The footer's wordmark and the Preview Cards stand still. This is an engine and component change, not a token block.

**Why.** Spec #495: in an app where almost everything else moves, the wordmark stood still. The wave is meant to keep it alive without pulling the eye, so it is much smaller and slower than A08's hop.

**What the handoff needs to take it in.** S03 in `04-motion-and-sound.md` extended to every nav and header wordmark, scaled to its size, with the sparkles and the cue only on the hero; A08 replaced by the gentle wave (3px, 420ms of a 6s period, 100ms stagger, starting after the drop) in the table and in `reference/motion/winnies-motion.js`; the nav wordmark in `03-components.md` drawn with the scaled lip of `letters(size)`. Then this entry goes.

## 2026-12-05 · #510 · Tooltips on the toggles, the Counter, the drag handle and Winniebert

**What changed.** The kit's tooltip, unchanged in look and delay, now sits on controls the handoff gives none, with words the handoff does not have: the win toggle (`app/components/ui/win-toggle.vue`, words in `app/utils/win-toggle.ts`) says "Mark Won", on a Won Challenge "Un-win: back to Open", and on a Won Challenge with a Counter "Un-win: Counter goes one below its Target"; the play toggle (`app/components/ui/play-toggle.vue`, words in `app/utils/play-toggle.ts`) says "Start timer", "Pause timer", and on a Won Challenge "Won. Un-win to run it again"; the Counter's buttons (`app/components/ui/counter.vue`) say "Take one off" and "Add one" where they repeated their names; the drag handle (`app/components/ui/drag-handle.vue`) says "Drag to reorder" and shows nothing while its row is dragged or picked up; Winniebert's button (`app/components/ui/winniebert-button.vue`) says "Boop Winniebert" in the tooltip instead of the browser's `title`. A bubble that only repeats the control's name is hidden from a screen reader; the Won words describe their toggle. A Won Challenge's play toggle is locked with `aria-disabled` instead of `disabled` (`UiButton`'s and `UiIconButton`'s new `focusableWhenDisabled`), so the keyboard reaches it and its tooltip; it looks as disabled as before. This is a component change, not a token block.

**Why.** Spec #495: the review of 1.1.0 found that these controls did not explain themselves, and an Owner could not find out by hovering what pressing a Won Challenge's toggle does.

**What the handoff needs to take it in.** The tooltips and their words in `03-components.md` `win-toggle`, `play-toggle`, `counter`, `drag-handle` and Winniebert's button, and in `06-copy.md`'s `row.labels`; the Won play toggle as focusable and locked. Then this entry goes.

## 2026-12-05 · #525 · The Winnie card's columns meet at the bottom, and the video button's ring encloses its lip

**What changed.** The Winnie's summary (`app/components/winnie/winnie-summary.vue`) differs from frames 04 to 06a and `WinniesWorkspace.dc.html`'s `data-hero` section on a wide card: where the card's inner width is 944px or more, the name's column and the column of the Total Timer and the buttons sit on the bottom of their line instead of its centre, and Start or Pause Winnie and the Winnie's menu sit on the bottom of their row, so the progress row, the button and the menu share a bottom edge, also with a one-line name and on a Winnie with no Challenges. Winniebert stays centred. Narrower cards, where the columns wrap, keep the handoff's centring. The Landing's video frame (`app/components/landing/landing-video-frame.vue`): the keyline ring around the Play and Pause disc is 4px at the top and sides and reaches past the disc's lip at the bottom, 4px below it, so it reads as one closed ring; the #460 entry's ring was 4px all round and the lip covered its bottom. This is a component change, not a token block.

**Why.** Ticket #525, spec #517: the review of 1.1.0 found Start Winnie and the menu hanging below the progress row, most on a new Winnie, and the video button's ring open at the bottom. 944px is the inner width at which the three columns share one line with a Total Timer of hours (180 + 28 + 320 + 28 + 385px).

**What the handoff needs to take it in.** The `winnie-summary` in `03-components.md` and `WinniesWorkspace.dc.html` with the two right columns aligned at their bottom edge on the wide layout, and frame 19c's Play and Pause disc inside a ring that encloses its lip. Then this entry goes.

## 2026-12-05 · #525 · The ellipsis comes from Nunito

**What changed.** The "…" (U+2026) is drawn by Nunito, in both families. `app/assets/fonts/fonts.css` gains a `winnies:deviation #525` block with two faces that hold that one glyph and nothing else (Google Fonts' `text=` subset, OFL-1.1, `licences/Nunito-OFL.txt`): `Winnies Ellipsis Display`, Nunito's 800 at any weight, and `Winnies Ellipsis`, the variable Nunito at the weight the text asks for. A `winnies:deviation #525` block in `app/assets/css/winnies-tokens.css` puts each first in its stack: `--p-font-display` starts with `Winnies Ellipsis Display`, `--p-font-body` with `Winnies Ellipsis`, and the handoff's families follow unchanged. A typed "…" (busy labels such as "Creating…") and the browser's own cut-off mark both take it. In the body family the dots sit on the baseline; Mochiy Pop One draws its letters about 0.08em below the baseline, so in the display family the dots sit that much above the letters' bottom edge, where Mochiy's own dots stood about 0.35em above it. The Preview Cards (Takumi) read no stylesheet and keep Mochiy's glyph. This is a token and font block.

**Why.** Ticket #525, spec #517: Mochiy Pop One and M PLUS Rounded 1c both draw U+2026 as a raised, centred row of dots (the Japanese form), so busy labels and cut-off lines read wrong. Nunito is a rounded Latin face that draws it on the baseline. Its own family first in the stack is the one way that wins over @nuxt/fonts' page-wide Mochiy face, which has no unicode-range and is declared after `fonts.css`.

**What the handoff needs to take it in.** `assets/fonts/fonts.css` and `02-tokens.md`'s font stacks with an ellipsis face first in both, or a display and body font whose ellipsis sits on the baseline. Then this entry and both blocks go.

## 2026-12-05 · #517 · Delete Challenge has no busy and no error frame, and the inline edit no saving state

**What changed.** Two states the handoff draws are gone from the app, because since 1.1.3 the change they waited for shows at once. The Delete Challenge modal (`app/components/challenge/delete-challenge-modal.vue`), which takes the look of Delete Winnie's frames 14a to 14c (`01-screen-index.md`; `delete-winnie-modal` in `03-components.md`, "States 14a–c"), keeps 14a only: it has no busy state (14b: "Deleting…", with Esc, the scrim and Cancel locked) and no error state (14c: the error box, and the primary action as Try again). The confirm closes the modal, the row leaves the list, and a refused delete puts the row back with the error toast. Delete Winnie keeps all three frames. The inline edit (`app/components/ui/inline-edit.vue`; `03-components.md`'s inline edit, "resting / hover / editing / saving / error", frame 06a for the Winnie's name) has no `saving` state: no read-only input and no spinner beside it. A save shows the new name with the edit closed, and a refused one puts the old name back and opens the edit again with the typed text and the message, which is its error state. These are component changes, not token blocks.

**Why.** Spec #517 (tickets #523 and #524): a rename and a Delete Challenge show the moment they are made and go back if the server refuses them, so no screen passes these states any more. The review of the spec's work removed them as dead code.

**What the handoff needs to take it in.** A Delete Challenge modal of its own in `03-components.md` and the screen index with the confirm frame only, closing on the confirm, and the refusal as a toast; and the inline edit's states without `saving`, with the reopened edit as the answer to a refused save. Then this entry goes.

## 2026-12-05 · #536 · Winniebert can be booped in the Winnie card

**What changed.** The Workspace's Winnie card (`app/components/winnie/winnie-summary.vue`) draws Winniebert in his button form, `UiWinniebertButton` (`app/components/ui/winniebert-button.vue`), where the handoff's `winnie-summary` in `03-components.md` and `WinniesWorkspace.dc.html`'s `data-hero` section draw him as decoration. He rests in the Winnie's Mood at 180px; a press plays S02's Boop as on the Changelog (the hop, the smaller burst of 14 from the Workspace's particle layer, Cheer for `--dur-cheer`, the face change alone under reduced motion), with the "Boop Winniebert" tooltip and name. A Boop works in every Mood and ends in it. While the card plays a moment of its own on him, a Won's Cheer (C01) or the Complete celebration (C02, for `--dur-celebrate`), a press does nothing, and a moment that starts ends a Boop under way (the rule is `boop` in `app/utils/winniebert.ts`). The Landing's example run keeps him no button. The button's name is now its own hidden text instead of an `aria-label`, on every surface: in Snooze his face draws "z Z" as SVG text, which axe counts as visible text missing from a label. This is a component change, not a token block.

**Why.** Spec #518: Winniebert could only be booped on the Landing and the Changelog. Nothing is stored or sent, and nobody else sees the Boop.

**What the handoff needs to take it in.** S02 in `04-motion-and-sound.md` extended to the Workspace's Winnie card, with the rule that a Boop does nothing during C01's Cheer and C02; Winniebert in `03-components.md`'s `winnie-summary` and `WinniesWorkspace.dc.html` as the "Boop Winniebert" button with its focus ring and tooltip. Then this entry goes.

## 2026-12-05 · #527 · The Shared View's Gone is one line

**What changed.** Frame 17j (`app/components/shared/shared-gone.vue`) reads "This Winnie doesn’t exist (anymore)." as its one heading, the Overlay's Gone sentence, where the handoff splits it into "This Winnie doesn’t exist." / "Does it?" / "Did it?" with the last two hopping in turn. The disc still jellies. The copy toasts, the Welcome card, the Changelog and the other lines of the copy pass follow the spec too, but they only differ from `06-copy.md` in words, which the spec's list names. The app says "My Winnies" where it said "Workspace": the Changelog's button for a signed-in Owner reads "My Winnies", which amends the #465 entry's "Open Workspace", and the Copy dialog's Quota box has "Go to My Winnies", which amends the #491 and #508 entries' "Go to my Workspace". This is a component change, not a token block.

**Why.** The spec's copy pass (#518, story 76) asks for the one line; the two rhetorical questions are the "voice" that read as filler.

**What the handoff needs to take it in.** Frame 17j and `03-components.md` `gone-state` carry the one heading, and `06-copy.md` A6 reads “This Winnie doesn’t exist (anymore).” without the two hopping lines. Then this entry goes.

## 2026-12-05 · #534 · The Imprint and the Privacy Policy are pages of the app, in the Changelog's look

**What changed.** The footer's Imprint and Privacy Policy (`app/components/app-footer.vue`) lead to `/imprint` and `/privacy` in the same tab, where the handoff's footer (`03-components.md` `site-footer`, `07-accessibility.md`) gives no target and the app had opened the maintainer's site in a new tab. The pages (`app/components/legal/`) have no frame in the handoff. They are built from the Changelog's parts on the Showcase layout: its header, one card with a release card's raised surface and padding at most 880px wide, the notes' prose (`markdown-prose`) inside it, and the footer. The text is German content with its own h1, marked `lang="de"`; that h1 is at most a release card's heading size, 64px, not the prose h1's 92px, and it scales with the width of the text (`cqw` of the card's content, down to 2rem) so that "Datenschutzerklärung" stands on one line wherever it can (#629, #638); below that its soft hyphen (`Datenschutz&shy;erklärung` in the text) is the one place it breaks, as the h1 takes no automatic hyphenation. On a phone the h2s are 28px, with hyphenation and long words allowed to break, so that German compounds never make the page scroll sideways. This is a component change, not a token block.

**Why.** Ticket #534, spec #518: the Imprint and the Privacy Policy move onto Winnies, readable signed in or out, and the spec builds everything from the existing kit, with no design from Claude Design.

**What the handoff needs to take it in.** A legal page frame in the screen index and `03-components.md`: the header, a card of German prose and the footer, with the h1's size and the phone sizes above, and the footer's two links naming `/imprint` and `/privacy`. Then this entry goes.

## 2026-12-05 · #528 · Plain section headings, lead lines in a well, and no "Made for going live"

**What changed.** The Landing (frame 19a, `LandingPage.dc.html`) differs in these places. The shared section heading (`app/components/landing/landing-section-heading.vue`) has no kicker chip: the pill with its icon and words above the heading is gone, and How it works and the Example run (`landing-example-run.vue`, which now uses the shared heading) show the heading and the lead line only. The lead line under each heading, and the final call's line inside its card (`landing-final-call.vue`), sits in a sunken well: `bg-surface-sunken` with `shadow-well`, a 28px radius and 16px by 28px of padding (24px, 14px by 20px on a phone), in `text-text` at weight 700, where the frame draws the line muted at weight 500 straight on the page. The headings and lines read: How it works, "How it works" and "A Winnie is the run. A Challenge is one game in it, and everything else is timers."; the Example run, "Example run" and "A Winnie playing itself. Timers tick, Challenges get Won. Click any toggle to take control."; the final call's line, "Sign in, name it, add a game, press start." The Winnie legend's Name reads "1 to 30 characters.". Removed: How it works' closing card ("Challenges get Won", "Winnies get Complete", "Never the other way round…") and the whole "Made for going live" section (`landing-going-live.vue`), which the #461 entry describes; the parts of that entry about it no longer apply. Nor do the #464 entry's sentences about its two cards and its Shared View still on a phone, nor the #462 entry's "where Made for going live keeps a still". This is a component change, not a token block.

**Why.** Spec #518: a review of 1.1.0 found the lead lines hard to read, muted on the patterned page in both themes, and the Landing too long. The well was chosen from a prototype of four treatments. "Made for going live" showed nothing the Example run doesn't, and the pills and the closing card repeated or padded the headings.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` without the kicker chips, with the lead lines in the sunken well in full text colour, without `#lp-streamers` and the closing card of `#lp-what`, and the copy above in `06-copy.md`. Then this entry goes.

## 2026-12-05 · #529 · The hero has no pitch, and five other chips

**What changed.** The Landing's hero (`app/components/landing/landing-hero.vue`, frame 19a, `LandingPage.dc.html`'s `data-hero` section) has no paragraph under its headline: the pitch "Line up the games, start the clock, and let chat watch you suffer in real time…" is gone, and the hero says only the wordmark, "Challenge runs, but make it a party." and Sign in with Discord. The chips around Winniebert (`landing-hero-chips.vue`) are the running timer and the Counter as the frame draws them, plus three of the app's own: "Live" on the accent with the keyline ring and the glowing dot of the Example run's stream frame (the `glow` loop), top right where "Won · Hades" sat; "5 / 8 won" on the surface clay with a small sunken track and its Won stripes five eighths full, middle right where "Pinned" sat; and a Locked in Face beside its Challenge Timer "1:04:19" on the surface clay, under Winniebert where "Complete!" sat. "Won · Hades", "Pinned" and "Complete!" are gone. Places, tilts, depths and loops are rebalanced around Winniebert: depths 1.3, 0.9, 1.8, 1.5 and 2.2 in the order above, on the loops `bob`, `bob`, `stick`, `wobble` and `bob`. They still bob, glide toward the pointer (S04), stand still under reduced motion and stay hidden from assistive technology. It amends the #464 entry, whose phone hero draws the pitch at 18px. This is a component change, not a token block.

**Why.** Ticket #529, spec #518: the review of 1.1.0 found the pitch a paragraph nobody needs, and the chips should each show something the page shows again below, where "Pinned" and "Complete!" pointed at nothing on the Landing.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` without the hero's paragraph and with these five chips in their places, and `copy/strings-by-surface.md`'s Landing hero without the pitch and the old chips' words. Then this entry goes.

## 2026-12-05 · #537 · Winniebert on the Shared View

**What changed.** The Shared View's summary (`app/components/shared/shared-summary.vue`) draws Winniebert, where frame 17b and `SharedView.dc.html`'s `data-hero` section have none. He sits where the Workspace's Winnie card has him, before the name, at 120px for this summary's 48px name (the card's is 180px beside a 46px name and its controls), with a 32px gap (16px on a phone); he and the name's column share one row at every width, and the Total Timer wraps under them as before. His Mood comes from the snapshot by the shared rule (`winniebertMood`) on the surface clock, so it is the Owner's and follows each poll. He is the "Boop Winniebert" button (`UiWinniebertButton`) with #536's Boop: the hop, the smaller burst of 14 from the Shared View's own particle layer, Cheer for `--dur-cheer`, the face change alone under reduced motion. No moment of the Shared View plays on him (C05 is the ring and the Total Timer's), so a Boop is never refused there. Gone and the Overlay stay without him. The Landing's example run shows the same summary in its Shared View part, with Winniebert as no button, since that part is hidden and inert. The #489 entry's reason that Winniebert never appears on the Shared View no longer holds; its 04h still has none. This is a component change, not a token block.

**Why.** Spec #518: Viewers never saw Winniebert. A Boop is the Viewer's own: nothing is sent or stored, and nobody else sees it.

**What the handoff needs to take it in.** Frame 17b and `SharedView.dc.html`'s `data-hero` with Winniebert at 120px before the name, as the "Boop Winniebert" button with its focus ring and tooltip; S02 in `04-motion-and-sound.md` extended to the Shared View; and frame 19a's Shared View part with him. Then this entry goes.

## 2026-12-05 · #530 · The Example run opens the Overlay and the Shared View one at a time

**What changed.** The Landing's Example run (`app/components/landing/landing-example-run.vue`, frame 19a's `#lp-demo` and the Shared View frame of `#lp-streamers`) no longer draws the Workspace card, the Overlay and the Shared View under each other. Under the Workspace card sit two toggle buttons, "Stream Overlay" (`videocam`) and "Shared View" (`view_carousel`), the kit's secondary `UiButton` at `md` as Replay demo, with `aria-pressed`. Nothing shows below them until one is pressed. A press opens its part in a box under the buttons, a press on the other swaps it, a press on the open one closes the box (`exampleDisclosureAfter` in `app/utils/example-run.ts`). A part is mounted when it opens and shows the run as it stands; a Won or a Complete from while it was closed is not replayed. The box opening plays `m.editIn`, the edit card's opening, on the box; a swap and a close change it in place, and under reduced motion nothing moves. With the Overlay comes one line in full text colour at weight 700: "Add it to OBS as a Browser Source at 1920 × 1080. The background is already transparent." The line beside the Autoplay switch is gone in both states of the switch, with its element; the #463 entry's sentences about it no longer apply. It amends the #462 entry, whose Shared View frame is always shown under the stage. Since #608 the two buttons are two toggle tiles under a line of their own, the Shared View's first (the #608 entry). This is a component change, not a token block.

**Why.** Spec #518: a review of 1.1.0 found the Landing too long, and the three parts under each other were most of the Example run's length. The handoff has no disclosure and no moment for a box that opens, so the nearest opening recipe stands in.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the two toggle buttons and the box under the Workspace card, the OBS line with the Overlay, no line beside Autoplay, the copy in `06-copy.md`, and a moment for the box in `04-motion-and-sound.md`. Then this entry goes.

## 2026-12-05 · #531 · Screenshots of real games behind the Example run's Overlay

**What changed.** The Example run's Overlay part (`app/components/landing/landing-example-run.vue`, frame 19a's `data-ovworld`) is drawn over screenshots of real games, where the handoff has its busy CSS gameplay stand-in (`Gameplay.dc.html`). Seven pictures, given by the maintainer, sit in `app/assets/screenshots/` as WebP at the Overlay source's 1920 × 1080, with a note beside them that they belong to their publishers and are not under the repository's licence. A slideshow (`landing-example-screenshots.vue`) shows one at a time behind the card, for 10 seconds on the surface clock each, in a loop: Fall Guys, Counter-Strike 2, League of Legends, Fortnite, Elden Ring, a platform party game, World of Warcraft, in a random order that is shuffled once per page load (every picture once per round, the same round again and again). The next one fades in over the shown one (`m.screenshotFade`, an Ambient recipe of opacity 0 to 1 over `--dur-land` on the in-out ease, a moment `04-motion-and-sound.md` doesn't have); where the Ambient tier is off, under reduced motion or with the ambient motion paused, the first of the shuffled order stays (`exampleScreenshotsAt`, `exampleScreenshotOrder`), so it differs from visit to visit. Only the shown picture and the next one are in the page. Until one has loaded, the stage shows its plain backdrop, the sunken surface. There is no dark veil under the light card: the card is an opaque surface with its keyline, lip and drop shadow, and it reads clearly over both the brightest picture (Fall Guys) and the darkest (Elden Ring), so a veil would only darken the games. The Overlay's own component tests keep the three CSS stand-ins (`app/utils/gameplay.ts`). This is a component change, not a token block.

**Why.** Spec #518: a review of 1.1.0 found the made-up background ("CRIT!", "MISS") looks nothing like a stream; a real game behind the card shows how the Overlay sits on one.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with a slot for the screenshots behind the Overlay in place of the stand-in, and a moment for their cross-fade in `04-motion-and-sound.md`. Then this entry goes.

## 2026-12-05 · #532 · The Landing's nav links to its sections

**What changed.** The Landing's nav (`app/components/landing/landing-nav.vue`) has four section links between the wordmark and the theme control: Home, How it works, Example run and Get started, where the handoff's frame 19a and `LandingPage.dc.html`'s `navLinks` have How it works, Example run, For streamers and Changelog. The links take the prototype's look (48px high, 15px beside the words, 24px radius, 16px at weight 800, `bg-surface-sunken` on hover); from 640px to 1023px they are 10px beside 15px words, and the nav may take a second row there. The link of the section in view carries `aria-current="location"` and is drawn in a well, `bg-surface-sunken` with `shadow-well`, which the prototype has no state for; the Changelog's rail decides which one, with its reading line. Below 640px the links are hidden and the nav keeps one row. The sections carry the ids `how-it-works`, `example-run` and `get-started` with a scroll margin of 110px (94px on a phone) for the sticky nav, where the prototype scrolled to its own `#lp-*` sections 110px short; Home leads to `main`, the top. A press scrolls smoothly, or jumps under reduced motion, as the prototype's `goTo`, and also moves the focus to the section and puts its hash in the address (Home clears it). It amends the #458 entry, whose nav has none of the prototype's section links. This is a component change, not a token block.

**Why.** Spec #518: the Landing had no way to move through it, and its sections had no addresses to share. For streamers is gone with "Made for going live" (#528), and the Changelog has its link in the footer.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the four links, their current state in the well, the 640px breakpoint below which they are hidden, and the section ids and scroll margin above. Then this entry goes.

## 2026-12-05 · #555 · The wordmark's "s" stands closer to the "e"

**What changed.** The wordmark's one drawing (`app/utils/wordmark.ts`, drawn by `app/components/wordmark-letters.vue` and, for the Preview Cards, `app/components/preview-card/preview-card-wordmark.vue`) pulls the last letter, the "s", toward the "e" by 4 % of the font size (`margin-left: -0.04em`, written in px: 5.44px at the hero's 136px, 1.6px at the Showcase nav's 40px, 1.2px at the Workspace nav's 30px, 5.12px on the Landing's Preview Card). The handoff's `letters(size)` lays the seven letters out with Mochiy's own spacing and its tilts (e +2deg, s -4deg). The tilts and every other letter are the handoff's. This is a component change, not a token block.

**Why.** Mochiy Pop One's spacing of "e" and "s" together with their tilts left the "s" visibly further from the "e" than the other letters stand from each other: measured in a browser as the gap between the letters' ink, 0.107em at 136px (0.100em at 40px) against 0.063em (0.065em) for the other pairs on average. After the pull it is 0.063em at 136px and 0.075em at 40px.

**What the handoff needs to take it in.** `letters(size)` in `LandingPage.dc.html` and `OGCard.dc.html` with a `margin-left` of `-0.04 * size` px on the "s". Then this entry goes.

## 2026-12-05 · #554 · The Latest release card has the plain surface of the others

**What changed.** The Changelog's newest release card (`app/components/changelog/changelog-release.vue`, frame CL-a and `ChangelogPage.dc.html`) has the raised surface every release card has, in both themes. The handoff draws it with the grain and the dotted fingerprint (A05) over the surface; they are gone. The "Latest" chip stays beside the version as the card's only mark. This is a component change, not a token block. The tokens `--grain`, `--fingerprint` and `--texture-fingerprint-mask` stay in place: `--grain` still draws the Landing's video frame, and the other two have no reader now.

**Why.** Spec #518: the texture sat under the notes of the newest release and made them hard to read.

**What the handoff needs to take it in.** Frame CL-a and `ChangelogPage.dc.html` with the newest card on the plain surface and the chip alone marking it. Then this entry goes.

## 2026-12-05 · #556 · One still favicon: the wordmark's "w"

**What changed.** The favicon (`public/favicon.svg`, its tinted copy `public/staging/favicon.svg`) is one still picture on every page: the wordmark's Bubblegum "w" in `#FF6FAE` with its lip in `#B0175A` below it, tilted −5° as in the wordmark, on a transparent background, scaled and centred to fill the 32 × 32 square edge to edge (31.99 wide, 29.5 high with the lip). The handoff's Surface disc is gone, and so are the state icons of `05-assets.md` § Favicons and T09 in `04-motion-and-sound.md`: the Running ring that fills with the seconds, the Paused and Complete icons and the Reduce motion dot, with the code that drew and picked them. `nuxt.config.ts` sets the icon once in the page head from `stage.ts`; no page sets its own. The lip keeps the old icon's proportion and still reads as a darker band at 16px, on light and dark tab strips. Staging's copy is the same letter in `#6fffc0` over `#17b06d`. The tab title still follows the Winnie as T09 says.

**Why.** Ticket #556, spec #518: the small letter in its disc was hard to read at tab size, and a letter that fills the square, as a mail client's tab icon does, reads at a glance.

**What the handoff needs to take it in.** `05-assets.md` § Favicons with the one still icon and no state icons, `assets/favicon/` with that file, T09 in `04-motion-and-sound.md` as the tab title alone, and `08-open-questions.md` Q10 and I6 closed. Then this entry goes.

## 2026-12-05 · #533 · The Landing for a signed-in Owner at `/home`, every wordmark leading to it, and Home first in every footer

**What changed.** The footer (`app/components/app-footer.vue`, `03-components.md` `site-footer`) has "Home" as its first link, before Imprint, Privacy Policy, Changelog and Report an issue, on every surface that has it. Home and every nav and header wordmark (`app/components/app-wordmark.vue` on the Workspace and the Shared View, `changelog-nav.vue` on the Changelog and the legal pages, `landing-nav.vue`) lead to the Landing for the person on the page: `/` for a visitor, `/home` for a signed-in Owner (`landingPath`, `app/utils/landing-path.ts`), where the handoff's wordmark leads to `/`. The wordmark's name is "winnies, home". The Landing has an Owner's form, which frame 19a does not draw, at its own page `/home` (`app/pages/home.vue`): a visitor who opens it lands on `/`, and it is kept out of search, with no text tags and no Preview Card. In that form the nav holds the wordmark, the section links, "My Winnies", the theme control and the account control with Sign out (`AccountControl`), and no Winnie picker, Create Winnie or Share; the hero and the final call show "My Winnies" where a visitor has Sign in with Discord, and it does not wiggle (S05 stays Sign in's). "My Winnies" (`app/components/my-winnies-button.vue`) is the kit's primary `UiButton` as a link to `/`, `md` in the nav and `lg` in the page, and opens the Workspace on the Winnie that was selected. On a phone the Owner's nav leaves its own "My Winnies" out, because the row does not fit with it beside the avatar; the hero's and the final call's stay. It amends the #458 entry, whose nav, hero and final call have Sign in with Discord only, the #464 entry's nav at 390px, and the #497 entry's footer, which has no Home. This is a component change, not a token block.

**Why.** Spec #518: `/` is a signed-in Owner's Workspace, and the wordmark led back to it, so an Owner could not reach the Landing without signing out. Every wordmark and a Home link in every footer now lead there, and "My Winnies" leads back.

**What the handoff needs to take it in.** Frame 19a in an Owner's form with the nav, the hero and the final call above, and its phone nav without "My Winnies"; the wordmark in `03-components.md` leading to the Landing for the person on the page, named "winnies, home"; `site-footer` with Home first. Then this entry goes.

## 2026-12-05 · #538 · The hero clip films the Overlay over a screenshot of a real game

**What changed.** The hero clip (`public/hero/`, made by `pnpm clip` with `scripts/hero-clip/capture.mjs`) is recorded from the reworked Example run. Its four shots are the #472 entry's, but the Overlay's shot shows the Overlay over the slideshow's screenshot of Fall Guys (#531) where that entry has the handoff's gameplay stand-in, and the Shared View's shot shows Winniebert in its summary (#537). The capture opens the Shared View in the Example run's disclosure (#530) before the first frame and swaps the Overlay in while the picture is dipped; it seeds the page's randomness before that, so the shuffled slideshow starts on Fall Guys in every capture. It amends the #472 entry: the clip has a still of a real game, though still no recorded gameplay. Since #578 the clip films the Overlay alone over recorded gameplay, with no screenshot, no Shared View and no dip: the #578 entry replaces this one. This is an asset and a script, not a token block.

**Why.** Spec #518 (story 78): the hero video shows the Example run as it now looks, with a screenshot behind the Overlay. One fixed screenshot makes `pnpm clip` film the same clip every time.

**What the handoff needs to take it in.** Frame 19c's `videoSpec` with the Overlay over a screenshot of a real game, besides what the #472 entry lists. Then this entry goes.

## 2026-12-05 · #559 · The Example run's Autoplay and Replay demo sit centred

**What changed.** The row of the Example run (`app/components/landing/landing-example-run.vue`, frame 19a's `#lp-demo`) centres its two controls: the Autoplay switch and Replay demo sit on the axis of the Stream Overlay and Shared View buttons under the Workspace card, not at the row's two ends. At a phone's width the row wraps, and each line stays centred: Autoplay on one line, Replay demo under it. Nothing else about the row changes. It amends the #462 entry's layout of the row, which frame 19a draws with Autoplay on the left and Replay demo on the right. This is a component change, not a token block.

**Why.** Spec #483 (story 44): the Landing's Autoplay and Replay demo sit on the same centre line as the disclosure buttons below them, so the run's controls read as one column.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the Autoplay row and Replay demo centred, and that row wrapping centred at 390 px. Then this entry goes.

## 2026-12-05 · #560 · The Changelog's hero has no "Release notes" chip

**What changed.** The Changelog's hero (`app/components/changelog/changelog-hero.vue`) starts at its h1 "Changelog": frame CL-a's "Release notes" chip with its `campaign` icon above the heading is gone, with nothing in its place. This is a component change, not a token block.

**Why.** Spec #483 (story 47): the heading already says what the page is, and the chip said it twice.

**What the handoff needs to take it in.** Frame CL-a and `Changelog.dc.html` without the chip, and `05-assets.md` without the Changelog page among the users of `campaign`. Then this entry goes.

## 2026-12-05 · #540 · A cog in the nav holds the language, and choosing one shows no toast

**What changed.** The nav's theme control is the settings controller (`app/components/settings-controller.vue`) on every surface that had it: the Workspace, the Landing, the Shared View, the Changelog and the legal pages, and the error pages. Its button is the `settings` cog, named "Settings", where the theme control showed the theme's icon and was named after it ("Theme: Dark"). Its popover holds three groups: the three-way theme switch, Reduce motion, and the language as a two-way radiogroup, English and Deutsch, each named in itself (`app/components/ui/language-switch.vue`). The radiogroup takes the theme switch's look without icons; the handoff draws no such control. Frame 08c and the German frames 6a 11a to 11f put Language in the account menu instead, and the account menu here still holds only "Signed in as {name}" and Sign out. Choosing a language turns the page in place and shows no toast, where the handoff's prototype has one for a changed language (`WorkspaceP6.dc.html`, `copy/strings-by-surface.md`: "Jetzt auf Deutsch. Alles bleibt, wo es war."). The entries above that name the theme popover or the theme control mean this popover, whose first two groups it is. This is a component change, not a token block.

**Why.** Spec #483 and ADR 0008: the language is a Preference like the theme, and a signed-out person has no account menu, so the choice sits beside the theme where everyone has it. The page changing under the open popover already says what happened, so a toast would say it twice.

**What the handoff needs to take it in.** A settings popover in `03-components.md` with the cog, the three groups and a two-way language choice, in every frame's nav and header; frame 08c and the German frames 6a 11 without Language in the account menu; `06-copy.md`'s `account.items` without Language; and the prototype and `copy/strings-by-surface.md` without the language-changed toast. Then this entry goes.

## 2026-12-05 · #547 · The Changelog's release dates follow the language's form

**What changed.** A release's date, on its card and in the rail's line under the version, is written in the page's language's form: `11.09.26` in German, `11/09/26` in English, which takes British English's day-month order (`releaseDateLabel` in `app/utils/changelog.ts`, from `Intl` with `DATE_LOCALES`: `de-DE` and `en-GB`; corrected by #549, the maintainer's decision of 2026-12-05). The handoff writes `dd.mm.yy` in every language (`03-components.md`, `release-card`; frame CL-a). The `<time>`'s `datetime` stays the calendar day. This is a component change, not a token block.

**Why.** Spec #483 (story 25 and "Dates and numbers"): the fixed date locale goes, and formatting follows the language.

**What the handoff needs to take it in.** `release-card` and the rail's line in `03-components.md`, and frame CL-a with the date in each language's form. Then this entry goes.

## 2026-12-05 · #543 · The Workspace's dialogs, toasts and announcements in German differ from the hand-off's German

**What changed.** The German of Create Winnie's lead is „Benenn sie nach der Challenge, die du angehst. Du kannst sie jederzeit umbenennen.“, where the hand-off has „Benenn ihn nach dem Run. …“ (`copy/strings-by-surface.md`): it follows the English as it stands after 1.1.4. Delete and complete reads „Löschen und abschließen“, the Delete Challenge variant's body „Das ist die letzte offene Challenge, also ist {name} fertig …“, and a Challenge's text past its limit „Maximal 80 Zeichen. Hier sind es {n}.“ (the hand-off's „Dieser hat“ stays for a Winnie's name). The reorder's announcements, the timer's spoken value, the hold-to-confirm hint („Zum Bestätigen halten“), the offline banner and the Complete area's toasts have no German in the hand-off and are the build's own. This is a copy change, not a token block.

**Why.** Spec #483 (story 29 and "Terms"): the German starts from the hand-off's table, corrected to the binding terms and to the copy as it stands after 1.1.4; what the hand-off has no German for is written by the build and read by the maintainer on staging.

**What the handoff needs to take it in.** `copy/strings-by-surface.md` and the German frames 6a 11 with these lines, and German for the reorder's announcements, the spoken timer, the hold hint, the offline banner and the Complete area's toasts. Then this entry goes.

## 2026-12-05 · #549 · German terms and lines that differ from the hand-off's German

**What changed.** The German follows the binding terms of spec #483 (story 29, `GLOSSARY.md` § German) and the English as it stands after 1.1.4, where the hand-off's German (`copy/strings-by-surface.md`, the German frames 6a 11) says otherwise:

- The wordmark's name is „winnies, zur Startseite“, where the hand-off has „winnies, zu deinem Workspace“: the wordmark leads to the Landing since #533, and the app calls the Workspace „Meine Winnies“. The name starts with the wordmark's visible "winnies", which axe's name check holds (the component run has it on, #549).
- The Winnie name's placeholder is „Benenn deine Winnie, z. B. Kitty vs. the world“, where the hand-off has „z. B. Kitty gegen den Rest der Welt“: the sample Winnie keeps its name in every language, as the Example run's does (spec #483, story 27). The How it works cards keep it too, and their games and Variants: the Challenge card's is the Example run's Fortnite with „Ranked Duos“ (#576).
- A Winnie is feminine, „die Winnie“ (Chris's call after the 1.2.0 staging check), where the hand-off writes „der Winnie“, e.g. „Name des Winnies“, „Gib deinem Winnie einen Namen.“ and „für diesen Winnie“: the app writes „Name der Winnie“, „Gib deiner Winnie einen Namen.“ and refers to a Winnie with „sie“.
- The theme's third option reads „System“, where the hand-off has „Wie das System“ (Chris's call after the 1.2.0 staging check).
- How it works' lead reads „Eine Winnie ist der Run. Eine Challenge ist ein Spiel darin und der Rest sind Timer.“, the English "A Winnie is the run. A Challenge is one game in it, and everything else is timers." (Chris's wording after the 1.2.0 staging check).
- The Complete line reads „{n} Challenges gewonnen in {time} auf dem Gesamt-Timer. Teil den Sieg oder spiel nochmal.“: the hand-off has no German for it, and its buttons' words („Sieg teilen“, „Nochmal spielen“) are the hand-off's.
- A used-up Quota says when it frees up, „Du kannst 10 Winnies pro Tag erstellen. Versuch es in 3 Std. 12 Min. nochmal.“, where the hand-off has „Versuch es morgen wieder.“ and „Die heutigen 10 findest du im Winnie-Wechsler. Der Zähler setzt sich um Mitternacht zurück.“: the Quota is a rolling 24 hours (`GLOSSARY.md`), not a day that ends at midnight, as the English says since 1.1.4.
- The Share menu's lines follow the English after 1.1.4: „Eine Nur-lesen-Seite, die jeder mit dem Link öffnen kann.“ and „Füg es in OBS als Browserquelle mit 1920 × 1080 hinzu.“, where the hand-off has „Eine Nur-lesen-Seite für Chat, Mods und Freunde.“ and „In OBS als Browserquelle hinzufügen. Diesen Link geheim halten.“

The lines #543 logged (Create Winnie's lead, Delete and complete, a Challenge's text past its limit) stay as that entry says. This is a copy change, not a token block.

**Why.** Spec #483 ("Terms"): the German starts from the hand-off's table, corrected to the binding terms and to the copy as it stands after 1.1.4; the maintainer reads it on staging.

**What the handoff needs to take it in.** `copy/strings-by-surface.md` and the German frames 6a 11 with these lines. Then this entry goes.

## 2026-12-05 · #549 · The Shared View's header takes its compact forms below `lg`; the Workspace's nav breaks onto a second row

**What changed.** The Shared View's header (`app/components/shared/shared-header.vue`, `shared-copy-link.vue`) shows "View only" and Copy link as their icons alone, and Play this myself! as an icon button with its name as its tooltip, from `sm` (640 px) up to `lg` (1024 px), where #498 did so below `sm` only. Each control keeps its words for a screen reader. Below `sm` the header follows frame 17b-phone (#672).

The Workspace's nav (`app/components/app-nav.vue`, `winnie-picker.vue`) below `sm` is the phone's one row the hand-off draws (frame 04-phone, #673). From `sm` up the nav is two groups, the wordmark with the picker and the controls, and where both do not fit on one row (about 640 to 860 px, longer in German) the controls drop to a second row at the right, with their words. The picker's name gives way first: it is cut with an ellipsis as far as the row needs, and its tooltip shows it whole, as it does for a name past 224 px. From about 860 px the nav is one row again, 76 px high. German's words are not shortened. This is a component change, not a token block.

**Why.** Spec #483 (story 32): German runs about 30 % longer, and at 640 to 1023 px the words did not fit on the one row. The Shared View's header was 757 px wide in English already and 807 px in German, and the Workspace's nav 996 px in English and 1024 px in German (with the longest name), so the pages scrolled sideways. The header has the compact forms the frames already draw for a phone, up to a laptop. The nav lets its controls wrap instead, as the spec asks ("fixes what breaks by letting text wrap or shortening the German, not by shrinking type"), so no control loses its words.

**What the handoff needs to take it in.** Frames 17b and 04 at a tablet's width with the header's compact forms, `03-components.md`'s `shared-header` with the `lg` breakpoint, and the Workspace frames' nav at 640 to 860 px with the controls on a second row. Then this entry goes.

## 2026-12-06 · #571 · The Changelog's rail: three lines per release, 0.9.0 named "Go Live", "Tell me on GitHub"

**What changed.** Each release in the Changelog's rail (`app/components/changelog/changelog-rail.vue`, frame CL-a's `<aside>`) is three lines: the version, the release's name, its date. Frame CL-a draws two, the version over "name · date". The name and every other line stay on one line, cut with "…" where they don't fit, with the full words as the line's title and in the link's text; every entry is 76 px high, What's next? included, which keeps its two lines. The 0.9.0 release file is named "Go Live", where the hand-off's sample gives the first release no name, so its card's heading and its rail entry show it. A press on a rail entry, and Back and Forward between releases, scroll the page there smoothly (CSS `scroll-behavior: smooth` while the rail is mounted, at once under Reduce motion), where the #466 entry had it scroll at once; it amends that entry. The link under the rail reads "Found a bug? Tell me on GitHub" and „Fehler gefunden? Sag’s mir auf GitHub“, where the hand-off has "Found a bug? Tell GitHub"; it goes to the same address. This is a component, stylesheet and copy change, not a token block.

**Why.** Spec #564 (stories 32 to 39): in German a name overflowed its entry to the right, the names didn't line up from entry to entry, 0.9.0 was the only release without a name, the link read as if GitHub were listening, and a click on a release snapped the page to it instead of scrolling there.

**What the handoff needs to take it in.** Frame CL-a and `Changelog.dc.html` with the rail's three lines and the cut name, the first release named "Go Live", and the link's new words in `copy/strings-by-surface.md`. Then this entry goes.

## 2026-12-06 · #569 · The picker reads "played" once a Winnie has been played

**What changed.** A Winnie's line in the Workspace's picker (`app/components/winnie-picker.vue`, `app/utils/winnie-picker.ts`) reads "created dd/mm/yy" („erstellt dd.mm.yy“) only until it is first played: its Total Timer runs, or it becomes Complete, also without its Total Timer ever running. From then on it reads "played dd/mm/yy" („gespielt dd.mm.yy“) with the day it was Last played (`GLOSSARY.md`): today while the Total Timer runs, otherwise the last day it started or stopped or the Winnie became Complete. Before, every Winnie read "created dd.mm.yy" there (spec #384, in place of the handoff's Won progress). This is a component change, not a token block.

**Why.** Spec #564 ("Created or played"): once a Winnie has been played, when it was made matters less than when it was last played. "played" and not "last updated", because a rename is not play.

**What the handoff needs to take it in.** Frame 08a and `03-components.md`'s `winnie-picker` with both lines, and `copy/strings-by-surface.md` with "played {date}" and „gespielt {date}“. Then this entry goes.

## 2026-12-06 · #572 · The Shared View has no "Total Timer" label and no count beside "Challenges"

**What changed.** The Shared View's summary (`app/components/shared/shared-summary.vue`) shows the Total Timer without the "Total Timer" ("Gesamt-Timer") label above it, and the list's heading (`app/components/shared/shared-view.vue`) stands without the count beside it ("8 Challenges", "1 Challenge", "0 Challenges"). Nothing replaces either. `SharedView.dc.html` draws the label above the timer (frame 17b) and `countLabel` beside the heading. The Total Timer keeps its accessible name, "Total Timer" / "Gesamt-Timer". The Landing's example run draws the same summary, so it loses the label too; it never showed the count. This is a component change, not a token block.

**Why.** Spec #564 (stories 42 to 44): both repeat what the card already says. The timer's face says what it is, and the progress line says how many Challenges are Won of how many.

**What the handoff needs to take it in.** Frame 17b and `SharedView.dc.html` (and `SharedViewP6.dc.html`) without the label above the Total Timer and without the count beside the heading. Then this entry goes.

## 2026-12-06 · #570 · The scrollbars are drawn in the app's look

**What changed.** The page and every scroll area in it (the picker's list, the menus, the popovers, the dialogs, the Changelog, the legal pages) draw one scrollbar, defined once at the end of `@layer base` in `app/assets/css/main.css`: `scrollbar-width: thin` and `scrollbar-color: var(--color-border) transparent` on every element, so a thumb in the theme's muted border colour (pink 300 in light, night 600 in dark) on a transparent track. The browser shapes the thumb and makes it stronger under the pointer. A browser without those properties (Safari) draws the same from the WebKit pseudo-elements: a 10 px bar, a pill-shaped thumb inset by 2 px, a little stronger on hover (`--color-border` mixed with 35 % `--color-text-muted`). The handoff has no scrollbar, so the browser's own grey bars were drawn. This is a stylesheet change, not a token block.

**Why.** Spec #564 (stories 20 to 25): the browser's bars only switch between light and dark and look foreign next to the clay.

**What the handoff needs to take it in.** A scrollbar in `03-components.md` (width, thumb and track colours in both themes, hover) and the reference CSS's rules for it. Then this entry goes.

## 2026-12-06 · #568 · The cog is a clay icon button, the avatar lifts, and the theme's third choice is System with a monitor

**What changed.** The settings controller's cog (`app/components/settings-controller.vue`) is the kit's icon button in its default colour and size (52px, the clay lip, the lift on hover, the press and the focus ring), as the Winnie card's ⋯ menu is, where #540 drew it as the ghost icon button. It amends the #540 entry. The account control's avatar (`app/components/account-control.vue`) keeps its picture or initial on Lilac and its Lilac lip colour, and takes the clay's lift on hover and press (R01, R02) through the icon button's `avatar` variant (`app/components/ui/button.vue`), where the handoff's avatar does not move. Its size, corner rounding and lip depth are the icon button's, 52px and 6px, as the cog's are, where the handoff's nav draws 48px (#629, #638, which replaced #568's 48px disc and 5px lip). The theme switch's third choice (`app/components/ui/theme-switch.vue`, `app/utils/theme-switch.ts`) reads "System" in English, where `06-copy.md` A3 has "Match system", and shows Tabler's `device-desktop` where the handoff has the Material `contrast` (the yin-yang). German already read „System“ (#549). This is a component and copy change, not a token block.

**Why.** Spec #564 (1.2.1 – Polish): the flat cog and the still avatar looked unlike every other icon control in the app, and "Match system" with a yin-yang did not say "my computer decides". The three choices now read alike.

**What the handoff needs to take it in.** `03-components.md`'s `site-nav` and `avatar` with the clay cog and the avatar's lift, every frame's nav with them, and `06-copy.md` A3, `05-assets.md`, `03-components.md`'s `theme-switch` and `copy/strings-by-surface.md` with "System" and a monitor icon. Then this entry goes.

## 2026-12-06 · #574 · The sign-in buttons in their brands' colours, both providers live, and the Copy dialog's sign-in with both

**What changed.** The sign-in button (`app/components/sign-in-button.vue`, `03-components.md` `provider-button`, frames 15b and 15c) is the kit's primary clay button filled with its provider's brand colour, Discord's Blurple `#5865F2` or Twitch's purple `#9146FF`, the same in both themes, with the provider's official mark (`assets/brand/discord-official.svg`, `twitch-official.svg`) and the label in white (`--p-white`). The hand-off draws it on the accent, and 15c's second button on Lilac, each with the Cocoa mark and the on-accent ink. Its lip is the fill darkened, `color-mix(in oklab, <fill> 72%, black)`, where the accent has a token of its own; the two colours and their lips are the `discord` and `twitch` variants of `UiButton` (`app/components/ui/button.vue`), not tokens. White has 4.61:1 on Blurple and 4.64:1 on the purple, so the label's colour did not have to move off white; the on-accent Cocoa would have 2.68:1 and 2.66:1. Twitch is a working sign-in, not the planned one of `03-components.md` (`aria-disabled`, dashed outline, "Soon" chip). The pair (`app/components/sign-in-pair.vue`) is 15c's: side by side, Discord first, the other dimmed to 45% and disabled while one redirects; where the two don't fit on one line they wrap, one under the other, which no frame draws. The Landing's hero and final call show the pair where frame 19a has Sign in with Discord and the "Soon" button, and the hero's nudge (S05) wiggles the two buttons one after the other, Discord first and Twitch when Discord's wiggle has ended, each the same 900ms wiggle, on the same 8s beat and under the same rules (not while the pair is hovered, focused or busy, asked again at Twitch's turn); where the two stack on a phone the order holds. The final call's pair does not wiggle. In the Copy dialog's sign-in (frames 04c and 04d, `app/components/shared/play-myself-prompt.vue`) the pair stands where Sign in with Discord stood, and the first of the three steps reads "Sign in" where the frame reads "Sign in with Discord". A sign-in that fails names its provider, "Couldn’t sign you in with Twitch.", where `06-copy.md` has Discord's sentence alone. It amends the #458 and #461 entries (no Twitch button on the Landing) and the #492 entry (the Copy dialog's one sign-in). This is a component change, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch): most streamers live on Twitch, so it is a way in beside Discord wherever someone signs in, and each button wears its brand's colour and official mark so that people find theirs at a glance. The two purples are close because they are the brands' own; the mark and the word tell the buttons apart. A step that named one provider would be wrong for half of the Viewers.

**What the handoff needs to take it in.** `03-components.md`'s `provider-button` and frames 15b, 15c, 19a, 04c and 04d with the two brand-coloured buttons, their white marks and their lips as tokens, Twitch as a working provider, the pair's stacked form on a phone, the step "Sign in", and `06-copy.md` with "Sign in with Twitch", "Redirecting to Twitch…" and "Couldn’t sign you in with Twitch." in both languages. Then this entry goes.

## 2026-12-06 · #576 · The sample Winnie holds Challenges from real runs

**What changed.** The Landing's Example run (`app/utils/example-run.ts`) and both pictures of How it works (`app/components/landing/landing-how-it-works.vue`) show a sample of their own where `LandingPage.dc.html`'s `DATA` has Elden Ring, Super Mario 64, Cuphead, Celeste, Dark Souls III, Hollow Knight, Hades and Tetris Effect. The Winnie is still "Kitty vs. the world", created 03.10.26, with the made-up Share Link, and holds, in this order: Overwatch ("Quick Play Role Queue, two wins back to back"), Pinned and running; Fortnite ("Ranked Duos"), Counter 1 / 2; Trackmania Nations Forever ("Beat 5 Fullspeed maps"), Counter 2 / 5; Dead by Daylight ("Escape with 3+ survivors"), Open with time on it; Pratfall ("Beat Level 1 and 2"), never started; Counter-Strike 2 ("Win a Competitive match"), Brotato ("Win a run on Danger Nightmare (co-op mod)") and Teamfight Tactics ("Top 4 three times, then win a Normal game"), Won. The Total Timer stands at 20:49:40, not 14:32:07. The script tells the handoff's story with its step timing: Overwatch is Won 3 s in; Pratfall starts and is Won 4 s later; Fortnite starts and its Counter reaches 2 / 2, which wins it; Trackmania Nations Forever starts and counts 3, 4, 5, which wins it; Dead by Daylight starts and is Won, which makes the Winnie Complete, 8 / 8, 43 s in; the Complete entrance plays for 9 s and the sample starts again. Between a Won and the next start nothing runs, so the Total Timer pauses there, as the handoff's does. How it works' Winnie picture shows Overwatch Running, Pratfall Ready and Counter-Strike 2 Won, where it shows Elden Ring, Cuphead and Hades. How it works' Challenge picture shows Fortnite with "Ranked Duos", its Counter at 1 / 2 and its Challenge Timer at the sample's 2:13:44, where it shows Super Mario 64, "All stars", 87 / 120 and 4:01:10, so one press of + wins it; its Variant is the same in every language, and the card's line names "a Counter like 1 / 2 wins". The sample is the same in every language. This is a component change, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch, stories 21 to 31): the handoff's sample read like a wish list of famous hard games, not like the challenges people run together.

**What the handoff needs to take it in.** `LandingPage.dc.html`'s `DATA`, `demo0` and `SCRIPT` with the new sample and script, and frame 19a's How it works and Example run drawn with them. Then this entry goes.

## 2026-12-06 · #575 · Every nav's sign-in is one Sign in with a menu of both providers

**What changed.** Every nav that offers a sign-in shows one "Sign in" button that opens the app's menu (`UiMenu`, 03-components.md `menu`) with Sign in with Discord and Sign in with Twitch, Discord first (`app/components/sign-in-menu.vue`): the Landing's nav (`landing/landing-nav.vue`), the Changelog's nav that the legal pages share (`changelog/changelog-nav.vue`) and the app nav's account control for a visitor on the signed-out Workspace and the error page (`account-control.vue`). Frame 19a's nav has Sign in with Discord, `03-components.md`'s `site-nav` "Sign in", and no frame draws a sign-in menu. The button is the kit's primary `UiButton` on the accent with a caret, as Share is, not a provider's brand colour. The menu's items are not the menu's text rows: each is the provider's sign-in button of the Landing's hero (`sign-in-button.vue`, the #574 entry), in its brand fill with its white mark and white label and the clay's lip, lift and press, at the nav's size (50 px), full width and one under the other in the menu's wide panel (340 px), where `03-components.md`'s `menu` has 44 px rows with a Material icon. They keep the menu's roles, names and keys. Choosing one starts its sign-in; while any sign-in of the page is on its way, from the menu or from a pair in the page, the button is busy with the spinner and "Redirecting to Discord…" or "Redirecting to Twitch…" and opens nothing. On a phone the busy button shows the spinner and "Sign in", the whole sentence staying its name, so the nav keeps one row; while busy it wears the brand fill of the provider it redirects to (Blurple or Twitch purple, white label and spinner, the hero buttons' variants), where idle it is the accent. The phone form that read "Sign in" with "Sign in with Discord" as its name (`compact`) is gone: the button reads "Sign in" at every width. It amends the #458 entry (the nav's "Sign in with Discord"), the #464 entry (`compact` on `SignInButton`), the #465 entry (the Changelog's Sign in with Discord) and the #497 entry (the Workspace's signed-out nav). This is a component change, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch, stories 3 and 20): Twitch goes wherever someone can sign in, and two brand-coloured buttons would not fit a nav's one row on a phone. One Sign in with a menu keeps every nav one row at every width and no nav with a Discord-only button.

**What the handoff needs to take it in.** `03-components.md`'s `site-nav` with Sign in as a menu trigger and its menu of the two providers' brand-coloured buttons, frames 19a, CL-a and the Workspace's signed-out nav with it, its busy state, and `06-copy.md` with "Sign in" as the nav's word in both languages. Then this entry goes.

## 2026-12-07 · #577 · Real game footage behind the Example run's Overlay

**What changed.** The Example run's Overlay part (`app/components/landing/landing-example-run.vue`, frame 19a's `data-ovworld`) plays seven short clips of real games behind the card, where the handoff has its busy CSS gameplay stand-in (`Gameplay.dc.html`) and the #531 entry has screenshots, which are gone. The clips are the maintainer's: League of Legends, Elden Ring, Fortnite, World of Warcraft, Counter-Strike 2, Falling Platforms and Fall Guys, 5 to 8 s each, made by `pnpm footage` (`scripts/footage/`) into `app/assets/footage/` as 1280 × 720, 30 fps H.264 MP4 without an audio track, about 1 MB each, each with a WebP still of its first frame and a record of their sizes, hashes and lengths (`footage.json`), and a note beside them that they belong to their publishers and are not under the repository's licence. The player (`landing-example-footage.vue`) is muted, inline, without controls and hidden from assistive technology. Each clip plays once through for its recorded length on the surface clock, and then the next fades in over it (`m.footageFade`, the #531 entry's `m.screenshotFade` renamed: opacity 0 to 1 over `--dur-land` on the in-out ease), in a loop, in an order shuffled once per page load (`exampleFootageAt`, `exampleFootageOrder`). Only the playing clip and the next are in the page. Where the Ambient tier is off, under reduced motion, with the ambient motion paused, or once a clip could not play, the still of the first clip of the shuffled order stays, and no clip is loaded. The Overlay's own component tests keep the three CSS stand-ins (`app/utils/gameplay.ts`). It replaces the #531 entry's screenshots and slideshow; the rest of that entry (no veil under the card, the sunken backdrop until a picture has loaded) stands. This is a component change and assets, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch, stories 38 to 46): over a still picture a visitor can't judge how the Overlay sits on a live stream (#516). The maintainer and the players visible in the footage have agreed to its publication.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with a slot for game footage behind the Overlay in place of the stand-in, and a moment for the clips' cross-fade in `04-motion-and-sound.md`. Then this entry and the #531 entry go.

## 2026-12-07 · #578 · The hero clip is the Overlay over four game clips, with hard cuts

**What changed.** The hero clip (`public/hero/`, made by `pnpm clip` with `scripts/hero-clip/`) shows the Overlay alone, over real gameplay, where frame 19c's `videoSpec` has "real gameplay with Winniebert reacting" and the #472 and #538 entries have four shots of the Example run (the Workspace card, the Shared View, the Overlay over the handoff's stand-in or a screenshot of Fall Guys, the Workspace card again). The capture (`capture.mjs`) films the Example run's Overlay at its source's 1920 × 1080 over a transparent background, as OBS lays it over a stream, from half a second before Trackmania Nations Forever starts to the Complete banner: Trackmania's Counter counts up to its Target and is Won, Dead by Daylight starts and is Won, and the Winnie is Complete. ffmpeg lays it over four of the Example run's games, Fortnite, Fall Guys, Falling Platforms and League of Legends, each from its start for 5.5 s and cut hard to the next (`cuts.mjs`), 22 s in all. The footage comes from the committed 1080p, 30 fps footage masters (`media/footage/`, `pnpm footage:masters`), the originals without their sound, not from the Example run's 720p clips (#577, `app/assets/footage/`): those, scaled up and encoded a second time, made the clip blocky. The loop is a hard cut back to the first frame too, where the #472 entry dips to the page's colour between shots and out and back in at the loop. Winniebert is not in the clip: he does not live on the Overlay (#193). The clip comes in four files where the #472 entry has two (`app/utils/hero-clip.ts`), and the video frame lists them as sources with a media query: a large screen (from 640 px) gets a 1920 × 1080 VP9 WebM, or a 1280 × 720 H.264 MP4 where the browser has no VP9, each under 4.5 MB; a phone gets a 1280 × 720 VP9 WebM or a 960 × 540 H.264 MP4, each under 2.5 MB. A browser downloads one of them, so the budget is per file, where the #472 entry asks for the two videos together under 6 MB. Each H.264 file has fewer pixels than its VP9 one: at the same size H.264 broke into blocks at more pixels. The poster is still the clip's first frame as a JPEG, now the Overlay over Fortnite's first frame, one for all four videos, and the check that it matches each video's first frame asks for an SSIM of at least 0.93 where #472 asked for 0.97: over busy gameplay VP9's first frame measures 0.94 to 0.96 against the JPEG, where the page's flat colours measured 0.98 (`scripts/hero-clip/run.sh`, `tests/build/hero-clip.test.ts`). The single poster and the light theme stand. It amends the #472 entry (the four shots, the dips, the soft loop, no recorded gameplay, the two files under 6 MB together) and replaces the #538 entry (the Overlay over a screenshot of Fall Guys). This is an asset and a script, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch): with real footage of the games behind the Example run's Overlay (#577), the clip at the top of the Landing can show what a viewer of a stream sees, the Overlay over gameplay, rather than the app's pages. Hard cuts keep each game's footage whole, and one Overlay run over all four cuts shows a Counter, two WON! stamps and the Complete banner in 22 s. On staging the clip over the 720p footage looked too poor: it has to stay compressed but look clearly better, and a lighter file for phones was welcome. A phone shows the frame some 1000 to 1200 device pixels wide, a large screen up to 2400.

**What the handoff needs to take it in.** Frame 19c's `videoSpec` with the Overlay alone over real gameplay, cut hard between four games and at the loop, Winniebert not in it, the poster as the Overlay over the first game's first frame, and a large screen's and a phone's files with a budget for each file, besides the single poster of the #472 entry. Then this entry, the #538 entry and the #472 entry go.

## 2026-12-07 · #584 · The admin panel, which the handoff does not have

**What changed.** The app has an admin panel at `/admin` that no frame of the handoff draws (`01-screen-index.md` has none): a layout of its own (`app/layouts/admin.vue`) in the Workspace's look with no Dialect, under the nav's no-winnies form (wordmark, settings, avatar), as the error page has it, in a frame as wide as the window, with its 16px padding (#857 entry below), where the Workspace's is 1080px, and its first page, the list of every Winnie across all Owners (`app/components/admin/admin-winnies.vue`): a raised card (`--card-radius`, `--shadow-raised-lg`) with a Mochiy heading and a plain table of Winnie, Owner, Created, Challenges and State on the kit's tokens, with 2px sunken rules between its rows. The Winnie state is a word in the row's text colour, not a `state-pill`: the pills of the Winnie states went with 1.1.1 (#499) and stay gone. The created date is two digits each in the language's order (`06/12/26`, `06.12.26`), as the Changelog's dates are, and UTC's day. A long name wraps inside its cell, and a table wider than its card scrolls inside it. The account menu (`account-control.vue`, frame 08c) gains "Admin" above Sign out for an Admin only, with the icon `shield`, whose four cuts are copied from the handoff's assets. That entry is a link: `UiMenuItem` (`03-components.md` `menu-item`) gains a link form (`to`), an `<a role="menuitem">` of the same look, keys and focus as the button item, with Space as its click. The panel is desktop-first: usable from 1280px, and on a phone it only does not break. This is a set of components, not a token block.

**Why.** Spec #566 (1.4.0 – Notes, stories 27 to 34 and 51 to 53): the maintainer needs a way to look into Winnies and Owners other than the database console (#116), and the spec rules a new design from Claude Design out: the panel is built from the app's kit, in the Workspace's look. A link in the menu, not a button that navigates, so the entry opens in a new tab and reads as a link to assistive technology.

**What the handoff needs to take it in.** Nothing has to: the panel is the maintainer's tool and no surface an Owner or a Viewer sees. If it should be designed, frames for the admin layout and its pages in `01-screen-index.md`, and `03-components.md`'s `menu-item` with a link form and the account menu with the Admin entry. Then this entry goes.

## 2026-12-07 · #581 · The Note's field counts softly, and the Workspace's note button previews in a popover

**What changed.** Frame 09a's Note, as built (`app/components/challenge/challenge-edit-card.vue`, `app/components/ui/text-area.vue`, `app/components/ui/note-button.vue`):

- The note field has no `maxLength` and no always-visible `n / 200`: like Game and Variant it takes any length, shows the counter from 190 characters, turns it Cherry past 200, and Save is refused on the field with "Keep it to 200 characters. This one has {count}." The label row is the kit's field label (`text-sm`, heavy, the text colour) with the filled `sticky_note_2` at the kit's 18 px, where 09a has 800 13px/1.3 muted and 17 px: the edit card's other labels are `UiTextInput`'s. The field has no placeholder: the spec's hint (#566 stories 2 and 5), "Anything chat should know. Shows on the Shared View. Shift+Enter starts a new line, Enter saves.", is the field's hint, the kit's muted message line under the field, where 09a has the first two sentences as the placeholder and "Shift+Enter for a new line" under the field. An error takes the hint's place.
- The Workspace row's note button previews the note in the note popover of 09b, not in the kit tooltip that WorkspaceP6 gives it (`data-tip`): the raised panel under the button, `menuIn` in, the note in 600 17px/1.5 with its line breaks kept (`white-space: pre-line`) and long words wrapped, at most 560 px wide. It has no heading, no Owner's initial, no arrow and no close button: the Workspace is the Owner's own. A resting mouse opens it after 300 ms (04-motion "Challenge notes"), leaving the button closes it.
- A click on the Workspace's note button pins the note open, as on the Shared View, where WorkspaceP6 opens the edit card at the note; the menu's Add note and Edit note open the card there. A second click, Esc or a press outside closes it, Esc with the focus back on the button.
- Focus on the button opens nothing; Enter or Space does, as a click. WorkspaceP6 and SharedViewP6 preview on focus too.
  This is a component change, not a token block.

**Why.** Spec #566: story 4 wants the counter and the over-limit message the other fields have; story 22 wants a note's line breaks kept and long words wrapped, which the kit tooltip does not do (centred `text-xs`, no line breaks, 450 ms); story 10 makes the button the preview, the menu the way to the editor (story 3); story 20 opens a note with Enter or Space, not on focus.

**What the handoff needs to take it in.** Frame 09a's note field with the soft counter and the over-limit message, and its label in the other fields' style; WorkspaceP6's note button with the note popover in place of `data-tip` and a click that pins it; and in `03-components.md` `note-button`, a note that focus alone opens nothing. Then this entry goes.

## 2026-12-07 · #583 · The Copy dialog says the notes come along in its "Comes with you" list

**What changed.** The Copy dialog (`app/components/shared/play-myself-prompt.vue`, for Play this myself! and for Duplicate alike) gets a line in "Comes with you" when at least one of the source's Challenges has a note: the filled `sticky_note_2`, the count ("2 notes", "2 Notizen") and under it "Notes come along too." ("Notizen kommen auch mit."), after the Challenges, the order and the Pins and the Counter targets. A source without a note has no such line, like Pins and Counter targets. The hand-off's footnote, "Notes come along too. Players and Discord stay with {Owner}. The original never changes.", is not built: the dialog has had no footnote since #508, it names no Owner (#184), and it has no Players, Discord or Losses to say stay behind. This amends the #489 and #508 entries, whose lists name what a Copy carries. This is a component change, not a token block.

**Why.** Spec #566, story 25: the dialog tells the Viewer that the notes come along, in a form that fits the dialog as it is today, which is a list of what a Copy carries with a count each.

**What the handoff needs to take it in.** In SharedViewP6's `play-myself-prompt`, a "Comes with you" line for the notes beside the Pins and Targets in place of the footnote's first sentence, and the footnote gone, as #508 already asks. Then this entry goes.

## 2026-12-07 · #586 · The admin panel's Owners and its nav, which the handoff does not have

**What changed.** The admin panel (#584 entry above) gains its second page, the list of every Owner at `/admin/owners` (`app/components/admin/admin-owners.vue`): the same raised card and plain table as the list of Winnies, with Owner, Email, Joined, Winnies and Admin, the acting Admin's own row marked "(you)". The role is a `UiSwitch` in its row, named "Admin, {name}"; the delete is a small ghost `UiIconButton` with the icon `delete` at the row's end. On the acting Admin's own row both are disabled. The delete asks first in a modal modelled on the Delete Winnie modal (frames 14a and 14c, `admin-delete-owner-modal.vue`): the Owner's name in the title, how many Winnies go in the body, the confirm held for a second (#507). Above the pages, under the nav, the layout gains a nav between them (`admin-nav.vue`): two links, Winnies and Owners, in the segmented look of the theme switch (`ui/theme-switch.vue`), the current page on the raised control colour and marked `aria-current="page"`. This is a set of components, not a token block.

**Searching, filtering and sorting (#833).** Above the list of Winnies a `UiTextInput` search (Winnies and Owners) beside the Profile's sort button (`profile-sort.vue`, #725), and under them a `UiSegmented` Game Mode filter (All, Standard, Gauntlet) beside the Profile's Winnie state chips (`UiFilterChips`); above the list of Owners a `UiTextInput` search (names and emails). A search or a filter that finds nothing says "No Winnies match." or "No Owners match." in the empty box.

**Why.** Spec #566 (1.4.0 – Notes, stories 44 to 49): the maintainer removes abandoned accounts and makes another Owner an Admin without the database console. The spec rules a new design from Claude Design out: the panel is built from the app's kit. The confirm follows the Delete Winnie modal because the spec names it as the model.

**What the handoff needs to take it in.** Nothing has to, as for the #584 entry: the panel is the maintainer's tool. If it should be designed, frames for the Owners page, its confirm and the panel's nav in `01-screen-index.md`. Then this entry goes.

## 2026-12-07 · #582 · The Shared View's note names no Owner, and opens under its pill

**What changed.** Frame 09b's note, as built (`app/components/ui/note-button.vue`, variant `broadcast`, in `app/components/shared/shared-challenge-row.vue`):

- The popover names no one: no "Note from kittyspeedruns" heading and no disc with the Owner's initial. The note is its only text. The pill's accessible name is "Note: {note}" (the Workspace button's), not "Note from {Owner}", and the public payload stays without the Owner.
- The popover opens under the pill, lined up with its left edge, on the popovers' shared placement (`useAnchoredPopover`), not under the row at 62px from its left edge with `width: min(560px, 70%)`: it is as wide as its note, at most 560px and never wider than the screen, and where there is no room below it opens above the pill, its arrow then on its lower edge. The arrow sits at 25px from its left edge, under the pill's middle, where 09b has it at 34px. The panel keeps 6px more from the pill than the menus' 12px, so the arrow does not touch it.
- The close button of a pinned note is the kit's ghost icon button at its small size, 38px with a 22px icon, where 09b has 36px and 20px.
- The row's spoken label gains no ", has a note": the Shared View's row has no label of its own (#435). The pill, named after the note, says it.
- Focus on the pill opens nothing; Enter or Space does, as a click (as on the Workspace, #581). SharedViewP6 previews on focus.
- A changed note lights the row with the change highlight and no chip, as a changed game, Variant or Target does (`snapshot-comparison.ts`).
- Below 640px the note opens inside its row instead, as frame 6a-09b-phone draws it (#672); what the bullets above say of the popover holds from 640px up.
  This is a component change, not a token block.

**Why.** Spec #566, as the maintainer decided on 2026-12-07: story 18 ("Note from {Owner's name}") is dropped, since no public surface names the Owner (#184). The spec builds the popover on the app's existing popover, whose placement is under its trigger. Story 20 opens a note with Enter or Space, not on focus; story 11 shows a note "as other changes do".

**What the handoff needs to take it in.** Frame 09b's popover without the heading and the initial disc, under the pill with the arrow towards it and the kit's close button, and SharedViewP6's pill named "Note: {note}" and opening on Enter or Space, not on focus. Then this entry goes.

## 2026-12-07 · #585 · The admin panel's Winnie page, which the handoff does not have

**What changed.** The admin panel (#584 entry above) gains a page per Winnie at `/admin/winnies/<id>` (`app/components/admin/admin-winnie-repair.vue`), reached from the Winnie's name in the list of Winnies, which becomes a link. It is the same raised card as the panel's lists: a small ghost "All Winnies" button back to the list, the Winnie's name as a Mochiy heading that `UiInlineEdit` renames (the Workspace summary's rename, #412, opened by a small "Rename" button or a click on the name), a small danger "Delete Winnie" button, a muted line with the Owner and the Winnie state as words, and a plain table of the Challenges in the Owner's order: Game, Variant, Note (its line breaks kept), Counter (`2 / 5`, or "No Counter") and Won (the word Won or Open), with a small ghost edit and delete `UiIconButton` at each row's end. The edit is a 660px `UiModal` with the edit card's fields (Game, Variant, Note with `sticky_note_2`, Target) and a `UiSwitch` for Won with a line under it, not the inline edit card of frames 06b and 09a. The deletes ask in the Workspace's own dialogs, unchanged: Delete Winnie (frames 14a to 14c, held, #507) and Delete Challenge with its "Delete and complete" variant (#423). This is a set of components, not a token block.

**Why.** Spec #566 (1.4.0 – Notes, stories 35 to 43 and 49): the maintainer repairs a Winnie without the database console, and the spec rules a new design from Claude Design out: the panel is built from the kit, the confirms with the Delete Winnie dialog as their model. A dialog, not the inline edit card, because the card is the Workspace row's (Face, grip, Dialect) and the panel edits Won with the fields; the Workspace's own delete dialogs because they already name exactly what goes.

**What the handoff needs to take it in.** Nothing has to, as for the #584 entry: the panel is the maintainer's tool. If it should be designed, a frame for the Winnie page and its edit dialog in `01-screen-index.md`. Then this entry goes.

## 2026-12-07 · #612 · The Profile, which the handoff does not have

**What changed.** A new page at `/profile` (`app/pages/profile.vue`, layout `app/layouts/profile.vue`), reached through "Profile" in the account menu, directly above Sign out (the `person` icon, which the handoff ships). It is in the Workspace's look with no Dialect, at the Workspace's width, under the nav of an Owner without a current Winnie (wordmark, settings cog, avatar), as the admin panel's. Under a Mochiy page heading it is a column of raised cards, one per part. Its first part, the Owner's Winnies at a glance (`app/components/profile/profile-winnies.vue`), is a grid of small raised cards, as many to a row as fit at 300px or more: the Winnie's name as a Mochiy heading that opens it, its Winnie state as a word with an icon in the state's ink (`radio_button_unchecked`, `timer`, `pause`, `emoji_events`; not the state pill, which has only its offline variant since #499), the kit's progress bar with "N / M won", "Created dd/mm/yy" and "Last played dd/mm/yy" (or "Never played") in small muted text, and the Total Timer in its bare row size. A press anywhere on a card opens the Winnie; hover lifts its shadow to `--shadow-raised-hover`. Without Winnies the part shows a sunken box with "No Winnies yet", a line and Create Winnie, which opens the Create Winnie modal. This is a set of components, not a token block.

**Why.** Spec #602 (1.5.0 – Make it yours, stories 47 to 53, 79 and 81): an Owner's own page with their Winnies at a glance, and later their Display name, Avatar, linked accounts and Delete account. The spec builds it from the kit, in the Workspace's look; the handoff has no frame for it.

**What the handoff needs to take it in.** The phone's Profile is drawn since 1.7.0 (frames 21a-phone to 21c-phone, built in #675, whose entry logs what still differs). Left: the desktop's frames of the Profile in `01-screen-index.md`, the page with its parts and the Winnie card with each Winnie state, the empty state, and the account menu's Profile item in frame 08c. Then this entry goes.

## 2026-12-08 · #615 · The Profile's linked accounts

**What changed.** The Profile gains a part "Linked accounts" (`app/components/profile/profile-accounts.vue`, with its container `profile-linked-accounts.vue`), a raised card as the Profile's other parts: a Mochiy heading, a muted line, and one raised row each for Discord and Twitch, in the sign-in's order. A row has the provider's official mark in white on a 44px disc of its brand colour (the sign-in button's Blurple and purple, the same in both themes), the provider's name as a Mochiy heading, and under it "Linked since dd/mm/yy" or "Not linked" in small muted text. On its right a row that is not linked has Link, the small provider button in the brand colour, which shows the spinner and "Redirecting to …" once pressed; with both linked each row has Unlink, the small secondary button with the `link_off` icon. With one linked there is no Unlink, and a muted line under the rows says that one account always stays. A link or an unlink that did not happen says why under its row, as the kit's field message in the danger colour. An unlink is confirmed by a success toast. This is a set of components, not a token block.

**Why.** Ticket #615 of spec #602 (stories 68 to 72): an Owner links their other provider after the fact and unlinks one of two. The spec builds the Profile from the kit; the handoff has no frame for it.

**What the handoff needs to take it in.** Frame 21a-phone draws the part with both linked at 390px (#675). Left: the desktop's frame of the part, and the part with one linked and with a refusal. Then this entry goes.

## 2026-12-07 · #607 · The menu's footer: Create Winnie stays in sight in the Winnie picker

**What changed.** The app's menu (`app/components/ui/menu.vue`, 03-components.md `menu`) has two parts: the list of items, which scrolls when the menu is capped at `min(70vh, 26rem)`, and a footer below it, which never scrolls, for any menu that wants one. The panel itself no longer scrolls. R04 lifts the items of both parts one by one, as it lifted the panel's children. The Winnie picker (`app/components/winnie-picker.vue`, frame 08a) puts Create Winnie in that footer, where frame 08a has it as the list's last item under a rule, scrolling with the Winnies: it is the nav's own Create Winnie button (Lilac's pinned fill, the add icon, the button's words), at a menu item's 44px and the menu's full width, a `role="menuitem"` that the keys reach as the menu's last stop. The rule above it goes. This is a component change, not a token block.

**Why.** Ticket #607 of spec #602 (#599, #600): with many Winnies, Create Winnie scrolled out of the picker's view or was cut off at its bottom edge. In the footer it is in sight however long the list and however far it is scrolled; the nav's button tells it apart from a Winnie.

**What the handoff needs to take it in.** `menu` in `03-components.md` with a footer below its scrolling list, and frame 08a with a long list and Create Winnie as the pinned button in the footer. Then this entry goes.

## 2026-12-07 · #607 · The Changelog's rail scrolls in itself

**What changed.** From 1024px the Changelog's rail (`app/components/changelog/changelog-rail.vue`, frame CL-a's `<aside>`) is never taller than the window less 9rem: 24px for its sticky top and room for the footer under the cards, so it rests at its 24px at the end of the page too. Only its list of releases scrolls inside it, in the app's slim scrollbar (#570); "On this page" above the list and "Found a bug? Tell me on GitHub" below it stay in view. The entry of the release being read is scrolled into view inside the list, never by scrolling the page, smoothly or at once under Reduce motion. Frame CL-a draws a rail as tall as its entries, which outgrew a 1080p window with the twelfth release. It amends the #466 and #571 entries. Below 1024px nothing changes. This is a component change, not a token block.

**Why.** Ticket #607 of spec #602, as the maintainer decided on 2026-12-07, after compies' Changelog rail: found in #566, where the rail's top sat off-screen at the page's end and "Found a bug?" could be reached only at the very end of the page.

**What the handoff needs to take it in.** Frame CL-a with more releases than the window holds, the rail capped to the window and its list scrolling. Then this entry goes.

## 2026-12-07 · #606 · The nav's sign-in menu says "With Discord", and German says "fertig"

**What changed.** The nav's sign-in menu (`app/components/sign-in-menu.vue`, #575) shows its two items as "With Discord" and "With Twitch" ("Mit Discord", "Mit Twitch"), where the frames draw the whole sentence. `SignInButton` takes its visible label from its caller (`label`); a menu item's name stays "Sign in with Discord" / "Sign in with Twitch", which holds the visible words, and the hero's and the final call's buttons keep the whole sentence. The busy "Redirecting to …" is unchanged. In German a Complete Winnie is "fertig" everywhere (the Winnie state, the Overlay's "Fertig!", the tab title, the spoken lines, the delete dialog, Run it again's toast, the Shared View and the admin panel), where the hand-off's German has "komplett" (`copy/strings-by-surface.md`). English keeps "Complete". This is a copy change, not a token block.

**Why.** Spec #602 (1.5.0 – Make it yours, stories 13, 15 to 17): the button that opens the menu already says Sign in, so each item said it a third time; people say "fertig". The glossary says so (#604).

**What the handoff needs to take it in.** The menu's items in `03-components.md` `provider-button` and the nav frames, and "Fertig" in the German of `copy/strings-by-surface.md`. Then this entry goes.

## 2026-12-07 · #608 · The Example run's tiles for friends and chat, and its Complete celebrates

**What changed.** The Landing's Example run (`app/components/landing/landing-example-run.vue`, frame 19a's `#lp-demo`) differs from the #530 entry in these places. Above its two extra views sits the line "Share your Winnie with your friends or your stream." ("Teile deine Winnie mit deinen Freund:innen oder deinem Stream.") in the sunken well of the section's own lead (`bg-surface-sunken` with `shadow-well`, a 28px radius, 16px by 28px of padding, 21px at weight 700). The two toggle buttons are two toggle tiles (`app/components/ui/toggle-tile.vue`), the Shared View's first: the kit's clay in the secondary button's colours on an 8px lip, a 32px radius, at least 300px wide (the full width, one under the other, on a phone), with the view's icon on a 64px accent disc, a big line in the display font at 28px ("For friends" / "Für Friends", "For chat" / "Für Chat") and the view's name under it at 16px, weight 700, muted ("Shared View" / "Zuschauer-Ansicht", "Stream Overlay" / "Stream-Overlay"). The tile for chat carries the stream frame's Live dot, 12px on the accent, beside its big line, on the `glow` loop, which stands still under reduced motion. A pressed tile holds the clay's press-down look, as a toggled-on button does, with `aria-pressed`; its name is both lines, "For chat, Stream Overlay". The rule of what opens is the #530 entry's, unchanged. When the sample Winnie first becomes Complete in a round (`exampleCelebrates` in `app/utils/example-run.ts`), whether by the script's last Won or the visitor's own, the Workspace card plays the Workspace summary's C02 after the Won's C01 and the rows' travel: Winniebert's double jump and burst, the confetti from the part's own particle layer and the progress flash; it has no Complete area, so nothing unfurls. The Shared View part, while it is open, plays C05: the confetti from its particle layer, the summary's gold ring, waving digits and progress flash; it has no Complete card, so nothing unfurls. The Overlay part keeps its Complete banner. A reset starts a new round, which celebrates again; a Won un-won and Won again in one round does not. Under reduced motion only the faces change. It amends the #530 entry, whose two buttons are the kit's `UiButton` in the look of Replay demo, the Overlay's first. This is a component change, not a token block.

**Why.** Spec #602 (1.5.0 – Make it yours, stories 1 to 12, #594): the two buttons looked like the run's controls, so a visitor didn't see that they show what their friends and their stream would see; and the moment a run is made for never played on the Landing. The handoff has no tile and no Example run Complete, so both are built from the kit and the Workspace's and Shared View's own moments.

**What the handoff needs to take it in.** Frame 19a's Example run with the line and the two tiles, the Live dot on the chat tile, and its Complete moment in `04-motion-and-sound.md`. Then this entry goes.

## 2026-12-07 · #613 · The Profile's Display name, which the handoff does not have

**What changed.** The Profile's second part (`app/components/profile/profile-display-name-field.vue`) is a raised card as the #612 entry's, with the Mochiy heading "Display name" and a muted line under it, then the kit's text input (`UiTextInput`) beside a primary Save button with the `check` icon (under it on a phone). The input's label is not drawn: the heading above names it, and the input carries the name itself. The counter and the over-limit message are the Winnie name field's (#172): `n / 30` within 10 characters of the limit, Cherry past it, and a refused save says why in Cherry and shakes the field. A save that went through says "Display name saved." in the field's Matcha success message, which is the announcement. This is a set of components, not a token block.

**Why.** Spec #602 (1.5.0 – Make it yours, stories 54 to 58 and 80): an Owner changes their Display name on the Profile, with the counter and the message the other fields have, saved with Enter or the field's button and announced. The handoff has no Profile, so it is built from the kit.

**What the handoff needs to take it in.** Frame 21a-phone draws the part saved at 390px (#675). Left: the desktop's frame of the part, with its counter and refusal. Then this entry goes.

## 2026-12-07 · #614 · The Profile's Avatar part, a choice group and a file button

**What changed.** The Profile gains its Avatar part (`app/components/profile/profile-avatar-picker.vue`), which the hand-off doesn't have, in the card of the #612 entry: the heading and a muted lead, then the Owner's Avatar on a 96px disc, the nav's `avatar` (03-components.md) at twice its size, with Lilac's fill and lip and the initial in the display font at 38px, beside the controls (on a phone #675's layout). The controls are a radiogroup of the Avatar's choices ("Sign-in picture", "Uploaded picture" once there is one, "Initial"), "Upload picture" as the kit's secondary button, "Remove picture" as its ghost button with the delete icon once there is an upload, and under them the field message as a hint of what an upload may be, or as the error that says why a picked file is refused. A picked picture shows on the disc as the preview, with "Save picture" (primary, the check icon) and "Cancel" (ghost) in place of the other controls. Two components of the kit are new. `UiChoiceGroup` (`app/components/ui/choice-group.vue`) is the theme switch (03-components.md `theme-switch`) without icons and without the reveal, for any list of choices, as the language switch is for the languages; its pills wrap where the row is too narrow, in a 25px radius (below 640px the list of `phone-part2.md`, #675). `UiFileButton` (`app/components/ui/file-button.vue`) is `UiButton` over a file input that is not shown and not focusable. The nav's avatar (`account-control.vue`) draws the Owner's Avatar, the uploaded picture, the sign-in picture or the initial, where 03-components.md has the provider's picture or the initial. This is a component change, not a token block.

**Why.** Ticket #614 of spec #602 (1.5.0 – Make it yours, stories 59 to 66): an Owner picks their Avatar on their Profile. The spec builds the Profile from the kit and asks for no new design; the hand-off has no control to pick a file with and no radiogroup beside the theme switch.

**What the handoff needs to take it in.** Frames 21a-phone and 21b-phone draw the part at 390px with each choice and the preview, and `phone-part2.md` the choice group's phone form (#675). Left: the desktop's frame of the part with a refusal, the choice group's pills and a file button in `03-components.md`, and `avatar` there with the uploaded picture. Then this entry goes.

## 2026-12-07 · #611 · The Shared View's Preview Card: Winniebert, three Challenges, the Total Timer, the footer, the Owner's language

**What changed.** The Shared View's Preview Card (`app/components/OgImage/shared-card.takumi.vue`) differs from frame 19d (`19d-og-winnie-*.jpg`, `OGCard.dc.html`'s `winnie` variant) and amends the #471 entry above, as #598 describes it:

- The wordmark's row has no state chip. In its place, at the wordmark's height and 250px in from the right, stand the games of the first three Challenges in the Shared View's order (Pinned, Open, Won, the Owner's order within each Group), one line each at 24px in the display font, cut short with an ellipsis at 460px, then "and more" ("und mehr") at 19px in `--color-text-muted` when the Winnie has more. A Winnie without Challenges has no list.
- Winniebert stands at the card's right, 190px wide, over the card's top edge: Locked in with the headband, or in Party with the crown once the Winnie is Complete, as the Landing's hero draws him, still. He is one SVG picture with the tokens' values written out (`app/utils/winniebert-picture.ts`), since the renderer reads no stylesheet; it has no grain and no inner shade. The name's lines end 760px from the card's left, short of him.
- The Total Timer's well is back, smaller than the frame's (96px high, 58px digits, a 58px disc), with the value as it stood when the card was made and no sign of running: the disc is `--p-pink-200` with the timer icon and the digits are in the ink, never the running pink; once Complete the disc is Butter with the trophy and the digits `--color-won-text`, as the frame's Complete card. The pips are 32px and the bar 28px, beside it. A Winnie without Challenges shows "No Challenges yet" beside the well.
- The Complete stamp sits under Winniebert at the card's right, tilted -6°, 68px high at 36px, where the frame puts it over the wordmark's row at 84px; it reads "Complete!" ("Fertig!").
- Under the card, centred, a line in `--color-text-muted` at 22px: "Check Winnies for the full run!" ("Für mehr Infos direkt auf Winnies nachschauen!"). The frame has none.
- The card's words, its alt line and the Shared View's text tags speak the Owner's chosen language, English if they chose none; the frame's are English. The names stay the Owner's own words.
- Paddings and gaps are tightened to make room: 36px above, 30px below, 14px between the rows, the card's own 28px by 40px.
  This is a component change, not a token block.

**Why.** Spec #602 (1.5.0 – Make it yours, stories 38 to 46) and #598: the card was thin where people see the link, and said nothing of what Winnies is. The Total Timer as it stood is a fact of the moment the card was made, so it comes back without anything that claims the present, which #189 still rules out (the running ink and icon, the running pip, the live chip). The glossary and ADR 0008, as amended: a Shared View's Preview Card speaks its Owner's language.

**What the handoff needs to take it in.** Frame 19d's Winnie card with the list at the wordmark's height, Winniebert over the card's edge, the still Total Timer, the stamp under him and the footer line, in English and German. Then this entry and the #471 entry go.

## 2026-12-08 · #616 · The Profile's Delete account part and its confirm

**What changed.** The Profile gains its last part, Delete account (`app/components/profile/profile-delete-account-panel.vue`), which the hand-off doesn't have, in the card of the #612 entry: its heading in `--color-danger-text`, a muted lead, and "Delete account" as the kit's danger button with the delete icon. Its confirm is the Delete Winnie modal of frames 14a to 14c (Cherry's disc with the delete icon, the held danger action, "Deleting…", the error box and Try again) with the title "Delete your account?" and a body that names how many Winnies go with their Challenges and that their Share Links and Overlays, in OBS too, show that they're gone. An Admin's part has no button: its lead is the sentence that an Admin can't delete their own account. After the delete, the Landing shows the success toast "Your account is deleted." This is a component change, not a token block.

**Why.** Ticket #616 of spec #602 (1.5.0 – Make it yours, stories 73 to 77): an Owner deletes their account on their Profile, asked first as the Delete Winnie modal asks. The spec builds the Profile from the kit and asks for no new design.

**What the handoff needs to take it in.** Frames 21a-phone and 21c-phone draw the part and its confirm with many Winnies at 390px (#675). Left: the desktop's frame of the part, the Admin's part, and the confirm with none and one Winnie. Then this entry goes.

## 2026-12-08 · #618 · The Winnie settings in two dialogs, and Track losses for the whole Winnie

**What changed.** The Winnie settings live in two dialogs instead of the Settings tab beside Challenges (frames 01a, 01b). "Winnie settings…" in the Winnie's menu (`winnie-overflow-menu.vue`, after Duplicate Winnie, where 01b has "Winnie settings") opens the kit's modal (`app/components/winnie/winnie-settings-modal.vue`), since #727 in the wide settings size of frame 20a (see the #727 entry), with the settings disc and the title "Winnie settings", the 01a header's line "Only you see these. Changes save on their own." as its subtitle, the settings in groups, and Done as its one action; each change saves on its own, and the kit's field message beside Done says "Saved." or why a change was not saved. The Create Winnie dialog (frames 13a to 13e) gains "Advanced settings" under the name: the kit's ghost button, small, with `tune` before it and the expand icon after it (#727), a disclosure collapsed whenever the dialog opens, which shows the same settings in the same groups (`app/components/winnie/winnie-settings.vue`). A setting is a row of 20a's `setting-list` (`winnie-setting-row.vue`, #727), with the kit's `UiSwitch` where 01a has its 68px switch with an icon in the knob. Track losses is one switch for the whole Winnie, with `heart_broken` on its disc, instead of 06b's "Track losses" / "Stop tracking losses" in each Challenge's menu; its line under the title ("Every Challenge gets a Loss counter. Losses never change Won or Complete. Off by default.") is ours, as the hand-off has none. This is a component change, not a token block.

**Why.** Ticket #618 of spec #603 (1.6.0 – Keep score, stories 1 to 7): the run stays the Workspace's only view, so the settings open in dialogs; the maintainer wants one Track losses per run, not one per Challenge. The spec builds the settings from the kit and asks for no new design.

**What the handoff needs to take it in.** Frames of the Winnie settings dialog and of Create Winnie with Advanced settings open, a `settings-section` row for Track losses with its line, and 06b without the Challenge menu's items. Then this entry goes.

## 2026-12-08 · #621 · The Counter past its Target: the frame's Butter well, a popped sticker, the Overshoot as the field's description

**What changed.** The Counter past its Target (`app/components/ui/counter.vue`, `app/components/shared/shared-challenge-row.vue`, `app/components/overlay/overlay-row.vue`) follows frame 07a as its three prototypes draw it (`WorkspaceP6.dc.html`, `SharedViewP6.dc.html`, `OverlayFrameP6.dc.html`), and differs from the rest of the hand-off in these points:

- The well past its Target is Butter (`--color-complete` on `--color-complete-lip`), as the three frames draw it. `03-components.md` (`counter`, "over target: Matcha + gold ring") and the reference CSS (`.w-counter.is-over`) keep the well Matcha with a ring of `--color-highlight-gold`, and the counter card's sticker reads "+3 over" where the frames' reads "+12". The frames win, as for the counter since #319.
- A step up that lands past the Target pops the sticker (the engine's `pop`, at 1.8 when the sticker first appears and 1.35 after), as the Workspace prototype's `step` does. `04-motion-and-sound.md` asks for the sticker recipe there, which ends tilted 12° on a sticker that rests at 8°. The prototype's gold burst from the sticker (12 particles on the first step past, then 6) and its cues `counter.overflow` and `counter.over` are not built: the sound table has neither cue. The Shared View and the Overlay play nothing for the sticker; a count that changes rolls on the Overlay as before.
- The Overshoot's words are the description of the count's field on the Workspace ("12 over target", and "At target" at the Target), which stays a typeable field; the prototype's well is a `status` named "Counter: 132 / 120, 12 over target". On the Shared View and the Overlay they are visually hidden text in the well ("12 over target"), where the prototypes write them into the row's `aria-label`; neither row has one.
- The Landing's two Counters follow the same rule: "Try the Counter" in How it works and the Example run's rows count on past their Targets, with the Butter well and the sticker. No Landing frame shows it.
- On the Workspace, the step or typed count that reaches the Target plays C01 as Mark Won does (`app/components/challenge/challenge-counter.vue`, `winsByCount` in `app/utils/win-motion.ts`): the row's jelly, the Face's pop, the fountain and Winniebert's Cheer, then R17's travel to the Won Group, beside R24's well jelly. A step past the Target, or any count while the Challenge stays Won, plays no C01. `04-motion-and-sound.md` gives C01 to Mark Won alone and the Counter at its Target only R24, and the prototypes' `step` plays only R24.
  This is a component change, not a token block.

**Why.** Ticket #621 of spec #603 (1.6.0 – Keep score, stories 21 to 29): a Counter counts on past its Target, with the look of frame 07a on the three surfaces and a spoken value that says how far over it is, and only the step that reaches the Target plays the Won moment (C01, story 26). The Workspace's Counter is typeable (#417), so its words go where a field's go. The Landing's Counters are the app's own component on the shared rules, so they change with them.

**What the handoff needs to take it in.** `03-components.md` and the reference CSS with the Butter well and the "+n" sticker of the frames; `04-motion-and-sound.md` with the pop in place of the sticker recipe, and either the burst and its two cues in the sound table or neither; a Landing frame with a Counter past its Target, or a line that it stops at it; C01's trigger in `04-motion-and-sound.md` as "Mark Won, or the Counter step that reaches the Target". Then this entry goes.

## 2026-12-08 · #622 · Still running?, a question the handoff does not have

**What changed.** The Workspace gains a dialog (`app/components/winnie/still-running-modal.vue`, shown by `app/components/workspace-still-running.vue`), which the hand-off doesn't have. It is the confirm dialog of frames 13 and 14 (`UiModal`): Pinned's disc with the `timer` icon, the title "Still running?" ("Läuft noch?"), no subtitle (#819), and two lines of body, since when only the Total Timer has run and what Pause does, which names the same moment (a time of day, with the day when that was not today). Its two actions take the place of Cancel and the action: "Keep running" ("Weiterlaufen lassen") as the kit's ghost button, first and with the first focus, and "Pause" ("Pausieren") as its primary button with the `pause` icon, clicked, not held. Esc, the scrim and the close button count as Keep running. It opens by itself once the shown Winnie's Total Timer has run for 30 minutes with no Challenge Timer running, waits while another dialog is open, and closes by itself when the tab learns that the question was answered elsewhere, a Challenge Timer started or the Winnie was paused. This is a component change, not a token block.

**Why.** Ticket #622 of spec #603 (1.6.0 – Keep score, stories 30 to 38): a forgotten Total Timer asks before it counts on, and nothing pauses without the Owner. The spec builds it on the app's confirm dialog and asks for no new design.

**What the handoff needs to take it in.** A Still running? frame at 1440 in `01-screen-index.md`, in both themes and languages, with its two actions and the two forms of its first line; 20d-phone draws only the phone's sheet (#674). Then this entry goes.

## 2026-12-08 · #619 · The Loss counter: the kit's small danger button, its name, and its motion

**What changed.** The Loss counter of frame 06a (`app/components/ui/loss-counter.vue`, in the Challenge row's `losses` slot before the Counter) differs from `WorkspaceP6.dc.html` in these points:

- It is the kit's small danger button (`UiButton`, `danger`, `sm`: 38px, `--color-danger-surface` on the `--color-danger` lip) with `heart_broken`, the count and its word. The prototype's button also draws a 2px `--color-danger` ring inside its edge, which the kit's button has not. Locked on a Won Challenge it is the kit's focusable disabled button (#510): dimmed, no lip, a Tab stop whose tooltip "Won. Losses are locked in." describes it; the prototype's is `disabled`, not dimmed, and loses its lip.
- Its name starts with what it shows, so that the visible text is part of it (axe, `label-content-name-mismatch`): "31 losses. Record a loss for Elden Ring.", and locked "17 losses, Hades", where the prototype's are "Record a loss for Elden Ring. 31 so far." and "17 losses. Won. Losses are locked in.".
- A recorded Loss pops the icon (1.4 → 1), rolls the count (R23) and shakes the counter (R33 at its full amplitude), as the prototype's `recordLoss` shakes the button. `04-motion-and-sound.md` asks for the row's shake at half amplitude, which the engine's R33 cannot play. The prototype's crumbs from the button, the Face's jelly and the cue `loss.record` are not built: the app has no sound. An undone Loss rolls the count down.
- A recorded Loss is also said in the Workspace's live region ("Loss recorded for Elden Ring. 1 so far."), and so is one the toast's Undo took back ("Loss taken back. Elden Ring is at 0."). The toast is the prototype's.
  This is a component change, not a token block.

**Why.** Ticket #619 of spec #603 (1.6.0 – Keep score, stories 8 to 15, 19 and 20): the counter is built from the kit, a locked control keeps its focus so its tooltip can say why (#510), a name must hold the text it shows, and a recorded Loss is announced in the Workspace's live region.

**What the handoff needs to take it in.** `03-components.md`'s `loss-counter` as the kit's danger button with its locked state, the names above in `copy/strings-by-surface.md`, and `04-motion-and-sound.md`'s Loss counter row with the counter's shake and without the cue, or a sound for the app. Then this entry goes.

## 2026-12-08 · #620 · Losses on the Shared View and the Overlay

**What changed.** The Shared View's row (`app/components/shared/shared-challenge-row.vue`) and the Overlay's row (`app/components/overlay/overlay-row.vue`) show a Challenge's Losses while its Winnie tracks them. They differ from `SharedViewP6.dc.html` in these points:

- The Shared View's pill is the prototype's (`heart_broken`, the count and its word on `--color-danger-surface` with the 2px `--color-danger` ring inside, before the Counter), but every row shows it while the Winnie tracks Losses, at 0 too: Track losses is the Winnie's switch (spec #603), where the prototype draws it only on the Challenges that track their own. It is read as its text ("31 losses"), not as a `role="img"` with that name, and the row has no `aria-label` to repeat it in.
- A new Loss rolls the number (R23) and gets the change highlight (B01) with the chip "31 → 32 losses" ("31 → 32 Niederlagen"), as a Counter step gets "87 → 88". The prototype has no Loss change. The live region says nothing about it, as it says nothing about a count.
- No Overlay frame draws Losses. The Overlay's row shows the Shared View's pill before the Counter, in the Overlay's 21px digits and with less padding, without the visible word: a visually hidden "losses" follows the count, as the card is narrow. A Loss rolls the number there too.
  This is a component change, not a token block.

**Why.** Ticket #620 of spec #603 (1.6.0 – Keep score, stories 16 and 17): a Viewer and a Streamer see each Challenge's Losses while the Winnie tracks them, and a new one arrives as any other change does.

**What the handoff needs to take it in.** Frame 06a on the Shared View with the pill on every row and its change chip, `copy/strings-by-surface.md` with the chip's words, and an Overlay frame with Losses. Then this entry goes.

## 2026-12-08 · #623 · The Discord notifications in the Winnie settings dialogs

**What changed.** The Discord notifications (frames 02a to 02e, `app/components/winnie/winnie-discord-settings.vue`) sit under Track losses in the Winnie settings (`winnie-settings.vue`), so in both dialogs of #618: the Winnie settings dialog saves each action on its own, and the Create Winnie dialog's Advanced settings keeps the webhook and its switches until Create sends them, its test message sent along before the Winnie exists. The frames' section follows: the Discord mark on its disc, the title, its line and the status chip; the raised card with the webhook's field, its hint and "Where do I find this?"; the saved webhook as the masked well with Send test message, Replace and Remove; the test message's two outcomes; and "Send a message when…" with its switches, locked with their line until a webhook is saved. It differs in these points:

- The saved webhook shows only its last four characters ("discord.com/api/webhooks/…••••••Xk3Q"); 02c also shows the start of the webhook's id. The write-only line has no saved date.
- Two switches, a Won Challenge and a Complete Winnie, drawn as the Winnie settings' rows (`winnie-setting-row.vue`). 02c's Gauntlet and Confirmation rows, "What gets posted" and "Recent deliveries" are not built.
- "Where do I find this?" links to Discord's own page on webhooks and stays in the card's corner while the field shows; Replace shows the field again, with "Keep current" beside Save, and Esc in the field keeps the current webhook and leaves the dialog open.
- Remove asks first in place, in a Cherry box under the masked well ("Remove this webhook? Notifications stop right away."), with the focus on its confirming button; the hand-off has no question.
- Copy the hand-off has none for is ours: a 404 without Discord's message, any other status, no answer in time, "Removing…", the refusal when no webhook is saved, and the test message's own text. German follows the glossary: "die Winnie", "fertig".
  This is a component change, not a token block.

**Why.** Ticket #623 of spec #603 (1.6.0 – Keep score): the Winnie settings open in dialogs (#618), so the Discord notifications go there, and only the last four characters of a stored webhook ever leave the server. The spec builds two events; the others have no ticket.

**What the handoff needs to take it in.** Frames 02a to 02e inside the Winnie settings dialog and under Create Winnie's Advanced settings, with the masked well by its last four, the two switches, the remove question and the extra outcomes. Then this entry goes.

## 2026-12-08 · #624 · Discord posts and the pause: a warning dot for the delivery log, the sticky toast and the tab badge

**What changed.** The Discord notifications post each Won and the first Complete (#624). Frames 02d, 02f and 02g draw what an Owner sees of the posts; the app shows less, and differently:

- No delivery log ("Recent deliveries", 02d, 02g). The Discord notifications keep only Discord's last answer to a failed post, and the failures in a row.
- No sticky toast with Fix it in the Workspace (02f) and no badge on a Settings tab (02f, 02g): the Winnie settings are a dialog, not a tab (#618). In their place, while posting is paused, a warning dot (`--color-danger`, 14px with a 3px `--color-surface` ring) sits on the Winnie's menu button and a smaller one (10px) after "Winnie settings…" in its menu (`winnie-overflow-menu.vue`). A screen reader hears "Discord notifications are paused." with both. The dot shows on the Owner's next read of the Winnie, such as coming back to the tab, since the posts run after the Won's answer.
- 02g's banner shows only once posting is paused, after 10 failures in a row, not after the first: it says since when, what Discord last answered and how posting goes on ("The last 10 didn't reach Discord, so posting is paused since 08/12/26, 13:20."). It keeps the banner's look, its `sync_problem` disc and its two buttons, Replace webhook and Send test message. The status chip says "Failing" with the hand-off's colours.
- The posts are plain message text in the Owner's language, with the Share Link on its own line: "Hades is Won in Kitty vs. the world! Challenge Timer 0:52:40 · 3 / 8 won." and "Kitty vs. the world is Complete! All 8 Challenges Won, Total Timer 14:32:07.", where 02d's preview has no Challenge Timer and no link.
  This is a component change, not a token block.

**Why.** Ticket #624 of spec #603 (1.6.0 – Keep score, stories 51 to 60): the spec builds no delivery log, no sticky toast and no tab badge (Out of Scope) and asks for the warning dot in their place; a post names the Challenge Timer and carries the Share Link so that Discord unfolds the Preview Card.

**What the handoff needs to take it in.** A paused state of 02g without the log, the warning dot on the Winnie menu's trigger and on its Winnie settings entry, and the posts' words in `copy/strings-by-surface.md`. Then this entry goes.

## 2026-12-08 · #632 · The info popover: a field's explanation behind an info icon

**What changed.** `UiInfoPopover` (`app/components/ui/info-popover.vue`) is an info icon beside a label whose explanation opens in the handoff's tooltip bubble (R10, `UiTooltip`). A field's text input takes it as `info`, beside its label; the edit card's and the admin's Target use it where the handoff draws the hint "Add a number to count progress" under the field, and the edit card no longer swaps it for "Shows a counter like 0 / {target}". The icon is `info` at `--icon-md` (22px) in `--color-text`, where the field hint's is `--icon-sm` in `--color-text-muted`. Beside hover and the keyboard's focus, a tap toggles the bubble and a press outside closes it (`UiTooltip`'s `pressToggles`), since a touch screen has no hover. This is a component change, not a token block.

**Why.** Spec #629: the hints that explain a field move into a popover next to it, so the forms stay tidy, and the old info icons were too pale to notice. The spec rules out a new design from Claude Design, so the popover is built from the kit's tooltip and tokens.

**What the handoff needs to take it in.** An info-icon component in `03-components.md` (size, colour, focus ring, and the tap behaviour), with the Target's hint drawn behind it in frames 06b and 06c. Then this entry goes.

## 2026-12-08 · #639 · The hero's headline and buttons rise in after the wordmark, and an arrival at a section glides there from the top

**What changed.** Two moments the handoff doesn't have:

- On the Landing (`app/components/landing/landing-hero.vue`), the headline ("Challenge-Runs, aber als Party.") and the sign-ins under it, or My Winnies, are out of sight until S03's letters have landed, then rise in one after the other, 80ms apart, with `stagIn`'s keyframes and timing (`--dur-land`, `--ease-bouncy`): the engine's recipe `m.heroRise`, held from the first paint by the on-load pose `[data-pose="hero-rise"]` (`main.css`). The handoff's S03 shows them from the start. Under Reduce motion, and on a later visit of the Landing in the same page load, when the wordmark doesn't drop, they are there at once. #650 replaces this rise with the Landing's entrance: see its entry.
- An arrival at an address with a section, from outside (a link, a reload) or from within the app (the Changelog's releases, the Landing's sections), shows the page at its top and then scrolls smoothly to the section once the page has laid out; under Reduce motion it jumps straight there. On a page load an inline script in <head> takes the hash out of the address before the browser can jump (`SECTION_ARRIVAL_SCRIPT`), and puts it back through the router once the page has loaded (`plugins/section-arrival.client.ts`); the router's scroll (`app/router.options.ts`, `utils/section-arrival.ts`) does the rest. A section of the page already open glides from where the page is, Back and Forward keep their place. It amends the #571 entry, whose page opened at a release's address landed there at once.

This is an engine and component change, not a token block.

**Why.** Ticket #639 of spec #629 (1.6.1 – Feinschliff, stories 11 to 13, 25 and 26): the headline and the buttons sat there before the wordmark had arrived, and a link to a section landed on it without the page ever being at the top, so the reader didn't see where on the page they were.

**What the handoff needs to take it in.** The headline and buttons' entrance after S03 in `04-motion-and-sound.md` (a moment of its own or a part of S03), and the arrival at a section as a written rule. Then this entry goes.

## 2026-12-08 · #631 · What's new, a dialog the handoff does not have

**What changed.** The Workspace and the Profile gain a dialog (`app/components/whats-new/whats-new-modal.vue`, shown by `app/components/whats-new/whats-new.vue`), which the handoff doesn't have. It is the app's dialog (`UiModal`) in its 660px width, with no disc beside the title "What’s new" ("Was ist neu"). Its body is Winniebert at 96px with the Cheer face, centred, then one card per Release the Owner hasn't seen, newest first, in a list that scrolls on its own (at most 56% of the window's height, 560px), so the actions stay in view under three long Releases. A card is the sunken well of Play this myself!'s "starts fresh" box (radius 30, `--shadow-well` and a 3px border ring): the version in the display font at 32px, the name in the display font at 18px with the Changelog's dot after it, the date with its `calendar_today` icon in the muted colour, then the notes as the Changelog draws them (`ChangelogNotes` and the prose components, at their Changelog sizes). Its two actions take the place of Cancel and the action: "Full changelog" ("Zum Changelog") as the kit's ghost button with the `arrow_forward` icon, a link to the Changelog, and "Got it" ("Alles klar") as its primary button, with the first focus. Esc, the scrim, the close button and both actions close it. It opens by itself once per page load, never on top of another dialog and never while Still running? asks. This is a component change, not a token block.

**Why.** Ticket #631 of spec #640 (1.6.2 – Was ist neu, stories 9 to 28): after a Release an Owner sees what's new without looking for the Changelog. The spec builds it from the existing kit (dialog, card, Winniebert) and asks for no new design.

**What the handoff needs to take it in.** A What's new frame at 1440 in `01-screen-index.md`, in both themes and languages, with one Release and with three, and the notes' sizes inside a dialog; 20e-phone draws only the phone's sheet with one Release (#674). Then this entry goes.

## 2026-12-08 · #650 · The Landing arrives piece by piece, and its sections as they scroll in

**What changed.** The Landing (`app/components/landing/`) comes in one piece after another, where the handoff's S03 drops only the wordmark and shows the rest from the start. It replaces #639's rise of the headline and buttons (`m.heroRise`, the pose `[data-pose="hero-rise"]`):

- The engine's new recipe `m.landingEnter(el, kind, delay)` plays one piece's entrance on the responsive tier, at `--dur-stamp` (900ms), held out of sight until its delay (`fill: backwards`). Its kinds: `drop` falls from 120px above, squashes on landing and bounces once, with S03's letter keyframes scaled to a block (`--ease-out`); `rise` comes up 64px from .94; `left` and `right` slide in 120px from their side, tilted 5°; `arrive` slides in from 70% of its width to the right, tilted 8°. All but `drop` run on `--ease-bouncy` from a single start to rest, so the spring's overshoot is the bounce.
- The hero (`landing-hero.vue`), with the wordmark's drop (`m.heroEntrance`, from the moment S03 starts): the headline ("Challenge runs, but make it a party.", "Challenge-Runs, aber als Party.") drops at 570ms, as S03's third letter falls, and the sign-ins under it, or My Winnies, at 690ms, both while the letters still fall. At 850ms Winniebert's column arrives from the right with his chips, his and their loops playing as they come into view. The buttons are in place about a second after the drop started and take presses while they come in.
- Below the hero (`useLandingEntrance`, `utils/motion/entrance.ts`), each part that names an entrance (`data-entrance`) waits out of sight (`[data-entrance-wait]`, opacity 0) until it comes 40px into the view from its bottom edge, then comes in once: never before 1150ms after the drop started, so the hero clip, which peeks in at the bottom, comes after Winniebert, and at least 80ms after the part before it. A page load that starts away from the hero (a link to a section, a reload further down) skips the 1150ms: its parts come in as they are in view. A part already passed in a scroll comes in when it is reached, a part that came in stays. The parts: the hero clip's frame (`rise`); each section's heading (`drop`) and its lead (`rise`); How it works' Challenge card (`left`) and Winnie card (`right`); the Example run's controls, Workspace, share line and two tiles (`rise`); the final call's card (`rise`) and each Face over its headline (`drop`); the footer (`rise`).
- From the first paint the hero's parts (`[data-pose="hero-entrance"]`) and the parts below (`[data-entrance]`) are held out of sight by the on-load pose (`main.css`) until the surface is ready, with its 3s safety. The entrance plays once per page load: a later visit of the Landing in the same load shows everything at once, as does Reduce motion, and Reduce motion switched on midway shows every part still waiting. Without scripts everything is there. Only opacity and transform move, so section links and the arrival at a section (#639) land where they did.

This is an engine and component change, not a token block.

**Why.** Ticket #650 of spec #640 (1.6.2): the wordmark dropped alone and the rest of the page sat there, and the headline and buttons rose in plainly once it had landed. The Landing should arrive in order, wordmark, headline and buttons, Winniebert, the clip, bouncy like the rest of the app, and its sections should come in as they are reached.

**What the handoff needs to take it in.** The Landing's entrance in `04-motion-and-sound.md`: `landingEnter`'s kinds with their keyframes and timing, the hero's order and delays as a part of S03 or a moment after it, and the rule for the parts below the hero (in view, the clip's turn, the stagger, once per page load), with which part uses which kind. Then this entry and #639's first point go.

## 2026-12-08 · #630 · The clay cursors are the export's PNGs, not its SVGs

**What changed.** The cursors (`app/assets/css/cursors.css`, the pictures in `public/cursors/`) are the export's PNGs only: the 32px PNG at its hotspot, and the 32px and 64px PNGs as 1× and 2× in `image-set` (and `-webkit-image-set`), with the system's cursor last, as the export's `cursors.md` writes them. The SVGs stay in the handoff folder (`docs/design_handoff_winnies/cursors/`) and the app never names them. This is a stylesheet change, not a token block.

**Why.** Spec #640 says each cursor comes "as SVG at 32 × 32 with PNG at 32 and 64 as fallback"; the export (#642) delivers the three files per cursor and writes the CSS with the PNGs alone. The build follows the export, which is the design's source of truth (ADR-0001): browsers draw a PNG cursor the same everywhere, and `image-set` keeps it sharp on a sharp screen without the SVG.

**What the handoff needs to take it in.** Nothing: `cursors.md` already writes the PNGs. The entry records where the build differs from the spec's wording; it goes once `cursors.md` names the SVGs in its CSS, and the build follows.

## 2026-12-09 · #662 · The edit card's ring over its shadow, and a digits-only Target

**What changed.** The edit card (`app/components/challenge/challenge-edit-card.vue`) lists its 3px focus-coloured ring before `--shadow-raised`, where `WinniesWorkspace.dc.html`'s `data-editcard` lists it after: the ring is drawn over the raised shadow and shows on all four sides, and the lip shows below it. The card's size and the gap to the next row are unchanged. The Target (`UiTextInput`'s number well with `digits`, in the edit card, the add row and the admin panel's edit) takes digits only and at most four of them as the Owner types, where the handoff's number field takes what the browser's number input takes. This is a component change, not a token block.

**Why.** Ticket #662 of spec #656 (1.6.3 – Tidy up): the lip covered the ring's bottom, so the card looked unfinished, and the Target took a fifth digit, a sign or a point that the app then refused.

**What the handoff needs to take it in.** `data-editcard` with the ring first in its `box-shadow`, and `03-components.md`'s `challenge-row` editing with a Target of four digits. Then this entry goes.

## 2026-12-09 · #664 · Every field's explanation in the info popover, and a hint line without an icon

**What changed.** The hint lines with the info icon under a field are gone; their words are the info popover (`UiInfoPopover`, entry #632) beside the field's label. The edit card's Note (`UiTextArea`'s `info`, frame 09a) has "Anything the others should know." there, where the #581 entry put its hint under the field. The Discord webhook's field, while replacing, has "Paste the new webhook. The current one keeps working until you save." there, before where to find a webhook, where the #623 entry put it under the field. The Profile's Avatar (entry #614) has its file hint beside its heading, where it stood under the buttons. The field message's `hint` variant (03-components.md `field-message`) has no icon now: the only hint line left, the rename field's "Enter saves, Esc cancels", is muted text alone. Error and success lines keep theirs. This is a component change, not a token block.

**Why.** Ticket #664 of spec #656 (1.6.3 – Tidy up): the old hint lines sat beside the popovers 1.6.1 brought, so the app explained fields two ways.

**What the handoff needs to take it in.** `03-components.md`'s `field-message` hint without its icon, and frames 09a and 02a to 02e with the Note's and the replaced webhook's words behind the info icon. Then this entry goes.

## 2026-12-09 · #663 · A mouse drags a Challenge row from anywhere on it

**What changed.** A mouse or a pen picks a Challenge row up from anywhere on it but its controls, once the press has moved more than 5px (`app/composables/use-reorder.ts`, `app/utils/reorder.ts`); a press that moves less is a click, so a click on the game still opens the edit card. A press on the grip starts the drag at once, as before; one on the play or Win toggle, the Counter, the Loss counter, the Note button or the menu starts none. The row shows the open hand where it drags (`app/components/challenge/challenge-row.vue`), the game included. The handoff starts R19 on "pointerdown on the grip" (`04-motion-and-sound.md`) and has the grip as the only way in (`03-components.md` `drag-handle`). On a touch screen only the grip drags, so the list still scrolls, and the keyboard reorders from the grip as before. This is a component change, not a token block.

**Why.** Spec #656 (1.6.3), stories 18 to 30: reordering only from the small grip, which shows only on hover, made an Owner hunt for it.

**What the handoff needs to take it in.** R19's trigger in `04-motion-and-sound.md` as a press on the grip, or a mouse's or a pen's press anywhere on the row but its controls once it has moved 5px; `03-components.md`'s `challenge-row` and `drag-handle` with the row's open hand, and the grip as the visible hint and the way in for the keyboard and a finger. Then this entry goes.

## 2026-12-09 · #661 · The Winnie's menu says Rename, Duplicate, Settings and Delete

**What changed.** The Winnie's overflow menu (`app/components/winnie/winnie-overflow-menu.vue`) reads Rename, Duplicate, Settings, a divider, then Delete (Umbenennen, Duplizieren, Einstellungen, Löschen), where `03-components.md`'s `winnie-overflow` has Duplicate Winnie and Delete Winnie, and frame 01b "Winnie settings". Settings has no trailing dots. The dialogs these entries open keep their titles, the trigger keeps its name "More Winnie options", and the paused-webhook attention on Settings stays. This supersedes the menu's words in the #413 and #618 entries, which describe them as built then. This is a copy change, not a token block.

**Why.** Ticket #661 of spec #656 (1.6.3 – Tidy up): the menu belongs to a Winnie, so repeating "Winnie" in each entry said nothing.

**What the handoff needs to take it in.** `03-components.md`'s `winnie-overflow` and frame 01b with the entries Rename, Duplicate, Settings and Delete. Then this entry goes.

## 2026-12-09 · #673 · The Workspace's run on a phone, where the build differs from the phone frames

**What changed.** Below 640px the Workspace follows frames 01-phone to 16b-phone (`app/components/ui/sheet.vue`, `ui/menu.vue`, `ui/popover.vue`, `app-nav.vue`, `winnie/winnie-summary.vue`, `challenge/challenge-row.vue`, `challenge/challenge-add-row.vue`, `challenge/challenge-edit-card.vue`), and differs from them in these places. The account sheet is titled "Signed in as {name}", the account menu's own heading, where frame 08c-phone heads it with the Avatar, the name and "Signed in with Discord". A sheet that opens from a menu puts the focus on its first item, which then shows the sunken fill, as the desktop menu does; the frames draw no item focused. The close button of a sheet is last in its tab order, as the modal's, though it is drawn at the header's right. The Counter's well on a phone is 44px high, the height of its − and + (the frame's well is 36px). Under the edit card, Cancel and Save stick to the bottom of the window and the card scrolls behind them, where frame 06b-phone draws them riding on the keyboard: where the browser does not shrink the page for the keyboard they sit under it until the card is scrolled. The Winnie picker on the nav uses 13px words to keep the longest name's start in sight. Winniebert in the summary and a row's Face are their desktop drawings zoomed to 80px and 44px. This is a component change, not a token block.

**Why.** Spec #165 and ticket #673: the account menu keeps the one menu the desktop has, and the keyboard's focus on a menu's first item is 07-accessibility.md's. A first focus on the close button would take a first Esc for its tooltip, and a screen reader would hear Close before the menu. The Counter's well keeps its buttons' height so the line reads as one control. The page's own scrolling cannot follow the keyboard in every browser without a script that moves the buttons on each frame.

**What the handoff needs to take it in.** Frame 08c-phone's account sheet titled by the menu's heading, the sheets with their first item focused and the close button last in the tab order, frame 04-phone's Counter well at 44px, and frame 06b-phone with Cancel and Save at the bottom of the window. Then this entry goes.

## 2026-12-09 · #722 · Giving up: every Face asleep, every row control off, no toast, and the words the export leaves out

**What changed.** A Given up Winnie (spec #165, frames 23a to 23c, `phone/notes/phone-part5.md`) differs from the export in these ways. Every Face of its rows shows Snooze, the Won ones and the never started ones too (`shared/utils/mood.ts`), where frame 23c draws Hollow Knight's Won Face and Celeste's Ready one. Besides the controls the export turns off (start and pause, Won, the Counter, the Loss counter, the grip, Pin and Edit), the click on the game is off too, and the Challenge menu's every item is off, Add counter, Remove counter, Add note, Edit note and Duplicate included (`app/components/challenge/challenge-row.vue`, `challenge-overflow-menu.vue`, `ui/drag-handle.vue`, `ui/loss-counter.vue`). The Note button still opens its Note, as the export has it: a Note is read, not written. No toast follows a give up: the export's "Given up. Pick it up again whenever you like." (F8) is not built. The Give up dialog is the kit's modal as Delete Winnie's is built, 520 px with its 40 px radius (`ui/modal.vue`'s `mist`), where the export draws 480 px and 48 px; its hold line under the confirm comes with the shared hold button (#672). The Given up pill is the kit's 34 px `state-pill` (`ui/state-pill.vue`), where the summary of frame 23c draws it at 32 px. The tab title reads "⚑ Given up · {name}" („⚑ Aufgegeben · {name}“), beside "✿ Complete · {name}", and the admin panel names the state "Given up" („Aufgegeben“), neither of which the export draws (`app/utils/tab-title.ts`, `app/utils/admin-winnies.ts`). Until #723 and #725 build their designed looks, the Shared View shows the pill above its Total Timer without its highlight, the Overlay's Total Timer shows Given up on its disc (Mist, `flag`) with its digits in the paused ink and no chip; the Profile's card is #725's. On a phone the summary gains only the pill and its line above Winniebert's row; the rest of the summary on a phone is #673's. This is a component change, not a token block.

**Why.** The spec wins over the export: a Given up Winnie's Mood is Snooze for Winniebert and every Face, and its run stands still, writing Notes and editing included (spec #165; D17 of the design notes); reading a Note changes nothing. Chris decided against the toast (D13). The tab title and the admin panel are the spec's, and the export does not cover them (D19, D20).

**What the handoff needs to take it in.** Frame 23c with every Face asleep, the click on the game off, and the Challenge menu with every item off; no toast in frame 23b and F8 dropped; the Give up dialog on the kit's modal at its built size; the summary's pill at the kit's 34 px; and the tab title and the admin panel's word for Given up. Then this entry goes.
**What changed.** A Given up Winnie (spec #165, frames 23a to 23c, `phone/notes/phone-part5.md`) differs from the export in these ways. Every Face of its rows shows Snooze, the Won ones and the never started ones too (`shared/utils/mood.ts`), where frame 23c draws Hollow Knight's Won Face and Celeste's Ready one. Besides the controls the export turns off (start and pause, Won, the Counter, the Loss counter, the grip, Pin and Edit), the Note button and the click on the game are off too, and the Challenge menu's every item is off, Add counter, Remove counter, Add note, Edit note and Duplicate included (`app/components/challenge/challenge-row.vue`, `challenge-overflow-menu.vue`, `ui/note-button.vue`, `ui/drag-handle.vue`, `ui/loss-counter.vue`). No toast follows a give up: the export's "Given up. Pick it up again whenever you like." (F8) is not built. The Give up dialog is the kit's modal as Delete Winnie's is built, 520 px with its 40 px radius (`ui/modal.vue`'s `mist`), where the export draws 480 px and 48 px; its hold line under the confirm comes with the shared hold button (#672). The Given up pill is the kit's 34 px `state-pill` (`ui/state-pill.vue`), where the summary of frame 23c draws it at 32 px. The tab title reads "⚑ Given up · {name}" („⚑ Aufgegeben · {name}“), beside "✿ Complete · {name}", and the admin panel names the state "Given up" („Aufgegeben“), neither of which the export draws (`app/utils/tab-title.ts`, `app/utils/admin-winnies.ts`). Until #723 and #725 build their designed looks, the Shared View shows the pill above its Total Timer without its highlight, the Overlay's Total Timer shows Given up on its disc (Mist, `flag`) with its digits in the paused ink and no chip; the Profile's card is #725's. On a phone the summary gains only the pill and its line above Winniebert's row; the rest of the summary on a phone is #673's. This is a component change, not a token block.

**Why.** The spec wins over the export: a Given up Winnie's Mood is Snooze for Winniebert and every Face, and its run stands still, Notes and editing included (spec #165; D17 of the design notes). Chris decided against the toast (D13). The tab title and the admin panel are the spec's, and the export does not cover them (D19, D20).

**What the handoff needs to take it in.** Frame 23c with every Face asleep, the Note button off, and the Challenge menu with every item off; no toast in frame 23b and F8 dropped; the Give up dialog on the kit's modal at its built size; the summary's pill at the kit's 34 px; and the tab title and the admin panel's word for Given up. Then this entry goes.

## 2026-12-09 · #672 · The Shared View on a phone: Gone keeps Copy link, the parts keep 24px, the Complete card has no eyebrow, the Copy dialog keeps Cancel

**What changed.** Below 640px the Shared View follows the phone frames 17a, 17b, 17c, 17e, 17h, 17i, 17j, 6a-04 and 6a-09b, with these differences:

- A Gone Winnie's header (`app/components/shared/shared-header.vue`, `copyOnPhone`; `app/pages/s/[segment]/index.vue`) keeps Copy link beside the theme control, which copies the address that led there; 17j-phone has the theme control alone. It has no "View only" and no Play this myself!, as 17j-phone draws it: there is nothing to watch or copy. From 640px up Gone's header is as before.
- The header, the summary and the list's heading stand 24px apart, as on a desktop, where the frames have 16px: the header's and the summary's `--shadow-raised-shared` reach 22px below them and would lie over the next part (#498). The rows stand 16px apart as drawn, 26px while a change highlight's chip shows.
- The Complete card (`shared-complete.vue`) has no "Winnie Complete" line over its heading, as 17i-phone draws: the card names itself "Winnie Complete" for a screen reader, as on a desktop (#499).
- Play this myself!'s name step keeps the modal's Cancel above Make my copy, where 6a-04-phone reads "Keep watching". The sign-in step has Keep watching under the two sign-ins, as drawn. A Winnie with no Challenges has no Play this myself! in its header (#489), where 17h-phone draws it.
- Each row's status chip (Running, Paused or Won) is hidden from a screen reader: the Challenge Timer's spoken state already says it (#499).
- The Landing's example run (`landing-example-shared.vue`) draws the Shared View's own summary and rows, so on a phone it takes their phone layout too.

This is a component change, not a token block.

**Why.** Spec #165 (1.7): story 34 asks for Copy link and the theme control in the header's one row, and the maintainer decided the spec wins over 17j-phone (D51). The 24px gap and the hidden words keep earlier decisions (#498, #499) the frames do not repeat. The form's Cancel is the kit's modal's, which the sheet reuses (`UiModal`'s `sheet`, `UiSheet`).

**What the handoff needs to take it in.** Frame 17j-phone with Copy link in the header; the phone frames with 24px between the header, the summary and the heading, or a smaller shadow; 17i-phone without the "Winnie Complete" line; 6a-04-phone's name step with Cancel; 17h-phone without Play this myself!. Then this entry goes.

## 2026-12-09 · #727 · The wider Winnie settings dialog, its groups, and Advanced settings in Create Winnie's width

**What changed.** The Winnie settings dialog (`winnie-settings-modal.vue`) is `UiModal`'s new size `wide-settings` (`app/components/ui/modal.vue`) and its settings sit in groups (`winnie-settings-group.vue`, `winnie-setting-list.vue`, `winnie-setting-row.vue`), as frame 20a and `phone-part7.md` draw them: 800px, radius 48, the header and the actions put and the body scrolling between 2px lines; Losses ("Count the tries that didn't work out.") and Discord notifications, each with its heading and line in a 220px column and its settings in one raised list beside it; the Discord status pill in the left column; the saved webhook's three buttons in one row; and, with Track losses off, "A Loss is recorded" in the list, off and out of reach, with "Turn on Track losses to use this.". Create Winnie's Advanced settings shows the same groups, with `tune`, and closed says "Losses off, no Discord. You can change both later in Winnie settings." (frame 13a). It differs in these points:

- Create Winnie keeps the kit's 520px card, where 13a widens it to 800px with a header and footer that stay put: the maintainer's decision for 1.7.0. In its narrow body the groups stack, heading over settings: the two columns take the room of the 800px dialog, so the group asks its container, not the viewport, for at least 600px.
- The closed Advanced settings' line shows only while it is true: once Track losses is on or a webhook is kept, it is gone.
- A switch out of reach fades its disc and the switch, and its title takes `--color-text-muted`, where 20a fades the whole row to half: at half, the title and its line fail the contrast check.
- "Saved." and the reason a change was not saved sit beside Done, left in the footer, where #618 put them under the settings: in a body that scrolls they would be out of view.
- Done stays the kit's primary button with `check`, where 20a draws a control button without an icon, and the dialog keeps "Failing" and 02g's paused banner, which 20a does not draw (the ticket keeps the paused state as it is).
- The Discord group has no Discord mark on a disc: 20a drops the #623 header's. The finish's disc is `--color-complete-surface` with `--color-text`, as the token file has no `--color-complete-text`.
- The saved webhook's buttons are the kit's small buttons, so in English Remove wraps under Send test message and Replace webhook, where 20a fits the three in a row of 46px buttons.
- The dashed Players placeholder (20a) is not built: Players is 2.0 (#682). "When you give up" in the Discord list is #724's.
  This is a component change, not a token block.

**Why.** Ticket #727 of spec #165 (1.7.0 – Pocket, stories 117 to 120): the Winnie settings get room, and groups leave room for more settings without tabs. The maintainer decided to keep Create Winnie's width and to show the Loss message with Track losses off.

**What the handoff needs to take it in.** Frame 13a at Create Winnie's 520px with the groups stacked, a dimmed row whose words keep their contrast, the saved feedback beside Done, the paused state in the grouped layout, and `--color-complete-text`. Then this entry goes.

## 2026-12-09 · #725 · The Profile's sort and filter: the spec's four sorts, the kit's menu items, no fade for cards that come and go

**What changed.** The Profile's Your Winnies gains the sort button, the filter chips and the count line of frames 21d and 21d-phone (`app/components/profile/profile-winnies.vue`, `profile-sort.vue`, `app/components/ui/filter-chips.vue`, the rules in `app/utils/profile-view.ts`), and a Given up Winnie's card is 23f's Mist with its 2px ring and no lip. It differs from the export in these ways:

- The sort offers the spec's four orders, "Last played, newest first" (the default), "Last played, oldest first", "Created, newest first" and "Created, oldest first" („Zuletzt gespielt, neueste zuerst“, „Zuletzt gespielt, älteste zuerst“, „Erstellt, neueste zuerst“, „Erstellt, älteste zuerst“), where the export has Last played, Newest first, Name A–Z and Most progress (D1). Under both Last played orders a Winnie never played comes last, newest created first (D2).
- The chips go Running, Paused, Not started, Given up, Complete, where the export puts Complete before Given up (D3).
- The choice lives in the address only (`?sort=…&state=…`), each change a new history entry; nothing is stored (D10, the export's open question).
- The sort's menu is the kit's `UiMenu` at its 260px, with the kit's 44px items (now also `menuitemradio`, `UiMenuItem`'s `radio`), where 21d draws 270px and 52px items in 16px text. The sheet on a phone (`UiSheet`) has no icon beside "Sort by", where 21d-phone draws `swap_vert` there: the sheet's icon is a disc.
- Cards that stay glide to their new place with the list's FLIP (`m.flip`, vertical only); cards that leave or arrive go and come at once, where the export fades them: the engine has no fade recipe for a list, and 04-motion-and-sound.md names none.
- The count line is a polite live region that stays in the page when nothing matches, read by a screen reader only, and says "No Winnies match" then, so the empty result is heard too.
- From 640px up the Profile's card keeps its layout (the state's word and icon beside the name, no chevron), where 21d and 23f draw a state pill above the name with a chevron for all five states: from 640px up nothing changes in 1.7.0. Below 640px the card has the pill and the chevron (#675).
  This is a component change, not a token block.

**Why.** Ticket #725 of spec #165 (1.7.0 – Pocket, stories 108 to 116). The maintainer decided to build the export's sort button with its menu and sheet, its count line and its extra no-match line, and to keep the spec's four orders.

**What the handoff needs to take it in.** Frames 21d and 21d-phone with the four orders, Given up before Complete, the kit's menu and item sizes, a fade recipe for a list's cards that come and go, and 21d's desktop card with the state's word beside the name. Then this entry goes.

## 2026-12-09 · #674 · The Workspace's dialogs on a phone: sheets, a held Delete Challenge, and what stays the desktop's

**What changed.** Below 640px the Workspace's dialogs open as the phone's sheet (`UiSheet`, through `UiModal`'s `sheet`), as frames 13a-phone, 14a-phone and 20a-phone to 20e-phone draw them: Create Winnie, Winnie settings, Duplicate (the Copy dialog), Delete Winnie, Delete Challenge, Give up, Still running? and What's new. The sheet keeps the disc of the dialog's desktop form: Mist for Give up, the sunken surface for Winnie settings (`UiSheet`'s `mist` and `quiet`). Delete Challenge's confirm and its "Delete and complete" are held for a second on the desktop too (spec #165, D45). On a phone the saved webhook's Send test message runs full width with Replace webhook and Remove under it (`winnie-discord-settings.vue`). While the on-screen keyboard is up, the sheet is padded by what the keyboard and the browser's scroll hide (`app/utils/keyboard-inset.ts`), so it stays above the keyboard with its field and its actions in sight. It differs from the frames in these points:

- Create Winnie's sheet has Cancel above Create Winnie, as `phone-part1.md`'s `sheet` and 13a-phone's note say ("the confirm lowest"), where 13a-phone's picture draws Create Winnie above Cancel.
- Still running? keeps Pinned's disc with `timer`, where 20d-phone draws a Butter disc; What's new keeps no disc, where 20e-phone draws a Butter disc with a badge. Both stay as on the desktop, whose frames do not exist (#622 and #631 entries).
- What's new's Full changelog is the kit's ghost button at the sheet's full width, as every sheet action is, where 20e-phone draws it as a link at the right.
- Winnie settings' Done stays the kit's primary button with `check` (#727 entry), where 20a-phone draws a control button; "Saved." stands over it.

This is a component change, not a token block.

**Why.** Ticket #674 of spec #165 (1.7.0 – Pocket, stories 11 to 15): the dialogs fit a 390px phone with the keyboard open, their actions in thumb reach, and from 640px up nothing changes but Delete Challenge's hold, which the maintainer decided for both (D45). The discs keep the dialogs' desktop forms, which the phone frames redraw without saying why.

**What the handoff needs to take it in.** 13a-phone with Cancel above Create Winnie; 20d-phone and 20e-phone with the desktop's discs, or desktop frames with theirs; 20e-phone's Full changelog as a full-width button; 20a-phone's Done as the primary button with `check`. Then this entry goes.

## 2026-12-09 · #671 · The change highlight in the Workspace

**What changed.** A change from another device rings its row and, when the progress changed, the summary (`workspace-highlight.vue`), as `phone-part4.md` (`update-highlight`, Workspace form) and frames 04c and 04c-phone draw it. It differs in these points:

- The chip's `devices` icon is the kit's 18px filled cut at weight 500 (`UiIcon size="sm" fill`), where 04c draws it at 17px, filled, weight 600: the icon set ships no filled 600 cut and no 17px size.
- While a chip shows, its own row stands 12px (on a phone 14px) further from the row above, which makes the 26px (28px) of 04c between the two; the other rows keep `--row-gap`.
- The summary's highlight waves every digit of the Total Timer (`m.wave`), as the Shared View's Complete does, and flashes the progress bar; it plays for a change of the progress, and as the ring alone, with no chip, for a give up or a pick up from another device (#722, D22: the hand-off words no "Given up" chip for the Workspace), not for a start or a pause.
  This is a component change, not a token block.

**Why.** Ticket #671 of spec #165 (1.7.0 – Pocket, stories 59 to 67).

**What the handoff needs to take it in.** The chip's icon at 18px in a shipped cut, and the rows' spacing as a margin on the row that carries the chip. Then this entry goes.

## 2026-12-09 · #723 · Given up for Viewers: the summary's chip and ring, and the Overlay's Given up

**What changed.** The Shared View's summary and the Overlay show a Given up Winnie (`shared-summary.vue`, `shared-highlight.vue`, `overlay-given-up-chip.vue`, `total-timer.vue`) as frames 23d and 23e draw it. It differs in these points:

- The summary's highlight for a give up or a pick up again is the rows' B01 (`SharedHighlight`): the 5px gold ring with its glow, 14px outside the card (10px on a phone), and the rows' Butter chip with the `bolt` icon, on the card's top edge 40px from its right (22px on a phone). 23d draws a 4px gold outline 8px out (6px on a phone) and the chip with the `sync` icon in Butter with the on-accent ink and the sticker shadow; the icon set ships no `sync`, and the summary's chip reads as the rows' chips do.
- The summary gets no ring for its other changes (a Won, a start or a pause): 23d's note that "its other changes keep the ring alone (17c)" describes a summary ring the Shared View has never had.
- The Overlay's Total well's Given up disc has the 3px Mist ring and no lip, where 23e draws a lip under it: `phone-part5.md` gives Given up "a 2 px ring, no lip (it stands still)" everywhere. The Overlay stays light only, so 23e's dark card is not built.
  This is a component change, not a token block.

**Why.** Ticket #723 of spec #165 (1.7.0 – Pocket, stories 97 to 101); the Overlay's Given up chip is D24, which Chris took.

**What the handoff needs to take it in.** 23d's summary highlight drawn as the rows' B01 with the `bolt` chip, the summary's ring for Given up and Paused only, and 23e's disc without its lip and on the light card alone. Then this entry goes.

## 2026-12-09 · #675 · The Profile on a phone: the brand discs, the file hint in its popover, the kit's small state pill

**What changed.** Below 640px the Profile follows frames 21a-phone to 21c-phone and `phone-part2.md` (`app/components/profile/`, `app/components/ui/choice-group.vue`, `ui/state-pill.vue`): a Winnie card's top line holds the state pill and a chevron (`chevron_right`, new in the app's icons) above the name; the parts are the phone's cards with 24px headings; the Avatar's disc sits beside Upload picture and Remove picture, its choices are a list of 52px rows with a radio dot, and a preview fills the part with its caption, Save picture and Cancel at full width; a linked account's "Linked since …" has its own line under the name; Delete account runs at the part's width and its confirm is the sheet, held, with the hold line (D44). The state pill (`UiStatePill`) has a variant for each Winnie state now and a small size, 30px with 13px words, for the card. It differs from the frames in these points:

- A linked account's mark is the app's white mark on a 40px disc of the brand's colour, as on the desktop, where 21a-phone draws the brand's own coloured mark without a disc.
- The Avatar's file hint stays in its info popover beside the heading (#664), where 21a-phone and 21b-phone print it under the choices as well.
- The phone's caption under a preview is hidden from a screen reader: the disc carries the same words as its name.
  This is a component change, not a token block.

**Why.** Ticket #675 of spec #165 (1.7.0 – Pocket, stories 24 to 28): the Profile on a phone, every action by a tap; from 640px up nothing changes. The marks keep one drawing for both widths, and the hint has its one place since #664.

**What the handoff needs to take it in.** 21a-phone's linked accounts with the marks on their brand discs, and 21a-phone and 21b-phone without the hint under the choices. Then this entry goes.

## 2026-12-10 · #679 · Game suggestions: no `keyboard_return` on the highlighted option, the arrows bring a closed list back

**What changed.** The add row's and the edit card's game field is the `combobox` of 03-components.md (`app/components/ui/combobox.vue`, boards 24a and 24c, R36). It differs from the hand-off in these points:

- The highlighted option has its fill and its 3px focus ring but no `keyboard_return` icon at its end: the hand-off ships no cut of it, and the app has no unfilled 700 cut of any icon (`MATERIAL_ICON_NAMES`).
- After Esc closed the list, ↓ or ↑ opens it again on the same options, highlighting the first or the last, while the field still holds the text they answer. The hand-off says nothing of the arrows on a closed list.
  This is a component change, not a token block.

**Why.** Ticket #679 of spec #213 (2.0.0 – Showtime, stories 1 to 21). An icon is never improvised (CODING_STANDARDS § Design); the arrows follow the WAI-ARIA combobox pattern, which the spec names.

**What the handoff needs to take it in.** The four cuts of `keyboard_return` (or a decision to draw the highlight without it), and the arrows' rule on a closed list in `combobox`'s Keys. Then this entry goes.

## 2026-12-10 · #680 · Variant suggestions: a known game by its key, a field typed empty lists again, one width

**What changed.** The add row's and the edit card's Variant field is the `combobox` of 03-components.md as well (`app/components/ui/combobox.vue` with `openOnFocus`, boards 24b and 24c). It differs from the hand-off in these points:

- A game is known when its key matches a Game's key (spec #213: case, accents, apostrophes, punctuation and spaces ignored), where 03 and 24b say "whole name, case ignored": "pokemon" opens Pokémon's list.
- A field the Owner types empty shows the Game's top Variants again, as on focus; the hand-off says nothing of it.
- The add row's list is at least 360px wide on desktop, as the game's and the edit card's are, where 24b draws it exactly as wide as the field. The field is wider than 360px from about 900px of window up, so the two only differ below that.
  This is a component change, not a token block.

**Why.** Ticket #680 of spec #213 (2.0.0 – Showtime, stories 22 to 28): the spec's key is the Catalog's one rule for the same text and wins over the hand-off; an emptied field with no list would leave the Owner with nothing to pick, and one width rule for every list keeps the component one.

**What the handoff needs to take it in.** In `combobox`: "known" by the key, the list on an emptied field, and the add row's Variant list at `max(100%, 360px)` in 24b. Then this entry goes.

## 2026-12-10 · #682 · Players: `group` for `groups`, a text head on the Player's menu, the seat not yet a drag handle

**What changed.** The Players group of the Winnie settings and the Bench (frames 30a, 30b, 30d, 30f and their -phone frames) differ from the hand-off in these points:

- The Players switch's disc shows `group`, where 30f draws `groups`: the hand-off ships no cut of `groups`, and 05-assets.md lists `group` for Players. `group` and `person_remove` are copied into `app/assets/icons/`.
- The Player's menu is the kit's `UiMenu` with the full name as its text heading, where 30d draws the chip and the name in bold as the head; the phone's sheet is titled by the name, without the chip.
- A seat is a pointer, not a grab cursor: a click opens its menu, and from #683 on a press that moves drags it (`touch-action: none`).
- A phone's seat is named by the name it shows, without the `aria-label` 30b-phone gives it: axe asks a control's visible text to be part of its name, and the chip's initials are hidden from it.
- The name field cancels when the focus leaves it on a desktop too, as 30d says for a phone; a desktop's Escape cancels as drawn.
  This is a component change, not a token block.

**Why.** Ticket #682 of spec #481 (2.0.0 – Showtime, stories 1–3, 5–19, 47–51, 65–69). An icon is never improvised (CODING_STANDARDS § Design); the menu's head would need a heading slot `UiMenu` doesn't have; dragging is the next ticket's.

**What the handoff needs to take it in.** The four cuts of `groups` (or 30f with `group`), 30d's head as text only (or a head slot in `menu`), and the field's blur in 30d for both widths. Then this entry goes.

## 2026-12-10 · #683 · Put on… in the menu's place, `arrow_forward` for `input`, the app's radio items, a row chip's rename on a phone

**What changed.** Who plays what on the rows, Put on… and the drag (frames 30a, 30c, 30d, 30e and their -phone frames) differ from the hand-off in these points:

- Put on… shows its list in the menu's own place on a desktop too, where 30d opens a second menu beside the first, and the list starts with a Back item (`arrow_back`; ArrowLeft too) on both widths, where 30d-phone puts a back arrow in the sheet's head. Its head is the text "Put {name} on…".
- Put on… carries `arrow_forward`, where 30d draws `input`: the hand-off ships no cut of `input`. The Bench item's `weekend` leads the item instead of trailing it; `weekend` is copied into `app/assets/icons/`.
- The places are the kit's radio menu items (`menuitemradio`, #725): the one the Player stands on has the sunken fill and the trailing check, where 30d draws a leading radio circle on each. A place's Variant is its second line and its description, not part of its name.
- Rename from a row's chip puts the field in the chip's place on a desktop and on the chips' whole line on a phone; 30d-phone draws only the Bench's field.
- What a carried chip would land on is what lies under the pointer (the finger on a phone), not under the floating chip 24px above it. The Winnie's summary counts as off the list, so a chip let go there goes back to the Bench; 30e names the summary both as a place that takes nothing and as off the list.
- A drop that changes nothing, Escape and a pointer taken away fly the chip home with no hop.
  This is a component change, not a token block.

**Why.** Ticket #683 of spec #481 (2.0.0 – Showtime, stories 20–27, 33–34, 42, 44–46, 57, 70). `UiMenu` has no second popover or head slot, and one menu that swaps its list keeps the keys, the focus and the phone's sheet as they are. An icon is never improvised (CODING_STANDARDS § Design). The radio items are the app's own since #725. Where the finger is, is where the Owner aims.

**What the handoff needs to take it in.** 30d with Put on…'s list in the menu's place and a Back item, `arrow_forward` (or a cut of `input`), the kit's radio items with a leading `weekend` on the Bench, a row chip's rename on a phone, and 30e with the summary off the list. Then this entry goes.

## 2026-12-10 · #684 · `control_point_duplicate` for `call_split`, the app's check items, the "several" line in the list, a check closes the menu

**What changed.** "Several at once" and All (frames 30a–30d, 30f and their -phone frames) differ from the hand-off in these points:

- The second switch in the Players group carries `control_point_duplicate`, where 30f draws `call_split`: the hand-off ships no cut of `call_split`.
- Put on…'s check boxes (`menuitemcheckbox`) look like the kit's radio items (#725): a ticked place has the sunken fill and the trailing check, where 30d-phone draws a leading `check_box` or `check_box_outline_blank` on each; the hand-off ships no cut of either. The Bench item's `weekend` leads it, as in #683.
- The line "{name} can be on several Challenges at once." is the first line of Put on…'s list, above Back, where 30d-phone puts it in the sheet's head under the title; on a desktop the list has the same line and the same check boxes, which the desktop frames never draw.
- Ticking or unticking a place closes the menu, as choosing a radio does: the chip that opened it can leave its row.
- A carried All chip leaves a dashed pill of its own size as its ghost, where 30a draws the ghost of a round chip only.
- The live region says "All Players are on {game}.", "All Players are off {game}.", "All Players are off every Challenge." and "{name} is off {game}.", which the hand-off has no words for.
  This is a component change, not a token block.

**Why.** Ticket #684 of spec #481 (2.0.0 – Showtime, stories 4, 28–32, 35–41, 43). An icon is never improvised (CODING_STANDARDS § Design). `UiMenu` has no slot in its head, and the kit's own items keep one look for a chosen place. The trigger of a closed menu may be gone, so the menu closes like a radio's.

**What the handoff needs to take it in.** A cut of `call_split` (or 30f with `control_point_duplicate`), cuts of `check_box` and `check_box_outline_blank` (or 30d-phone with the kit's items), the "several" line in the list on both widths, All's ghost and the live sentences in 30a and 30e. Then this entry goes.

## 2026-12-10 · #685 · The Shared View's chips without a status pill to stand before, and without a tooltip

**What changed.** The chips and the legend on the Shared View (frames 30g and 30g-phone) differ from the hand-off in these points:

- On a desktop a row's chips stand in a column of their own before the Losses and the Counter, where 30g puts them before the row's status pill: the built row has had no status pill since #499. A row without chips keeps the grid it had.
- The chips carry no `title`, where 30g's markup gives each one: the frame's own notes say the Viewer's chips have no tooltip, as the Broadcast Dialect has none. Each chip is a picture named by the full name ("All Players" for All).
- The legend is a region named by its heading "Players", where 30g names the section with an `aria-label` beside the same heading.
  This is a component change, not a token block.

**Why.** Ticket #685 of spec #481 (2.0.0 – Showtime, stories 52–56). The built Shared View is the reference for what is built (CODING_STANDARDS § Design), and 30g's notes and markup disagree on the tooltip.

**What the handoff needs to take it in.** 30g with the chips before the Losses and the Counter on a row without a status pill, and chips without `title`. Then this entry goes.

## 2026-12-11 · #688 · Overlay settings: no "Live in OBS" chip, the Profile's nav, Gone's default look, the size as one zoom

**What changed.** The Overlay settings page, its preview and the Overlay's paging (frames 29a, 29a-phone, 29c and 29e) differ from the hand-off in these points:

- The preview has no "Live in OBS" chip, where 29a draws one beside the picker: the app cannot know whether OBS shows the Overlay, and a chip that always says so would say what it does not know (Chris's call on #744).
- The page is the Profile's surface, under the nav of an Owner without a current Winnie (wordmark, settings, avatar), where 29a draws the wordmark, "Back to the Workspace" and the avatar. "Back to the Workspace" stands beside the page's title. Between the phone's width and 1024px, where the hand-off draws nothing, the page is the phone's: one column with the preview on top, sticky.
- Signed out, `/overlay` sends to the Landing, where the sign-in is, as the Profile does, but with the page in its address (`/?returnTo=/overlay`): the Landing's sign-in then comes back to the page (story 13). The app has no sign-in page of its own, and the Landing says nothing of why the visitor is there.
- The groups' headings are `h2` under the page's `h1`, where 29a's markup has `h3`.
- Until their tickets are in (#689 to #695), the groups Placement, Font, Size, Background, Colours and Motion show their heading and line only, and What shows shows only its Won Challenges row.
- The sliders are the browser's range input, unseen, under the kit's picture: the thumb, the track and the value are drawn as 29a draws them.
- Reset to default confirms with a click, not a hold: what it undoes comes back with a few presses. A failed write or reset says "Couldn't save your Overlay settings." or "Couldn't reset your Overlay.", which the hand-off has no words for, and puts the control back, as 29a's notes ask.
- The links: "Overlay settings" under the Overlay's address in the share menu is a small ghost button with `tune`, and the Profile's stands beside its heading, also with `tune`; the hand-off names both places and draws neither.
- The preview's Overlay is a `<DialectPart>` that speaks Broadcast in the light theme on a page that speaks none, where CODING_STANDARDS allowed a part only inside a Showcase page; the rule now names this one too.
- Gone keeps the default look: it has no Owner and no snapshot, so no settings reach it.
- The size is one factor, `--ov-scale`, which the card's frame takes as its CSS `zoom` (its 48px safe margin divided by it, so it stays 48px), where the kit multiplies each length by `--s`. The picture is the same, and no length of the card needs its own `calc()`. Today it is 1 at every size; #690 drives it.
- How many rows fit the 1080px frame is worked out from the kit's lengths (`app/utils/overlay-look/fit.ts`): at M with Variants on, 8 fit, where `08-open-questions.md` estimates 7; at XL with Variants, 4, as 29c draws it.
- The card's colours are `--ov-*` names in the token file, today's tokens until #692's palettes set them. Five names go past 02-tokens.md's table because today's Overlay draws those parts in colours of their own: `--ov-row-lip` (an Open row's lip), `--ov-run-lip` (the running row's lip), `--ov-accent` and `--ov-accent-lip` (the glow, the Face's badge and the Total Timer's disc) and `--ov-prog-lip` (the progress pill's lip).
  This is a component change and a token change in both copies of the token file, not a deviation block.

**Why.** Ticket #688 of spec #477 (2.0.0 – Showtime, stories 1–14, 25, 39–40, 52–55) and Chris's calls on #744. A page with a nav of its own would need a fourth form of the nav; the guard is the Workspace's; the factor keeps the card's proportions with one value to drive.

**What the handoff needs to take it in.** 29a without the chip, with the Profile's nav and Back beside the title, a tablet width, the error words, both links drawn, the size as a zoom, 7 or 8 at M with Variants, and the five extra names in 02-tokens.md's palettes. Then this entry goes.

## 2026-12-11 · #694 · Winniebert on the Overlay: a stand-in icon, drawn in layers, Cheer as long as the stamp, the card's Complete

**What changed.** Winniebert on the Overlay (frames 29a and 29e, Part 9 of `04-motion-and-sound.md`) differs from the hand-off in these points:

- The hand-off's icon `mood` on his switch's disc has no cut among its icon files: the disc takes `celebration`.
- He is the app's Winniebert built in layers (`UiWinniebert`), as the Workspace draws him, not the hand-off's static drawings (`winniebert-*.svg`) that 29e places: a 61px body inside the kit's 76 × 77px `.ov-bert` box at M, at the drawing's place for the body, with its drop shadow. Ready shows Ready's face, as 29e's note asks.
- His Cheer lasts as long as the WON! stamp is on, after Part 9, where the Workspace holds it for `--dur-cheer`; the stamp's landing gives him C01's hop. The Won that completes the Winnie shows Party at once, over Cheer.
- On the Complete entrance he adds no double jump and no burst of his own (C02): the card's C03 is the moment, and he shows Party with his crown.
- With the Winnie name off he stays at the header's start.
- Under Calm his body stands still (no breathing, beat, stage change or hop); the accents of his face (zzz, sparkles, sweat) follow the Calm the rows' Faces follow (#693).
  This is a component change, not a token block.

**Why.** Ticket #694 of spec #477 (2.0.0 – Showtime, stories 26–27). The icon set is the hand-off's cuts the app ships (CODING_STANDARDS § Design); one Winniebert everywhere keeps his Moods, his beat and his accessories the Workspace's.

**What the handoff needs to take it in.** A cut for `mood`, or 29a with the stand-in; 29e with the layered Winniebert; Part 9 with Cheer for the stamp's length and no C02 of his own on the Overlay. Then this entry goes.

## 2026-12-11 · #693 · Motion: Calm on the surface's root, the confetti off as a token block, the Calm stamp's exit, Winniebert's loops

**What changed.** The Overlay's Full or Calm and its confetti (Part 9 of `04-motion-and-sound.md`, frames 29a and 29e) differ from the hand-off in these points:

- Calm is the token file's `[data-motion-preset="calm"]` on the element that holds the Overlay's surface: `<body>` on the Overlay page, the part that holds the preview's Overlay on the settings page. The engine reads Calm from there (`m.calm()`), live, where the reference's `cfg.calm` is a flag of its own; the two can no longer disagree, and a change from a poll stops or restarts the loops at once. This is an engine change.
- The confetti off is a block of its own in both copies of the token file, `[data-confetti="off"] { --particle-count: 0; }`, after the Calm preset. A burst or a rain given its own count (`n`) makes none where `--particle-count` is 0, where the reference's explicit count goes past it; so Calm, the confetti off and reduced motion leave no particle anywhere, the hour's sparks and the stage change's puff included. This is an engine change and a token block.
- Under Calm the WON! stamp leaves by fading out from .92, as it came in; B05 draws only Full's exit, which turns it. The Complete entrance fades in: the banner and the keyline fade over `--dur-base`, and the card does not jelly, nor the digits wave, nor the disc morph. The sparkles of the resting Complete are hidden.
- `breathe` and `snooze` join the loops that Calm turns off, after Part 9 ("Winniebert stands still in his Mood"), where the loops table keeps them under Calm; under Calm `m.winniebertHop` and `m.winniebertJump` play nothing. Winniebert's place on the Overlay is #694's.

**Why.** Ticket #693 of spec #477 (2.0.0 – Showtime, stories 48–51). The reference had two sources of Calm, a config flag that the app set to false and the preset attribute that nothing set, and a burst's own count went past the particle count, so neither Calm nor the confetti off could promise no particles.

**What the handoff needs to take it in.** Calm read from the preset in `winnies-motion.js`, a burst's `n` capped by `--particle-count`, the `[data-confetti="off"]` block in `02-tokens.md` and the token file, B05's Calm exit, C03's Calm variant, and `breathe` and `snooze` off under Calm in the loops table. Then the block and this entry go.

## 2026-12-11 · #692 · The Overlay's background and colours: the plate's opacity, today's Winnies, the glyph's ink

**What changed.** The Overlay's backgrounds, palettes and own accent (frames 29a, 29b and 29d; 02-tokens.md "Overlay palettes" and "Own accent") differ from the hand-off in these points:

- The opacity lets only the plate's colour through (`--ov-plate`, a `color-mix()`); its keyline, lip and the dark card's outer ring stay solid, where the kit fades the whole `::before` with them. The card's edge holds over any footage, which is what Q7's ring is for.
- The Winnies palette is today's card: its glow, Face badge and Total Timer disc stay Bubblegum (`--p-pink-500`) with the cocoa glyph, its progress lip today's Matcha lip, and on the light card the rows' lip stays `--p-pink-300` and a running Challenge's digits today's running ink. The kit draws them in the column's ring, lip and ink. The other palettes follow the kit; their running digits are in their ink.
- The glyph on the ring (the running badge, the Total Timer's disc) is white on the light card and cocoa `#1A0F17` on the dark one and on transparent, each at 3:1 or more; the kit draws it white everywhere, which is near 2:1 on the dark column's lighter rings. With an own accent it is whichever of the two reads better on the accent as picked.
- The timers' colons, a Not started timer and "No Challenges yet" are in the palette's soft ink (`--ov-soft`, `#5E3A4B` in Winnies light), where today's card has `--color-text-muted` (`#7A5566`): the Overlay's text reads at 7:1. The Losses' number is in the Overlay's own `--ov-loss-ink`, as 02-tokens.md asks.
- The own accent's progress fill follows the hand-off's rule step by step: `#7C3AED` becomes `#6C32CE` (7.03:1 with white), where 02-tokens.md names `#6B32CC`, one step further. `#E0245E` → `#AA1B47` and `#00D1E0` (kept, cocoa) are as named. A dark accent whose better ink is cocoa is lightened with white by the same rule, though the setting's line says "deepen".
- The Own accent's row has `tune` on its disc, where 29a draws `palette`, which has no cut in the hand-off. The Winnies tile is named "Winnies (today)" with no line under it, where 29a draws "Winnies" and "today".
- The hex field is the app's inline text input, `#RRGGBB` in capitals, written when let go (Enter or leaving it); anything else says how to write a colour and writes nothing. 29a draws the field without its states.
- The Player fills on the Overlay are tokens, `--ov-player-1` to `--ov-player-12`, each the app's colour deepened with black until white reads at 7:1 (the same rule as the accent; they equal 02-tokens.md's table). The Players on the Overlay (#695) read them.
  This is a component change and a token change in both copies of the token file, not a deviation block.

**Why.** Ticket #692 of spec #477 (2.0.0 – Showtime, stories 41–47) and Chris's calls on the design: opacity on the plate only, none for transparent; the accent as picked on the ring and deepened to 7:1 on the progress; the Losses ink and the deepened Player fills as the Overlay's own colours. The spec asks the default Overlay to look like today, and every text on it to read at 7:1 (`app/assets/css/overlay-palettes.test.ts`).

**What the handoff needs to take it in.** The opacity on the plate's colour only, the Winnies column with today's accent, rows' lip and running ink, the glyph's ink by the card, `#6C32CE` for the violet example, a `palette` icon cut, and the hex field's states. Then this entry goes.

## 2026-12-11 · #690 · Overlay settings: placement, width and size

**What changed.** The Overlay's placements, widths and sizes and their controls (frames 29a and 29c) differ from the hand-off in these points:

- The Complete banner, which drops onto the card from above, hangs 24px below a top corner's card and over the top of the sidebar's (24px below its top edge), where the source has no room above the card. The hand-off draws the Complete only in the bottom right corner.
- The four sparkles of the resting Complete keep their places to the card's edges at every width: the right-hand two sit 2px and −8px from the right edge, the prototype's 620 and 630px from the left of its 660px card.
- The WON! stamp is at most as wide as the card (it was at most 620px), so a narrow sidebar's stamp stays on the screen. The hand-off draws no stamp on a narrow card.
- The sidebar has no "1 / 2" beside its page dots, which `03-components.md` lists for the sidebar variant; 29c draws only the dots, at the sidebar's foot.
- The sizes' choices read S, M, L and XL in both languages, with no longer name for a screen reader; 29a gives none.
  This is a component change, not a token block.

**Why.** Ticket #690 of spec #477 (2.0.0 – Showtime, stories 30–33, 37–38). The banner and the stamp must stay inside the 1920 × 1080 source wherever the card sits.

**What the handoff needs to take it in.** The Complete banner and the WON! stamp on a top corner's card and in a narrow sidebar, and the sidebar without "1 / 2". Then this entry goes.

## 2026-12-11 · #689 · What shows: stand-in icons, the Pinned marker on open rows only, the skeleton as today

**What changed.** What shows on the Overlay settings page and the Overlay's card and rows (frames 29a and 29e) differ from the hand-off in these points:

- The hand-off's icons `title` (Winnie name), `avg_pace` (Challenge Timers) and `keep` (Pinned marker) have no cuts among its icon files: the switches' discs take `sell`, `schedule` and `push_pin`, and so does the row's Pinned marker (`push_pin` for `keep`). `sentiment_satisfied` (Faces) joins `app/assets/icons/` from the hand-off's cuts.
- The Pinned marker shows on a Pinned Challenge that is not Won, as the Workspace's tape does; 29e draws no Won Pinned row. A screen reader hears ", Pinned" after the game, as it hears ", Running" and ", Won".
- A Challenge without a Variant has no line under its game, also with Variants on.
- With the Winnie name and the progress off, and no chip to show, the header is not drawn, so it leaves no gap; a Given up chip or the offline chip still shows in it, at its right.
- With more than one page the list is as tall as the fullest page at the rows' least height (66px, or 58px without the Challenge Timers). A Variant's line or a game on two lines makes a row taller than that, so with them a page of fewer rows can be shorter than a full one.
- The loading skeleton is 18a's whatever the settings: it shows before they are known.
  This is a component change, not a token block.

**Why.** Ticket #689 of spec #477 (2.0.0 – Showtime, stories 15–23, 28–29) and Chris's call on #744 (Variants and the Pinned marker off by default). The icon set is the hand-off's cuts the app ships (CODING_STANDARDS § Design).

**What the handoff needs to take it in.** Cuts for `title`, `avg_pace` and `keep`, or 29a and 29e with the stand-ins; a Won Pinned row in 29e; a row without a Variant among rows with one; the header with only a chip; and the list's height with Variants. Then this entry goes.

## 2026-12-11 · #695 · Players on the Overlay: `group` for `groups`, the overlap as on the rows, room for the chips

**What changed.** The Players on the Overlay and their switch (frames 29a and 29e) differ from the hand-off in these points:

- The Players switch's disc shows `group`, where 29a draws `groups`, which has no cut; as on the Winnie settings' Players switch (#682).
- With six chips or more on a row, every chip after the first overlaps the one before by 14px, as on the Workspace's and the Shared View's rows (#481, #743, Chris's call on #744); the kit's `.ov-players` overlaps only the sixth and later.
- All's dot shows the app's twelve Player colours, not the deepened ones: it is no text. A chip and All are each a picture named by the Player's full name or "All Players", in the card's language.
- With more than one page the list is as tall as the fullest page at the rows' least height (#689's entry): a row with chips is taller than that, so a page of rows with chips can be taller than one without.
- The fit (`fit.ts`) counts the chips' line on every row while the Winnie has Players on and the switch is on, also on rows that have none, so a page never runs past the 1080px frame.
  This is a component change, not a token block.

**Why.** Ticket #695 of spec #477 (2.0.0 – Showtime, story 24) and Chris's call on #744 (Players under the game, the overlap as on the rows).

**What the handoff needs to take it in.** A cut of `groups` (or 29a with `group`), 29e's `.ov-players` overlapping every chip from the sixth, and the list's height with chips. Then this entry goes.

## 2026-12-11 · #691 · Overlay fonts: the device's emoji, no Mochiy in the other stacks, the fonts' names untranslated

**What changed.** The Overlay's six fonts and their tiles (frames 29a and 29d) differ from the hand-off in these points:

- Emoji in a name or a game come from the device's emoji font, as everywhere else in the app's pages, where `02-tokens.md` puts Twemoji after M PLUS Rounded 1c. The app's Twemoji file is the Preview Cards' (#471), which no stylesheet names.
- A chosen font other than Mochiy Pop One falls back to M PLUS Rounded 1c and then the device's fonts (`'Fredoka', 'M PLUS Rounded 1c', ui-rounded, system-ui, sans-serif`), where the kit's `--ov-font` puts the whole display stack after it, Mochiy and the ellipsis face (#525) included. So the Overlay downloads only the chosen font, and the "…" of a cut name is the chosen font's own. Mochiy Pop One keeps today's display stack.
- The tiles name each font by its family, the same in both languages; only its line and the sample "Bär 1:24" come from the message files.
- The fonts are set on the card's frame as `--font-display` and `--font-weight-display`, which every display part already reads, where the kit sets `--ov-font` and `--ov-fw`.
- Since #828 (spec #807, stories 13–15) there are twelve fonts, where frame 29d draws six: Inter (700), Poppins (600), Montserrat (700), Rubik (600), Outfit (600) and Space Grotesk (700) join, each with a tile, self-hosted like the six (OFL-1.1, `licences/`). Their digits need no figures of their own: every timer character sits in a fixed slot, and no digit of the six is wider than the slot.
  This is a component change, not a token block.

**Why.** Ticket #691 of spec #477 (2.0.0 – Showtime, stories 34–36, 59–60): the Overlay requests only the chosen font, and no font comes from another company's server. The orchestrator's call on #477: the emoji follow the app's existing approach.

**What the handoff needs to take it in.** `02-tokens.md`'s Overlay fonts with the device's emoji and the fallback stack above, or Twemoji declared for the app's pages. Then this entry goes.

## 2026-12-11 · #734 · The Game Mode and the Gauntlet's card: stand-in icons, a plain Run chip, no Life motion yet

**What changed.** The Game Mode in Create Winnie and the Winnie settings, and the card of a Gauntlet (frames 25a–25c), differ from the hand-off in these points:

- Three icons the frames draw have no cut in `assets/icons/`: the "Lives are" row's disc shows `group` for `group_work`, the Per Challenge segment `format_list_bulleted` for `view_agenda`, and the switch dialog's Goes list `remove` for `remove_circle`. `local_fire_department` and `history` are the hand-off's cuts.
- The dialog before a switch to Standard is the app's modal with Give up's Mist disc and its 520px card, where 25b draws the sunken settings disc and a 600px card. Its confirm is the plain control colour with the flag, as drawn.
- The Lives' number takes the plural: "1 / 1 Life", where 25c reads "/ 1 Lives".
- Create Winnie's closed Advanced settings keep today's fixed line while every setting is a new Winnie's, and say nothing for a Gauntlet, where 25a's note builds "Gauntlet, 1 Life, losses on, no Discord." (Chris's call on #698).
- A lost Life does not drain and the last Life does not pulse (04-motion-and-sound.md Part 10): the shields change at once, as under reduced motion. Both need recipes of the motion engine.
- Not in this ticket and so not drawn yet: In order's row (#739). The card's "This Run" well and the rows' Run numbers came with #735 (its entry below).
  This is a component change, not a token block.

**Why.** Ticket #734 of spec #698 (2.0.0 – Showtime, stories 1–28, 50–52, 54). Icons are flagged, never improvised (CODING_STANDARDS.md § Design); Runs, the Reset's moment and In order come with their own tickets.

**What the handoff needs to take it in.** Cuts of `group_work`, `view_agenda` and `remove_circle`; the switch dialog in the app's modal; "1 / 1 Life" in 25c; and names for the drain and the pulse in 04-motion's Part 10 that the engine can take. Then this entry goes, once #739 has built its part.

## 2026-12-11 · #735 · The Reset: no moment's motion yet, the note in this tab only, the dialog in the app's modal

**What changed.** The last Life and the Reset (frames 25c, 25d and 25f) differ from the hand-off in these points:

- The Reset moment plays no motion: no "Run 4 over" stamp over the list, no gold ring passing down the rows, no shields filling one after another and no hop of the Run chip. The state changes at once and the note appears, as 04-motion-and-sound.md Part 10 has it under reduced motion. A row whose timer had time in the Run hops its digits as after Reset timer (R34), and its Face plays its own change to Ready.
- The note says "Run 5 has begun." ("Run 5 läuft."), where 25f's says "Run 5 starts with your next timer.": the next Run begins at the Reset (spec story 38, Chris's call on #698). Its Runs button opens Runs (#736). A load brings it back, unannounced, while the new Run is unplayed, from the ended Run that Runs stores (#736); a note dismissed in one tab comes back after a reload until the Run is played, since nothing stores the dismissal.
- The last-Life dialog is the app's modal: the Lives left are a line at the top of its body, under the title, where 25f puts them above it; the hold fills in the button's own ink, as every held confirm's (#507), not 25f's Cherry-Cocoa; "Hold for a second to confirm" is the line under the confirm on a phone, and on a desktop the bubble after a press too short, as on Delete and Give up. On a phone the sheet's disc is Delete's Cherry disc with its lip, not the ringed one.
- The dialog's lists follow this Winnie: Stays adds "Players where they stand" while Players is on (spec story 39, Chris's call), and says "The Total Timer and its time" while the Total Timer is paused. With more than one Won Challenge, Resets counts them ("2 Won Challenges are Open again") where 25f names its one.
- The card keeps today's large Pause Winnie under the two wells, where 25c draws the medium one.
- A row's Lives pill on the last Life is one Cherry shield and "Last Life", as 25d draws it; the shields of the card, the dialog and the pills share one global stylesheet (`app/assets/css/shields.css`), the kit's `shield`.
  This is a component change, not a token block.

**Why.** Ticket #735 of spec #698 (2.0.0 – Showtime, stories 29–49, 53, 61–63). The moment's motion is new and needs recipes of the motion engine under names in 04-motion-and-sound.md (CODING_STANDARDS.md § Motion), as #734's drain and pulse do; the rest are the app's dialogs as they are, and Chris's calls on #698.

**What the handoff needs to take it in.** Names in 04-motion's Part 10 for the Reset stamp's land and leave, the rows' wave, the shields' fill and the Run chip's hop that the engine can take; 25f's note with "Run 5 has begun." and the Players line in Stays; the dialog in the app's modal; and 25c's card with the large Pause Winnie. Then this entry goes.

## 2026-12-11 · #736 · Runs: the settings' dialog, dates as the app writes them, and no Run chip on the Shared View yet

**What changed.** Runs (frames 25g and 25g-phone) differs from the hand-off in these points:

- The dialog is the Winnie settings' wide dialog (`UiModal` with `size="wide-settings"`), 800px wide where 25g draws 820px; on a phone the app's sheet. Its header, the scrolling body and its Close are as drawn, the header's close button included.
- When a Run ended reads as the app writes dates in each language: "10 Dec, 21:14" in English (`en-GB`), where 25g has "Dec 10, 21:14"; German as drawn, "10. Dez., 21:14".
- The current Run of a Per Challenge Gauntlet names the Lives each Challenge has ("3 Lives per Challenge"), and so does the subtitle ("Gauntlet, 3 Lives per Challenge"); 25g draws only Shared. On a phone a Challenge's time reads as its timer does ("Time 31:12", not "0:31:12").
- The Shared View's "View only" ("Nur zuschauen") is one sentence with the subtitle, and the German toggle reads "Run 4 zeigen" where 25g writes "Run zeigen 4".
- Runs opens from the card's Run chip, from Runs in the Winnie menu (after Settings, a Gauntlet's only; not drawn, Chris's call on #698) and from the Reset's note. The Shared View's read-only Runs (`SharedRunsModal`) opens from the Run chip of its Gauntlet line (#737).
- While Runs loads, its body says "Loading Runs…"; a failed load says why, with Try again. Neither is drawn.
  This is a component change, not a token block.

**Why.** Ticket #736 of spec #698 (2.0.0 – Showtime, stories 55–60, 78). The app's dialog and dates as they are, Chris's call on the menu item, and what the hand-off does not draw.

**What the handoff needs to take it in.** 25g in the 800px settings dialog, the dates as the app writes them, the Per Challenge lines, Runs in the Winnie menu, and the loading and error states. Then this entry goes.
**What the handoff needs to take it in.** Names in 04-motion's Part 10 for the Reset stamp's land and leave, the rows' wave, the shields' fill and the Run chip's hop that the engine can take; 25f's note with "Run 5 has begun." and the Players line in Stays; the dialog in the app's modal; and 25c's card with the large Pause Winnie. Then this entry goes, once Runs (#736) gives the note its button and its record.

## 2026-12-11 · #738 · Discord's Reset switch: the preview shows the post as it is posted

**What changed.** The Reset switch and its preview (frame 25j, `winnie-discord-settings.vue`) differ from the hand-off in these points:

- The preview shows the post's own words as Discord gets them, plain message text in the Owner's language with the Share Link last, as every post of the app is (#624's entry): the loud title "💥 RUN 4 IS OVER! 💥", which Challenge took the last Life and that Run 5 starts over, "Played by …" on its own line while Players is on, then one line with the Run's length, how many were Won in it and the Total Timer ("…, still running." or, paused, "…, kept."). 25j's embed with a cherry bar, three fields and the footer "Kitty vs. the world · Gauntlet, 5 Lives" is not built, and neither is the time "Today at 21:14".
- The preview's avatar is a plain Pink disc: the app ships no Winniebert cheer picture to put in it.
- The Challenge in the preview is the one running, else the topmost Open one; a Winnie with no Open Challenge, as in Create Winnie, shows "The preview shows once the Winnie has an Open Challenge." in its place.
- The Reset switch shows in Create Winnie too once the Game Mode is a Gauntlet, and is kept for Create as the other switches are.
  This is a component change, not a token block.

**Why.** Ticket #738 of spec #698 (2.0.0 – Showtime, stories 84–89): a preview is only honest if it shows what the channel gets, and the posts are plain text since #624. The design's Run length and Won in the Run are taken, as lines of the post.

**What the handoff needs to take it in.** 25j's preview as a plain-text post with the title, the Played by line and the numbers' line, a Winniebert avatar the app ships, and the empty preview's line. Then this entry goes.

## 2026-12-11 · #737 · The Gauntlet for Viewers: the banner's timing and motion, the Overlay's card, and a Preview Card the hand-off does not draw

**What changed.** The Shared View's Gauntlet (frames 25h, 25h-phone), the Overlay's line and Reset card (25i) and the Preview Card differ from the hand-off in these points:

- The banner and the Overlay's card follow the Reset's moment, which the snapshot carries, on the surface clock: the banner for 20 seconds from it, the card for 8. A Viewer who opens the Shared View within the 20 seconds sees the banner for what is left of them; an Overlay that loads within the 8 seconds shows the card for what is left. Each shows at the poll that brings the Reset, up to a poll late.
- The line after the banner goes once the next Run is played (a timer start, a Won, a Counter step or a Loss), the Workspace note's rule (Chris's call on #698), where 25h says the first Loss or Won. It reads "just now" in the first minute, minutes up to an hour and hours after (DE "gerade eben", "vor 3 Min.", "vor 2 Std."); 25h draws the minutes only.
- Screen readers hear "Run 4 is over. Elden Ring took the last Life. Run 5 has begun." in the page's live region, once, at the poll that brings the Reset (Chris's call on #698, as the Workspace's note says it), where 25h has "Run 5 begins." The banner itself is no live region, so it is not said twice.
- The banner drops in over `--dur-page-x` (460 ms), not `--dur-page`, which is the Overlay's 10-second page; it folds away over `--dur-base` as drawn. The Overlay's card lands as the WON! stamp does, upright, and leaves as it does; its last shields do not fill while it shows: the new Run's Lives are drawn full from the start. The engine's recipes are `resetBannerIn`, `resetBannerOut`, `resetCardIn` and `resetCardOut`.
- The Shared View's rows keep their 140px timer column, where 25h draws 128px; the totals sit under the Run's numbers as drawn.
- On the Overlay a Per Challenge row's Lives pill is the Workspace row's (`UiLifePill`), 34px tall beside the 40px pills.
- The Preview Card of a Gauntlet (not drawn) names it in a chip under the name, "Gauntlet · Run 4", in the Gauntlet chip's Cherry pair with its fire, and the name keeps one line for it; the alt line says "a Gauntlet in Run 4".
  This is a component change, not a token block.

**Why.** Ticket #737 of spec #698 (2.0.0 – Showtime, stories 75–77, 79–83). A Viewer's surfaces read only snapshots, so the moment is the Reset's own; the rest are Chris's calls on #698 and what the hand-off leaves out.

**What the handoff needs to take it in.** 25h's banner and line timed from the Reset and ending on the Run played, with the hours and the first minute; the screen-reader line "Run 5 has begun."; 04-motion's Part 10 naming the banner's drop at `--dur-page-x` and the card without the shields' fill; the Shared View's rows at 140px; the Overlay's Per Challenge pill; and the Preview Card's Gauntlet chip. Then this entry goes.

## 2026-12-11 · #739 · In order: the locked rows' text, the sticker's arrow, and what the hand-off does not draw

**What changed.** In order (frames 25a, 25b, 25e, 25e-phone) differs from the hand-off in these points:

- A locked row's game takes the muted text colour and its Variant stays as it is, where 25e fades the game to 62 % and the Variant to 80 %: faded, neither meets 4.5:1 on the row's surface (the axe check fails at 3.8:1). The Face sits at 62 % as drawn.
- The "Up now" sticker's arrow is `arrow_upward` turned round: the app ships no `arrow_downward` and the hand-off's icons have none.
- A locked row whose Challenge Timer runs (In order switched on mid-Run) keeps its Pause, not the lock: pausing always goes through (story 68). Not drawn.
- The locked grip keeps its focus, so its tooltip "Order locked until the Reset" shows on focus too; its name is that sentence with the game, as every row control's is.
- Switching In order on unpins every row at once, with no dialog, and switching it off brings Pin and the grips back at once; neither is drawn. A switch to Standard names "In order" among what goes, as 25b's Goes list does.
- The refusals a stale Workspace can meet (playing out of order, a Pin, a reorder once the Run is played) are the API error toast with their own sentences; not drawn.
  This is a component change, not a token block.

**Why.** Ticket #739 of spec #698 (2.0.0 – Showtime, stories 64–74). The contrast is the a11y check's; the rest is what the spec asks and the hand-off leaves out.

**What the handoff needs to take it in.** 25e's locked rows with the muted game and an unfaded Variant, an `arrow_downward` cut (or the turned arrow), a locked row with a running timer, the locked grip's focus, and the refusal toasts. Then this entry goes.

## 2026-12-12 · #729 · The Landing's entrance on the Changelog, the Profile, the Shared View and the Workspace

**What changed.** The Landing's entrance (#650, its entry above) comes to four more pages, where the handoff shows them at once. Each page's parts name how they come in (`data-entrance`), wait out of sight from the first paint under the same on-load pose (`main.css`), and come in with `m.landingEnter`, at least 80ms after the part before, once per page load and page (`usePageEntrance`, `takeEntrance` in `utils/motion/entrance.ts`). No page waits for a hero clip's turn. The parts:

- The Changelog: the hero's title (`drop`), its line (`rise`) and Winniebert (`arrive`); the rail (`left`); each Release (`rise`); the footer (`rise`). They come in as they scroll into view.
- The Profile: the heading (`drop`) and each part (`rise`), as they scroll into view.
- The Shared View: the summary, the Complete card, each row, Nothing to watch yet and the freshness line (`rise`), and the list's heading (`drop`), as they scroll into view, in the Broadcast Dialect as they are, with no variant of their own. The header stays, as the Landing's nav does.
- The Workspace: the summary, the Reset's note, the add row (#821) and the rows in view at the first paint (`rise`), one after another, in both Looks; every other row stands at rest and never comes in (`firstScreen`). A Winnie switch, a change from another device and the Owner's first press or key end every entrance still under way at rest, so no row travels while it comes in. Rows that a switch or the poll brings, and a later visit in the same page load, show at once.

The Overlay has none. Under Reduce motion every part is there at once. This is an engine and component change, not a token block.

**Why.** Ticket #729 of spec #763 (1.7.1, stories 27 to 33): only the Landing had an entrance, and the other pages felt flat next to it.

**What the handoff needs to take it in.** The Landing's entrance in `04-motion-and-sound.md` (#650's entry), with which part of each of these pages comes in which way, and the Workspace's rule of the first screen. Then this entry goes.

## 2026-12-12 · #697 · Halo: the lip from the app's clay, two ways to draw it, and every focusable part

**What changed.** The keyboard focus ring is Halo (candidate C of frames 28a–28c), with its tokens in `winnies-tokens.css` (`--focus-ring`, `--focus-halo`; `--focus-width` and `--focus-offset` stay 3px). Where the build differs from the kit's specimen (`winnies-kit.css`, `[data-focus="halo"]`):

- **The lip's depth** is the app's own, not the kit's fixed `--fl` (button 4, large 5, icon button 3): a clay control's ring reaches `--btn-lip` − 1px below its box, which is where its lip ends (`utils/clay.ts`): 5px for a Workspace button, 3px small, 7px large, 4px for the Win toggle, 1px disabled; a chip that is on and the Note pill 3px, the Changelog rail's current entry 4px, the Shared View's Note pill 2px. The ring takes the lip in at rest; a hovered control's grown lip and a pressed one's collapsed lip are not followed.
- **Two ways to draw it**, with the same look: a ring of its own (`focus-halo` in `main.css`, an `::after` round the whole shape) for a control with a lip or a shadow of its own, and the outline with the halo as a shadow (`focus-halo-outline`) for one without, where an `::after` cannot sit (a field) or would scroll with the content (a scroll area) or break across lines (a link in prose). A field keeps its well's shadow and adds the halo to it; a field in error keeps its Cherry ring in the gap, with the Halo ring outside it.
- **Every focusable part** shows it, beyond the kit's controls the frames draw: chips in their wells (the ring reaches 2px past the well's 4px padding), the Counter's typeable count (before: the card's 2px outline), text links, the navs' links and wordmarks, the Changelog's rail, scroll areas, Winniebert's boop, the admin panel. The Profile's sort trigger keeps the ring while its menu is open, as it kept the violet one. This is a component change, not a token block.

**Why.** The ring is the same on every control (spec #763); the app's lips are deeper than the kit's specimen, and a fixed `--fl` would leave the gap uneven at the bottom, the bug the ticket fixes.

**What the handoff needs to take it in.** In `03-components.md` Part 12, the lip depth as `--btn-lip` − 1px per control and the outline form for the parts without a lip; in `winnies-kit.css`, `--fl` read from the lip. Then this entry goes.

## 2026-12-12 · #764 · The Changelog without What's next?

**What changed.** The Changelog (`app/pages/changelog.vue`, `app/components/changelog/`) shows only the Releases. Frame CL-a and `ChangelogPage.dc.html` draw What's next? as a sunken section card above the releases, with the Sky disc, and as the rail's first entry, "What's next?" over "Coming up"; both are gone, with `content/whats-next/`, its component and its strings. The rail starts with the newest Release, which is marked current at the top of the page. This is a component change, not a token block.

**Why.** Spec #763 (1.7.1 – Briefing), story 36: the section of plans is no longer wanted.

**What the handoff needs to take it in.** CL-a and the Changelog's page without the What's next? card and its rail entry. Then this entry goes.

## 2026-12-12 · #766 · The Briefing's disclosure ease timed by the build, its chip is the rows' chip, and its dialog is the wide one

**What changed.** The Briefing (`app/components/ui/briefing.vue`, `app/components/winnie/briefing-modal.vue`, frames 31a–31f) follows `03-components.md` Part 13, but:

- **The disclosure's height ease** that `04-motion-and-sound.md` Part 13 asks for has no timing in the hand-off (Part 7 names it for Advanced settings, which opens at once in the app). The build eases the text's wrapper over `--dur-base` with `--ease-standard`, the chevron's 180° turn with it, under the recipes `m.disclose` and `m.chevronTurn`, names the hand-off does not have. `m.disclose` animates `height`, the one recipe on a layout property besides `m.themeReveal`'s `clip-path`, so what stands below the card follows in the flow. The gap above the text and the open card's 6px taller bottom are the wrapper's padding, so they ease with it.
- **"After the start's own moment"** is read as R25's longest part, its ring over `--dur-land` (600ms): a Winnie that starts while someone who has not chosen watches folds the Briefing 600ms after the start shows, with the same ease.
- **A removed Briefing** leaves with R14's exit (`m.exitRow`, its Mist puffs and `delete.poof` cue included) and the parts below it move up with the FLIP of the reorder motion (`m.flip`), on the Shared View, where the hand-off places it. The Workspace's panel, inside the summary, goes at once.
- **The chip** of its change highlight is the Shared View's chip of a row (`shared-highlight.vue`: 30px, Cocoa ink on gold, the keyline), with `sync` and "Briefing updated" on the card's top edge 22px from the right; the kit's `.ring-chip` is 32px with `--color-on-accent` ink and `--shadow-sticker`. The ring is a row's ring on the card's 30px radius. As the hand-off asks, it cues `shared.update` (B01) through the engine's cue hook as it appears; the app has no sound to play yet, as for every cue.
- **The dialog** is the kit's modal at its wide size, 660px, where `.brief-dialog` is 640px. Its hints are lines of the muted body text under the field.

The icons `assignment`, `assignment_add` and `sync` are taken from the hand-off's own source (Material Symbols Rounded, `05-assets.md`) in its four cuts, since `assets/icons/` does not ship them. This is a component change, not a token block.

**Why.** Ticket #766 of spec #763 (1.7.1): the Briefing's look, built on the kit's parts that exist; its motion came with the spec's review (Chris's decision), timed where the hand-off names an ease it does not define. The `.ring-chip` look needs a kit change of its own, which is not the ticket's.

**What the handoff needs to take it in.** In `04-motion-and-sound.md` Part 13 (and Part 7), the disclosure's duration and easing and its recipe names, the start's moment it waits for, and whether R14's puffs belong to the Briefing's exit; in `03-components.md` Part 13, the row's chip on the card and the 660px dialog; in `assets/icons/`, the three icons' cuts. Or the code takes `.ring-chip` once the kit has it. Then this entry goes.

## 2026-12-12 · #721 · The give-up moment's recipes under names of their own

**What changed.** `04-motion-and-sound.md` Part 14 gives the give-up moment (C06, C07) as a table of parts with no recipe names, so the engine (`app/utils/motion/engine.ts`) names them, where `CODING_STANDARDS.md` § Motion asks for the hand-off's names:

- `winniebertSigh`: Winniebert's inner wrapper, the breath in at 160 ms, the sigh at 440 ms and the settle at 1160 ms, as one animation; it cues `giveup.sigh` as the sigh starts.
- `sighPuffs`: the three Mist sigh puffs at 480 ms.
- `tearIn`: Winniebert's tear welling at 900 ms.
- `faceDroop`: each visible Face's droop (T07's droop) from 560 ms.
- `discIn`: a Face's Glum disc, the pre-drawn layer, fading in at the droop's 45 %.
- `pillPop`: the Given up pill's pop at 160 ms (R25's icon pop on the pill).

The loops keep the hand-off's names, `glum` and `well`. This is an engine change, not a token block.

**Why.** Ticket #721 of spec #763 (1.7.1): every recipe has a name in the engine, and Part 14 names none for these parts.

**What the handoff needs to take it in.** In `04-motion-and-sound.md` Part 14, these six names beside the rows they play, or names of its own the code then takes. Then this entry goes.

## 2026-12-13 · #702 · The admin panel's Catalog and its list of Games, which the handoff does not have

**What changed.** The admin panel's nav (#586 entry above) gains a third link, Catalog, with the count of what waits in the Catalog in a small Pink pill after its word, the count also in the link's accessible name ("Catalog, 23 waiting"). Its segmented row moved into `admin-segment-links.vue`, which the Catalog page draws again under the nav to switch between its two lists, Games and Time checks, each with its count (`admin-catalog-tabs.vue`). The list of Games (`admin-games.vue`) is the raised card and plain table of the lists of Winnies and Owners, with Game, Review, Owners and Challenges; above the table a `UiSegmented` filter (Unreviewed, Approved, Rejected, All) and a `UiTextInput` search; at each row's end two small buttons, Approve (`secondary`, icon `check`) and Reject (`ghost`, icon `close`), named with the Game ("Approve, Elden Ring"), the one the Game already has disabled. Under the table the kit's page controls (#824 entry below) with the admin lists' page size, which replaced "Show more" (#832). The list's Game name is an underlined link, as a Winnie's in the list of Winnies, and a column counts each Game's Unreviewed Variants (#703). A Game's page (`admin-game.vue`, #703) is the same raised card: a ghost "All Games" back button, the Game's name as the Mochiy `h1`, its Review as a `UiSegmented` (Unreviewed, Approved, Rejected) under it with a muted line while it is Rejected, then two plain tables under `h2`s: its Variants (Variant, Review, Owners, Challenges, and the list's Approve and Reject, named with the Game and the Variant: "Approve, Elden Ring, Hitless"; "No Variant" in muted italics for none) and its spellings with how many Challenges use each. This is a set of components, not a token block. Later tickets of spec #654 (fixing names, Expected times, Time checks, the merge) extend this entry.

**Fixing a name (#704).** Under the Game's `h1` a small secondary "Fix name" (icon `edit`) and, once an Admin fixed it, a ghost "Clear fixed name" (icon `undo`) after a muted line saying the fix holds. In a Variant's row two small ghost `UiIconButton`s before Approve, the same icons, named with the Game and the Variant ("Fix name, Elden Ring, Hitless"); none for "No Variant". A fixed Variant's name has a muted "(fixed)" after it. "Fix name" opens `admin-fix-name-modal.vue`: the app's modal (icon `edit`) with one inline `UiTextInput`, filled with the name shown now, its counter near 80 characters, a muted hint, and a refusal (a name another Game reads: merge instead) as the field's error.

**Time checks and Expected times (#705).** The Game's page's table of Variants gains two right-aligned columns after Challenges, Counted times and Expected time (`H:MM:SS` as a Challenge Timer, "None" muted without one). The list of Time checks (`admin-time-checks.vue`) is the list of Games' card and plain table without filter or search: per row the Owner's game over their Variant in a muted small second line ("No Variant" in muted italics for none), the Catalog's names the same way, the time, the Counter ("12 / 10", "No Counter" muted), the Variant's Expected time and counted times, and at the row's end a small ghost "Open Winnie" link (icon `arrow_forward`) to the Winnie's page in the panel, then Counts (`secondary`, icon `check`) and Doesn't count (`ghost`, icon `close`), named with the game and Variant ("Counts, Elden Ring, Hitless"); once a check is given its two buttons give way to the result as text with its icon, until the list is read again, and the page controls are under it (#832).

**An Admin's Expected time (#706).** In a Variant's row two more small ghost `UiIconButton`s before the name's, "Set Expected time" (icon `timer`) and, once an Admin set one, "Remove Expected time" (icon `restart_alt`), named with the Game and the Variant. The Expected time's cell keeps its `H:MM:SS` and, under it in muted small text, says "Set by an Admin, median 1:30:00" ("no median" without one). "Set Expected time" opens `admin-expected-time-modal.vue`: the app's modal (icon `timer`) with two `UiTextInput` number wells, Hours and Minutes, filled with the time set now, a muted hint, and a time out of range as the first well's error.

**Countable (ADR 0016, #838).** The Game's page's table of Variants gains a Countable column after Expected time, its head with the ⓘ info popover (`UiInfoPopover`) that says what Countable means; its least width grows from 1000px to 1200px. In each row a `UiSwitch`, named with the Game and the Variant ("Countable, Elden Ring, Hitless"), and, once an Admin chose, a small ghost `UiIconButton` beside it, "Hand Countable back to Winnies" (icon `undo`); under them in muted small text whether an Admin set it ("Set by an Admin") or why the rule says what it says ("A counted time had a Counter", "No counted time had a Counter"). A Countable Variant's Expected time, and the median beside an Admin's, read "0:30:00 per Unit", on the Game's page and in the list of Time checks; the Expected time dialog's hint says the time is for one Unit.

**Merging (#707).** Under the Game's `h1`, after the name's buttons, a small secondary "Merge into…" (icon `arrow_forward`: the kit has no icon for a merge), and in a Variant's row a small ghost `UiIconButton` of the same icon, named "Merge into…, Elden Ring, No hit", on every Variant with a name while the Game has another with one; none for "No Variant". Either opens `admin-merge-modal.vue`: the app's modal with the delete's look (Cherry disc, `danger` action, `destructive` focus) and its confirm held for a second (#507), with one field, the kit's combobox of the add row (`UiCombobox`): for a Game a search of the Catalog's Games (the display face), for a Variant the Game's others, listed as the field takes the focus (the body face); a muted hint, and "pick one first" as the field's error after a hold with none picked. Once one is picked, a paragraph says what the merge does to both; a refusal shows in the Delete Winnie modal's error box and the action reads Try again.

**Genres (spec #655, #711).** A Game's page gains, under its Review, an `h2` "Genres" with the Game's Genres as small sunken pills (`--color-surface-sunken`, `rounded-pill`, 12px heavy text; `admin-genre-list.vue`) in the list's order, a muted line saying who set them ("Set by Winnies.", "Set by an Admin: no sorting changes them.", or that it has none yet), a small secondary "Set Genres" (icon `sell`) and, once an Admin set them, a ghost "Hand back to Winnies" (icon `undo`). The list of Games gains a Genres column after the Unreviewed Variants, the same pills, "None" muted without any; its table's least width grows from 960px to 1140px. "Set Genres" opens `admin-genres-modal.vue`: the app's 660px modal (icon `sell`) with a muted hint and every Genre of the list as a small secondary `UiButton` toggle in a named group, held in its press-down look while on (`aria-pressed`) with `check` before its name; with three on the others are disabled, and saving with none shows the field error under the toggles. The Surprise's Genre toggles (`gtog`, frames 27b and 27f) are not used here: they are the Create Winnie modal's. Sort into Genres (#712) is a card of the panel's own (`admin-genre-sorting.vue`, the list's card at less padding) between the Catalog's switch and the list of Games: an `h2` "Genres", a muted line on what a press does, a muted count of the Approved Games that wait, and a small secondary "Sort into Genres" (icon `sell`), "Sorting…" with the button's spinner while a press is on its way; after a press a muted status line with `check` says how many were sorted, fit no Genre, failed and are left. Without a key for Claude the button stays focusable but off (`aria-disabled`), and a muted line under it, which describes it, says why; with nothing to sort it is off too. The list of Games' Review filter gains "Fits no Genre" as its last option, and the group's name becomes "Show", since that option is no Review; a Game that fits no Genre says "Fits no Genre" muted in its Genres cell in place of "None", and on its page that sentence takes the place of who set its Genres.

**Why.** Spec #654 (Backstage, in 2.0.0, stories 1 to 36, 44 to 59, 67 and 68): Admins review the Catalog's Games and their Variants from the panel. Spec #655 (stories 1 to 11 and 14) adds a Game's Genres and Sort into Genres to it, built from the panel's own parts as well. The spec rules a new design from Claude Design out: the panel is built from its own parts, desktop-first, usable from 1280px, and on a phone it only does not break.

**What the handoff needs to take it in.** Nothing has to, as for the #584 entry: the panel is the maintainer's tool. If it should be designed, frames for the Catalog page, its list switch, the nav's count, a Game's page with its Genres, Sort into Genres with its states, the merge dialog with a merge icon, the Genres dialog, and the list of Time checks in `01-screen-index.md`. Then this entry goes.

## 2026-12-13 · #714 · Surprise me in Create Winnie's 520px card

**What changed.** Surprise me is built from frames 27a to 27g (`winnie/create-winnie-surprise.vue`, `winnie/surprise-row.vue`, `ui/hours-stepper.vue`, `ui/toggle-chip.vue`, and `ui/segmented.vue`'s `detail` and `grid`), with these differences. Create Winnie keeps its 520px card (the #727 entry above), where 27a to 27f draw the 800px one: so the four quick picks stand two by two at every width (27b draws them in one row on a desktop), and the card's body scrolls between its header and its actions, which stay put, no taller than the window less 64px above and below (`UiModal`'s `scrolls`). On a phone the sheet keeps 13a-phone's stacked Cancel and Create Winnie, which its own scrolling body already keeps at its foot, where 27b-phone pins them as one row. The footer's lifting shadow while more is below (`modal-foot--lift`) and the list header's shadow once it sticks (`sx-head--stuck`) are not built: the header sticks on the panel's colour without them. The Surprise opens and closes at once, as Advanced settings does in the app, not with the height ease. A rolling row's text takes the muted ink, where the kit dims it to 40 % opacity, which fails the contrast check. The short and nothing-found notices carry no `role="status"`: every change, they included, is said in the panel's own polite region, since the modal leaves the page's region inert. A failed draw or reroll says the app's failure sentence under Surprise me, which no frame draws. The quick picks' accessible name is their word and their hours ("A day 10 h"). The motion is Part 11's, as recipes of their own without moment IDs: `m.surpriseEnter` (the first ten rows, not the first ten in view), `m.surpriseRoll`, `m.surpriseSwap`, `m.surpriseLeave`, `m.surpriseCloseGap` and `m.surpriseNotice`; the gold ring is `m.highlight`'s, and under reduced motion it shows without fading and goes after 3 s. The icons `auto_awesome` and `casino` are the hand-off's cuts. This is a set of components and an engine change, not a token block.

**Why.** The 520px card is the maintainer's decision for 1.7.0; the rest keeps to the app's own parts and to the contrast and screen-reader checks.

**What the handoff needs to take it in.** Frames 27a to 27f at Create Winnie's 520px with the quick picks two by two, 27b-phone with 13a-phone's stacked actions, the rolling row's text in the muted ink, the failure line under Surprise me, and Part 11's moments in `04-motion-and-sound.md` under the six recipes' names. Then this entry goes.

## 2026-12-14 · #717 · Minimal on the Workspace: Reduce motion, the cog's line, the done card on a phone

**What changed.** Three places where the Minimal Look (spec #653) follows the spec over frames 26a–26j; component and engine changes, not a token block.

- Reduce motion on top of Minimal turns all motion off, as it does in Kawaii: the `done` card's rise (`doneRise`), the dialogs' fades and every other recipe create nothing. `04-motion-and-sound.md` Part 15 says "no slides, fades only".
- The cog menu's line "The Look applies inside the app. This page stays Kawaii." shows on all four Showcase pages: the Landing, the Changelog, the Imprint and the Privacy Policy. Frame 26h draws it on the Landing.
- On a phone the `done` card's Share the win and Run it again stand one under the other at the card's width; frame 26b-phone draws them side by side. At 390px the German words ("Sieg teilen", "Nochmal spielen") do not fit two to a line.
- Complete's moment in Minimal, the `done` card fading in and rising 8px, is the engine's recipe `doneRise`: Part 15 gives the moment without a name, where `CODING_STANDARDS.md` § Motion asks for the hand-off's.

**Why.** The spec's stories: Reduce motion stops all motion whatever the Look, and the Look is chosen on every Showcase page, so each says that the page stays Kawaii. The stacked actions keep the page from scrolling sideways in both languages.

**What the handoff needs to take it in.** In `04-motion-and-sound.md` Part 15, say that Reduce motion on top of Minimal is no motion at all; in 26h, draw the `cog-note` on the Changelog, the Imprint and the Privacy Policy too; in 26b-phone, stack `done--phone`'s actions; in Part 15, the name `doneRise` beside Complete's row, or a name of its own the code then takes. Then this entry goes.

## 2026-12-14 · #720 · Minimal on the Overlay and its Look among the Overlay settings

**What changed.** Where the Overlay's Minimal Look (spec #653) differs from frames 26i, 26i-phone and 26j, or has no frame.

- The font stays the Streamer's, Mochiy Pop One by default; the frames draw Lexend (the product owner's answer to the hand-off's open question). With every font but Lexend the timers keep Kawaii's slots (0.7em and 0.36em), as Minimal's are Lexend's.
- The dark card's outer ring is `--ov-outer` #8C8580, the token table's Overlay column; the `--overlay-shadow` row and `07` say #7A736E.
- The Look control is the cog's Look switch with its small pictures (`UiLookSwitch`), not the settings' segmented choice; its line under it shows in both Looks, not only with Minimal on.
- The Calm note stays "Calm: no floating, no flips, no confetti. Things fade instead."; 26i words it for Minimal.
- Gone in Minimal: its second line is in the Overlay's full ink, not `--ov-soft`, which a Gone card has no palette for; it stays at 7:1.
- A Won row's green ring lasts as long as Kawaii's WON! stamp would, the paging's own wait; 26j says 2.2 s.
- The Overlay's paging in Minimal is the engine's recipes `pageRiseOut` (the rows on show fade out together) and `pageRiseIn` (the next page's rows rise 12px and fade in, `--stagger-list` apart), on the Responsive tier, where Kawaii's flip is Ambient: Minimal pauses the ambient loops, and its pages still turn. Part 15 gives the moment without names.

**Why.** The spec: the Overlay's font and its other choices stay the Streamer's (story 45), and Overlay text reads at 7:1. The switch is the app's one Look control, the same in the cog and here. The Calm note is the product owner's (A3). The ring follows the paging so the Complete entrance comes after it, as it does after the stamp.

**What the handoff needs to take it in.** In 26i, the Look switch, its line in both Looks and today's Calm note; in 26j, the Streamer's font, one outer-ring colour and Gone's line in the full ink; in `04` Part 15, the Won ring's length as the stamp's and the names `pageRiseOut` and `pageRiseIn` beside the paging's row, or names of its own the code then takes. Then this entry goes.

## 2026-12-14 · #719 · Minimal on the Profile, the Overlay settings page, the error page and the admin panel

**What changed.** Where the Minimal Look (spec #653) on these pages differs from frames 26d, 26f and 26i, or has no frame; component changes and one rule in the token file's Minimal block, not a deviation block.

- The admin panel has no Minimal frames. It takes Minimal through the tokens and through the kit's Minimal component rules on the shared pieces it is built from (buttons, icon buttons, switches, text inputs, modals, popovers, toasts, the choice group), as the product owner decided on 2026-12-14 when accepting the kit's rules. Its own components have no Minimal look of their own.
- The 404 keeps the requested path's chip under its line (frame 26f draws none), and the 500's error chip stands only above the heading, not again under the line.
- On a phone the Profile's filter chips wrap, as they do in Kawaii; 26d-phone has them scroll sideways. The Winnie cards keep their state word and pill and draw no state mark: they had no Face to replace, and 26d draws none either.
- The Overlay settings' sliders keep their 32px thumb (44px on a phone) with Minimal's 1px edge; the kit's Minimal thumb is 24px.
- The preview's part carries `data-look="kawaii"`, and the token file gives that attribute Kawaii's shared values again and stops Minimal's nested blocks there, so the Overlay in the preview keeps the Overlay's own Look on a Minimal page.

**Why.** The spec: the admin panel follows "through the tokens alone", and the kit's rules come with its shared pieces. The path chip, the wrapping chips and the thumb are the app's as built: what the page already shows stays, and a 24px thumb is below the phone's touch target. The preview shows the Overlay as it will look on stream.

**What the handoff needs to take it in.** A note in `01-screen-index.md` that the admin panel follows Minimal through the kit; in 26f, the 404's path chip; in 26d-phone, wrapping filter chips; in the kit, Minimal's slider thumb at the app's sizes; in `02-tokens.md` "Minimal", the `data-look="kawaii"` part. Then this entry goes.

## 2026-12-14 · #718 · Minimal on the Shared View: Gone's link, the empty state's icon, the Loading blocks

**What changed.** Three places of the Shared View in Minimal (spec #653) that frames 26e and 26e-phone leave out or draw otherwise.

- Gone keeps its chip with the Share Link that led here, between the line and Make your own Winnie; frame 26e draws the card without it.
- A Winnie with no Challenges shows "Nothing to watch yet" with `visibility` in the empty state's circle (`UiEmptyIcon`); no 26 frame draws the Shared View's empty state.
- Loading keeps its skeleton, at Minimal's corners, with no disc for Winniebert and the state mark's 24px slot for each row's first block; no 26 frame draws it.

**Why.** Gone's link is the spec's (#443) and says which link is gone; the empty state and Loading had to drop the Face and Winniebert like every other Minimal part.

**What the handoff needs to take it in.** In 26e and 26e-phone, draw Gone's link chip, the empty state with its icon, and Loading. Then this entry goes.

## 2026-12-14 · #798 · All's disc in the team's colours, and All's Put on… as radios under the one-Challenge rule

**What changed.** All (frames 29e, 30a–30d and 30g) differs from the hand-off in these points:

- All's icon is a filled disc of equal slices, one per Player in their colour, in the team's order, clockwise from the top; one Player fills it whole (`UiAllDisc`). The hand-off's `all-chip` draws a dot of all twelve Player colours. On a row, on the Shared View and on the Overlay it is the pill's dot before the word, 18px or 22px; on the Overlay its slices take the chips' deepened fills. On a Bench seat the disc is the chip itself, 36px (44px on a phone) with the Player ring and the control's lip, where 30b draws a round raised chip with the dot inside it.
- Without "several at once" All's Put on… lists its places as radios, as a Player's does, where 30c and 30d draw check boxes for All whatever the setting: All stands on one Challenge there. With "several at once" they stay check boxes.
- The disc can be greyed (no colour, 60% opacity), for All among a Won Challenge's Winners (#799); no frame draws it.
  This is a component change, not a token block.

**Why.** Spec #791, stories 25–30 and the grilling's decisions 9 and 10: the ring in a ring did not match the Players' filled chips, and without "several at once" All puts every Player on its one Challenge.

**What the handoff needs to take it in.** In `03-components.md` (`all-chip`) and frames 29e, 30a–30d and 30g: All's disc in the team's colours, the seat's disc as its chip, All's radios without "several at once", and the greyed disc. Then this entry goes.

## 2026-12-14 · #800 · The Gauntlet: the Losses line clear of the Loss button, nothing about the order above the list, a plainer last-Life dialog, Runs' Last Life, the Loss toast

**What changed.** Five places of the Gauntlet differ from the hand-off: component and copy changes, not a token block.

- Under a Gauntlet's Loss button on the Workspace, the line with the total Losses ("9 in total") stands 6px under the button, not the kit's 3px (`.gnum`'s gap, frame 25d).
- Above a Gauntlet's list of Challenges there is no "In order" chip, no "Order locked until the Reset" chip and no line about reordering until the Run is played (25a, 25e and their phones, `03-components.md`'s In order). "Up now" stays on the playable row, and the locked rows are as drawn.
- The last-Life dialog has no Resets and Stays panels and their texts (25b, 25f and their phones, `03-components.md`'s Last-Life dialog): the Lives line, the title, the sentence and the held End Run N are as drawn.
- In Runs, a Challenge whose Run ended on it says "Last Life" („Letztes Leben“) with the cherry broken heart, in a chip that fits its cell, where 25g, 25g-phone, 26a and the Design System say "Ended it"; the Losses column's header never breaks.
- The Loss toast names the unit, "Loss recorded. Cuphead is at 32 Losses." („Niederlage gezählt. Cuphead steht bei 32 Niederlagen.“, one Loss in the singular), without "It happens.", where 11-phone draws "Loss recorded. Cuphead is at 32. It happens.".

**Why.** Spec #791, stories 37 to 40, 44 and 45: at 3px the Losses line touches the button's lip, and the 3px ring of the Loss that would be the Reset covers it; only "Up now" should stay above the list; the dialog should ask its question and nothing more; "Last Life" with the heart names what ended the Run, and the chip and the header must not clip or break; and the number should read as Losses.

**What the handoff needs to take it in.** In the kit, `.gnum`'s gap at 6px where the chip is the Loss button, or a ring that leaves the line clear; 25a and 25e without the order chips and the line; 25b and 25f without the Resets and Stays panels; "Last Life" in 25g, 25g-phone, 26a and the Design System; the toast's text in 11-phone. Then this entry goes.

## 2026-12-14 · #796 · Explanations behind the ⓘ; the picked Game Mode's ring all round; the Gauntlet chip centred

**What changed.** Four places of the settings (spec #791, stories 20, 22 to 24) differ from the hand-off.

- A setting row's note (`winnie/winnie-setting-row.vue`), as "Turn on Track losses to use this." under Discord's "A Loss is recorded" with Track losses off (20a, the #727 entry), is the kit's ⓘ info popover (`UiInfoPopover`, spec #629) beside the row's title, where the hand-off draws a line with `info` under the description. The ⓘ's explanation still describes the switch, and its press is its own, not the row's.
- On a Showcase page the Look's `cog-note` (26h, `settings-controller.vue`) is the ⓘ beside the Look's word, where 26h draws a sunken note with `info` under the two choices. Its explanation still describes the choice.
- The picked Game Mode tile (`ui/mode-picker.vue`, 25a and 25b) draws its 3px running ring as its top shadow, all the way round, and its lip under the ring, 3px below it; built from the kit's outline, the lip covered the ring's bottom edge.
- The Gauntlet chip beside Discord's "A Run is reset" (25j) sits centred on the title's line, the title, the chip and an ⓘ in one row, where it stood 1px off the baseline and pushed the line taller below it.

**Why.** The maintainer's review of 2.0.0 (spec #791): an explanation of a control is the ⓘ beside its label, never a line with an "i" in the page (`CODING_STANDARDS.md` § Design), so the page shows only what the Owner acts on; and the picked tile and the chip read as cut off or uneven.

**What the handoff needs to take it in.** In 20a and 26h, the ⓘ beside the title or the Look's word in place of the note; in 25a and 25b, the picked tile's ring over the lip; in 25j, the chip centred on the title's line. Then this entry goes.

## 2026-12-14 · #794 · The Win Condition is the Variant

**What changed.** Wherever a person reads it, the Challenge's Win Condition is called the Variant (German: die Variante), in the field's label, help and suggestions, the empty Challenge list, the Landing's How it works and Example run, the Shared View, the Overlay settings, the admin panel and the server's words. The frames and `03-components.md` still say Win Condition and Siegbedingung, and their examples ("All stars", "no hits") are rules only: the app's examples mix a mode and a rule ("ARAM", "No deaths"). The Example run's Variants read as modes and rules too. The code keeps `spec` and `winCondition`: an engine change, not a token block.

**Why.** Ticket #794 of spec #791 (2.0.0 review, stories 6 to 9): "Win Condition" read as a rule for winning, where a Challenge's text can name a mode, a format or a category just as well.

**What the handoff needs to take it in.** Rename Win Condition to Variant (Siegbedingung to Variante) in every frame, board and copy file that names it, and use mixed examples in the Challenge fields' copy. Then this entry goes.

## 2026-12-14 · #801 · The compact Gauntlet card where the Workspace is narrower than the frames

**What changed.** The Gauntlet's Workspace card follows frames 33a–33c (`winnie/winnie-summary.vue`, `winnie/winnie-gauntlet-line.vue`, `ui/total-timer.vue`, `ui/time-total.vue`) in three places differently: component changes, not a token block.

- On a desktop the card sits in the Workspace's 1080px column, where 33a draws it 1376px wide. Beside Winniebert and the well with Start / Pause Winnie, the name's column is about 405px, so the Gauntlet line wraps its Lives (Shared, or "3 Lives · Per Challenge") under the two chips, and the card stands about 20px taller than a Standard card. The well, the progress bottom left and the right column are 33a's.
- On a phone the Gauntlet chip and the Run chip ("Run 4" is about 234px with their 10px gap) do not fit beside Winniebert's 80px in a 390px window (230px left): the Run chip wraps under the Gauntlet chip, still beside Winniebert under the name, and the card is one chip line taller than 33a-phone draws it.
- In Minimal on a phone the well spans the card, as the app's Standard card has it in Minimal, where 33c-phone (like 26b-phone) draws it content-wide.

**Why.** Spec #791 story 43 wants the Gauntlet card as compact as the Standard card in the app as it is: the Workspace's column and the chips' real widths (the display font at the kit's sizes) leave less room than the frames, and the Minimal well stays as the Standard card's.

**What the handoff needs to take it in.** In 33a and 33b, the card at the Workspace's 1080px column with the Lives on their own line under the chips; in 33a-phone and 33b-phone, the chips measured with the app's font, or a smaller Run chip; in 33c-phone and 26b-phone, the well at the card's width, or a ticket that makes both Minimal cards' wells content-wide. Then this entry goes.

## 2026-12-14 · #793 · The welcome hands over to Create Winnie

**What changed.** Frame 02 (`app/components/welcome-card.vue`) draws the welcome without the three numbered steps and with only the lead's first sentence ("A Winnie is your list of gaming Challenges, with one Total Timer that runs while you play."), without "Name your first one.". Its Create Winnie creates nothing itself: it opens the Create Winnie dialog (frame 13a) with the field's name, also an empty one, and a cancelled dialog gives its last name back to the field. So the welcome shows no field message, counter refusal or Quota state of its own any more: the dialog shows them. Winniebert above the title is the boopable one (`UiWinniebertButton`, S02), where the frame draws him as a picture. This amends the #399 entry's steps and Quota state. This is a component change, not a token block.

**Why.** Ticket #793 of spec #791 (2.0.0 review, stories 1 to 5): a new Owner should see every choice Create Winnie offers before the first Winnie is made, the steps said what nobody needs, and Winniebert should behave the same on every surface.

**What the handoff needs to take it in.** Frame 02 and 02-phone without the steps and with the one-sentence lead, a note that its Create Winnie opens 13a with the typed name, and Winniebert drawn as the boopable one. Then this entry and the #399 entry's steps go.

## 2026-12-14 · #802 · The Briefing's pill says Expand and Collapse

**What changed.** The Briefing's toggle pill (`ui/briefing.vue`, frames 31a–31f) says "Expand" (German: „Ausklappen“) on a folded Briefing and "Collapse" („Einklappen“) on an open one, where the frames say "Read" and "Fold" („Lesen“, „Einklappen“). The wrapper of the text eases its height with no padding of its own, so the fold ends without a jump; the gap above the text is an inner part's.

**Why.** The maintainer's review of 2.0.0 (spec #791, stories 46 and 47): "Read" does not say what the button does, and "Fold" has no pair that reads as its opposite.

**What the handoff needs to take it in.** In 31a–31f, the pill's two words. Then this entry goes.

## 2026-12-14 · #799 · A Won row shows its Winners, greyed

**What changed.** A Won Challenge's row shows its Winners on the Workspace, the Shared View and the Overlay, where `03-components.md` (`player-chips`) says a Won row never shows chips and no frame draws them:

- The Winners stand where the row's chips stand, in the record's order, by the names they had at the Won: greyed Player chips, or the greyed All pill when All won it (`PlayerWinners`, `overlay-player-chips.vue`). A greyed chip has no Player colour, as the record keeps none and a removed Player has none left: the sunken well's fill with the muted ink, the Player ring, no lip, drained by a grayscale filter (`UiPlayerChip`'s `greyed`). The greyed All pill is drawn the same way, with All's greyed disc (#798) in it (`UiAllChip`'s `greyed`). On the Overlay the fill is the well (`--ov-well`) and the ink the soft one (`--ov-soft`), 7:1 on every palette.
- The greyed disc's slices are the colours of the Winners in the record who are still on the team, in the record's order, drained: a removed Player's slice goes, though the record keeps their name, and a Player added after the Won is never in it. With none left it is the plain well.
- They are pictures, not controls: no menu, no drag, no hover, no tooltip, the arrow cursor. One group named "Winners" („Sieger“), each chip named by its name, All by "All Players".
- On a phone the Workspace's Winners are 30px pictures 8px apart on the chips' line, not 36px chips in 44px targets, as nothing is pressed; the Shared View's are as its chips.
  This is a component change, not a token block.

**Why.** Spec #791, stories 31–36: who won a Challenge stays to be seen after the Won sends the Players back to the Bench. The muted ink on the well keeps axe's contrast, which a faded chip would not.

**What the handoff needs to take it in.** In `03-components.md` (`player-chip`, `player-chips`, `all-chip`) and frames 29e, 30c and 30g: a Won row's Winners, the greyed chip and the greyed All pill, and the disc's colours after a Player's removal. Then this entry goes.

## 2026-12-14 · #797 · The settings groups fold; Create Winnie is the wide dialog; the Lives are tiles

**What changed.** Three places of the settings (spec #791, stories 17 to 19 and 21) differ from the hand-off.

- Each group of the Winnie settings (`winnie/winnie-settings-group.vue`, 20a and 13a's `settings-group`: Game Mode, Losses, Discord notifications, Players) folds on its own, folded whenever its dialog opens. Its heading is the fold's head (`ui/fold-head.vue`), one button across the group's width: the heading's 22px display title, then, folded, a one-line summary of the group's state on the right in the muted ink ("Standard", "Gauntlet · 3 Lives", "Gauntlet · 3 Lives per Challenge", "On", "Off", "On · 4 Players", "Not set up", "Failing", "2 on", "All off"; `utils/settings-summaries.ts`), and a 40px control disc with the chevron, which turns when it opens. Open, the group's line and status stand left and its settings right, as in 20a. The button is named by the title and, folded, a comma and the summary. The fold opens and shuts at once, without the disclosure's height ease, as Advanced settings did. 20a and 13a draw every group open, with no fold.
- Create Winnie (`winnie/create-winnie-modal.vue`, 13a, 27a–27f) is the Winnie settings' wide dialog (`UiModal`'s `wide-settings`, the #727 entry): 800px, its header with the settings size's 52px sunken disc where 13a has the Pinned 48px one, and the same folded groups under the name and Surprise me, divided from them by a 2px line. Its Advanced settings disclosure and the closed line under it ("Losses off, no Discord, no Players …") are gone. This amends the #727 entry's Advanced settings and the Surprise entry's 520px card; on a phone it stays 13a-phone's sheet.
- A Gauntlet's Lives, Shared or Per Challenge (`winnie/winnie-game-mode.vue`, 25a and 25b), are two tiles of the Game Mode picker (`ui/mode-picker.vue`), stacked, each with the plain sunken disc, its icon (`group`, `format_list_bulleted`), its name and its line, under the title "Lives are", where 25a draws the kit's segmented control under the row's text and the picked one's line beside it.

**Why.** The maintainer's review of 2.0.0 (spec #791): the settings had grown into one long page, Create Winnie showed them in a narrow column behind a fold of its own, and the Lives' segmented control looked squeezed.

**What the handoff needs to take it in.** In 20a, 20a-phone, 13a and 13a-phone, the groups folded with the head and its summary, and one group open; 13a in the 800px dialog without Advanced settings; in 25a and 25b, the Lives as the picker's two tiles. Then this entry goes.

## 2026-12-14 · #795 · Surprise me: 6 to 99 hours, three picks, the gift and the Genres folded

**What changed.** In Create Winnie's Surprise (`winnie/create-winnie-surprise.vue`, frames 27a–27g), "Or let Winnies surprise you" draws the gift (`redeem`, its four cuts taken from Material Symbols Rounded as the hand-off's are) where the frames draw `auto_awesome`. The stepper takes 6 to 99 hours and opens at 6, where the frames and `03-components.md` say 1 to 24 and 3; its well takes two digits at most and nothing else, and the number and its unit sit centred in it together, where the frames right-align the number in a two-digit slot (`ui/hours-stepper.vue`). The quick picks are three over one row, Half a day 6 h, A day 12 h and A marathon 24 h (German: „Ein halber Tag“, „Ein Tag“, „Ein Marathon“), where the frames draw four (An evening 3 h, An afternoon 5 h, A day 10 h, A marathon 24 h) in one row on a desktop and two by two on a phone (`seg--grid`); on a phone a pick's word wraps rather than leave its third of a narrow row (`ui/segmented.vue`). The Genres are a fold of their own, closed at first: its header is a disclosure reading "Genres · optional" with what applies after it ("2 chosen", or "A colourful mix" for none), and the help line under the chips is gone. This is a component change, not a token block.

**Why.** Ticket #795 of spec #791 (2.0.0 review, stories 10 to 16): the Surprise took any text and opened at hours no Catalog fits, its sparkle read as an AI feature, and its Genres filled the dialog before the Owner asked for them.

**What the handoff needs to take it in.** In 27a–27g and `03-components.md` Part 11, the gift beside the toggle and its four cuts in `assets/icons/`, the stepper's 6 to 99 and its centred number, the three picks over one row on both widths, and the Genres as a closed fold with its header's summary. Then this entry goes.

## 2026-12-16 · #824 · The Profile's Winnies in pages, and page controls from the kit

**What changed.** The Profile's list of the Owner's Winnies (`profile/profile-winnies.vue`) shows four rows a page, 12 Winnies at three columns, 8 at two and 4 at one, with page controls under it once there is more than one page. The controls are a new kit part, `ui/page-controls.vue`, which the hand-off does not draw: Back (`arrow_back`) and Next (`arrow_forward`) as the small secondary button, the page numbers as the small round button, the current one the primary colour and the rest ghost, a gap ("…") for the pages left out past seven, and "Page 2 of 5" in the muted strong text under them. On a phone the numbers take a line of their own, then Back and Next at the line's two ends, then "Page 2 of 5". This is a component change, not a token block.

**Why.** Ticket #824 of spec #806 (2.0.0's second review, stories 23 to 28): the list grew without end. The spec asks for no new design, so the controls are built from the kit; the admin panel's lists reuse them (#832).

**What the handoff needs to take it in.** A frame of the Profile's list with the page controls under it, on a desktop and a phone, and the page controls in `03-components.md` with their states (first page, last page, past seven pages), and the admin lists' variant (#832). Then this entry goes.

**The admin panel's lists (#832).** The lists of Games, Time checks, Winnies and Owners come in pages of 10, 25 or 50 (spec #808), under each the same controls (`admin/admin-pages.vue`) with two additions the Profile does not use: the list's total on the position line ("Page 2 of 14 · 137 in all"), and under it a page-size choice, the muted strong words "Per page" beside a `UiSegmented` of 10, 25 and 50. They show while there is more than one page, and while a size above 10 is chosen, so it can be chosen back with one page.

## 2026-12-16 · #822 · The Look switch shows Winniebert and a circle

**What changed.** The Look switch (`ui/look-switch.vue`, in the settings menu and in the Overlay settings) draws Winniebert on its Kawaii side and the outlined circle on its Minimal side, where the hand-off's `cog` draws two `look-mini` specimens (polka dots on pink, two lines on warm grey). Winniebert is the static picture with the headband (Locked in, `winniebertPicture`), with a body 20px wide. The circle is the Material Symbols outlined circle (`radio_button_unchecked`, `--icon-sm`). This puts Winniebert in a menu and below 96px, which `03-components.md` `nini` forbids ("Min 96px. One per screen. Never in the Overlay, nav, rows or menus"); the glossary carries the exception (#805). This is a component change, not a token block.

**Why.** Ticket #822 of spec #806 (2.0.0's second review, stories 14 to 16): the Owner recognises the Look at a glance, and the Minimal Look's calm reads in a plain outline. The pictures are decorative and keep no colour of the page's Look or Theme, so the switch's contrast is the words' alone.

**What the handoff needs to take it in.** `cog` in `03-components.md` with a tiny Winniebert for Kawaii and the outlined circle for Minimal in place of `look-mini--kawaii` and `look-mini--minimal`, and `nini`'s rule allowing that one picture in a menu. Then this entry goes.

## 2026-12-16 · #820 · No state chips in Minimal, and a flat freshness bar

**What changed.** The Winnie card shows no state pill in Minimal, on the Workspace (`winnie/winnie-summary.vue`) and on the Shared View's summary (`shared/shared-summary.vue`), where frames 26b, 26b-phone, 26e and 26e-phone draw the state's pill before the progress bar, and on a phone under it; a Given up Winnie keeps its pill, as in Kawaii. A Shared View's Challenge row (`shared/shared-challenge-row.vue`) shows no status chip in any state, Look or width, where 17b-phone (D52) leads a row's chips with Running, Paused or Won and 26e and 26e-phone give every row its chip, Not started included. The Total Timer and the Challenge Timer say the state to a screen reader, as they did in Kawaii. In Minimal the freshness bar (`shared/shared-freshness-line.vue`) is flat: the bar and its disc have 1px edges and no lips, the fresh disc a still dot with no ring round it, and its two lines take the Look's `--font-weight-display` and `--font-weight-strong`; no frame draws it in Minimal. This is a component change, not a token block.

**Why.** Spec #806, stories 8 to 11 (the second review of 2.0.0): the chip said what the timer, the colour and the state mark already said, and the freshness bar was Kawaii's on a Minimal page.

**What the handoff needs to take it in.** Frames 26b, 26b-phone, 26e, 26e-phone and 17b-phone without the state pill and the status chips, and a Minimal freshness bar on 26e and 26e-phone. Then this entry goes.

## 2026-12-16 · #829 · "Own": a palette from the Streamer's colour

**What changed.** The Colours group (`overlay-settings/overlay-settings-colours.vue`, frame 29a) has a seventh palette tile, "Own" („Eigene“), where 29a draws the Own accent switch with its eight swatches and hex field under it. Its swatch is the palette of the Streamer's colour, the first swatch's until one is picked. A press of it (a click, Enter or Space, not the arrows) chooses it and opens the browser's colour picker. While Own is chosen, the eight swatches stand under the tiles as quick picks, and after them the browser's colour input (`ui/colour-swatches.vue`): a 36px round control in the colour in force, inside a 3px ring of the swatches' hues, with "Any colour" („Beliebige Farbe“) beside it. The picker shows its colour on the preview while it moves and writes it where it is let go. The hex field is gone. Another palette keeps the colour for Own.

The palette (`app/utils/overlay-look/own-palette.ts`) replaces 02-tokens.md's "Own accent", which drew the ring as picked and deepened the progress: every colour of the palettes' table changes with the colour, on both cards and in both Looks. Each takes the colour's OKLCH hue and the lightness of its step, the average of Winnies, Lilac, Sky and Peach in that column. The ring keeps the colour's own chroma; the other steps take those palettes' chroma, less for a paler colour, so a grey gives greys. Where sRGB cannot show a step, its chroma gives way. An ink moves away from its surfaces until it reads at 7:1, the progress's on its pill included, and the ring until it stands at 3:1 on the card and under its glyph, which is white on the light card and cocoa on the dark one, as on the other palettes. The card's frame carries the palette as `--ov-own-*`, which a `[data-ov-palette="own"]` block of the token file sets as its `--ov-*` colours, so transparent's white text still wins. It amends the #692 entry (the Own accent's row with `tune`, the accent's progress fill and the hex field). This is a component change and a token change in both copies of the token file, not a deviation block.

**Why.** Ticket #829 of spec #807 (2.0.0's Overlay settings, stories 16 to 20 and 25): the own accent seemed to do nothing on a paused preview, its hex field took a colour only on Enter or when it was left, and a colour of the Streamer's own should give a whole palette, as readable as the other six. A colour picker of our own is out of the spec's scope.

**What the handoff needs to take it in.** In 29a and `03-components.md` Part 9 "Colours", the Own tile and, under the tiles, the swatches and the colour input in place of the switch and the hex field; in `02-tokens.md`, "Own" with its steps and contrast rules in place of "Own accent". Then this entry goes.

## 2026-12-16 · #826 · No Placement: the Overlay is the corner card top left, and the Landing keeps its look

**What changed.** The Overlay settings have no Placement group (frame 29a's six picture tiles) and the Overlay no sidebar (frame 29c's `sidebar-left` and `sidebar-right`): the card always sits top left in its 1920 × 1080 source, 48px from the left and top edges, and grows downward (`overlay-look.css`). The Complete banner hangs 24px under the card, as it did under a top corner's, where frames 18e and 18f draw it over a bottom-right card. The Width moved into the Size group, under the size letters, until #827 builds that group anew. A new Streamer's What shows starts with the Variants, the Pinned marker and Winniebert on and Losses, Faces and Players off. The Landing's example run (`landing/landing-example-overlay.vue`) keeps the card it has always shown: at the bottom right, clear of the stage's LIVE pill, with Faces, Losses and Players on and no Variants, Pinned marker or Winniebert. This is a component change, not a token block; `--overlay-sidebar-w` stays in the token copy until the hand-off drops it.

**Why.** Ticket #826 of spec #807 (the Overlay settings, stories 6, 7 and 26 to 30): a Streamer places and crops the browser source in OBS anyway, and the defaults should show the run and start lean.

**What the handoff needs to take it in.** Frame 29a without the Placement group, frame 29c without the sidebar, frames 18b to 18f with the card top left and the Complete banner under it, frame 29e with the new defaults, and `--overlay-sidebar-w` gone from `02-tokens.md` and the tokens. Then this entry goes.

## 2026-12-16 · #825 · Overlay settings: the full width, the preview taking the rest

**What changed.** The Overlay settings page (frames 29a and 29a-phone) differs from the hand-off in these points:

- The page uses the window's full width, not the Profile's 1080px column (`wide` in the page's meta, read by the Profile's layout); the nav and the footer span it too.
- From `lg` on, the settings stand in a column of 440px and the preview takes the rest, where 29a draws the settings at 600px and the preview at about 380px. The preview sticks vertically centred in the viewport (24px from the top while it is taller than the viewport), and on a very wide window its width stops where its height would leave the viewport.
- Below `lg` the preview comes first and sticks at the top, as 29a-phone draws it.

This is a component change, not a token block.

**Why.** Ticket #825 of spec #807 (2.0.0 – Showtime, stories 1–4): at 380px a streamer could not judge the Overlay as it looks on a 1920 × 1080 stream.

**What the handoff needs to take it in.** 29a at the full width, the settings at 440px and the preview filling the rest, centred in the viewport. Then this entry goes.

## 2026-12-16 · #827 · Overlay settings: Width and Size in one group, with sliders

**What changed.** The Size group (`overlay-settings/overlay-settings-size.vue`) holds the Width and then the Size, each under its name: its tiles as the kit's segmented choice over the row (Narrow, Normal and Wide; S, M, L and XL) and under them the kit's slider in a raised panel, as Paging's, with its value beside it ("720 px", "115 %") and its ends under it. The slider's own name is for a screen reader only, since the name above the tiles says it. A tile is marked exactly when its slider stands on it, and none between the tiles. Frame 29a draws the size letters alone and the width as three tiles beside the placement, with no slider. The width is any step of 10 px from 540 to 800 and the size any step of 5 % from 80 to 140, where `02-tokens.md` "Overlay sizes" names only the tiles' values. This is a component change, not a token block.

**Why.** Ticket #827 of spec #807 (the Overlay settings, stories 8 to 12): everything about the Overlay's size in one place, with any width and size between the presets.

**What the handoff needs to take it in.** Frame 29a's Size group with both parts, their tiles and sliders, and `02-tokens.md` "Overlay sizes" with the ranges and steps. Then this entry goes.

## 2026-12-16 · #834 · The admin panel reads by colour, and filter pills as wide as their words

**What changed.** The admin panel's lists (#584 and #586 entries above) are no longer plain, in both Looks, light and dark. In the list of Winnies (`admin/admin-winnies.vue`) the Game Mode is a 30px chip on the Game Mode tokens the mode picker wears: Standard on `--mode-standard-disc` with its ink, a Gauntlet on `--mode-gauntlet-disc` with its ink and the flame (`local_fire_department`) before "Gauntlet · Run 4"; the Winnie state is the app's `state-pill` in its small form, where the #584 entry kept it a word. The Winnie's, the Owner's (also in the list of Owners, `admin/admin-owners.vue`) and the Game's names (`admin/admin-games.vue`) are in the Look's `--color-text-accent` and `--font-display`. The kit's segmented choice (`ui/segmented.vue`) gains `fit`: each choice as wide as its words, not as the widest, and on a narrow row the choices wrap in a well with the segmented links' 25px corners; the Games' filter and the Winnies' Game Mode filter use it, every other segmented choice keeps equal widths. This is a set of components, not a token block.

**Why.** Ticket #834 of spec #808 (stories 7, 11, 33 to 35, 38 and 49): the panel read as bare words, and "Fits no Genre" („Passt in kein Genre“) broke out of its pill. The spec rules a new design out: the colour comes from the Look's own tokens.

**What the handoff needs to take it in.** Nothing has to: the panel is the maintainer's tool. If it is designed, its lists with the mode chip, the state pill and the names in the accent ink, and `03-components.md`'s `seg` with a fit-to-words form. Then this entry goes.

## 2026-12-16 · #840 · Surprise me: a drawn Counter's Target on its row

**What changed.** A Challenge the Surprise draws with a Counter (ADR 0016) says its Target on its row (`winnie/surprise-row.vue`): "Target 3" ("Ziel 3") after its Variant on the Variant's line, in the same muted ink and size at the heavier weight, never cut while the Variant before it is. A row without a Counter is as frames 27c and 27g draw it. Frames 27c to 27g draw no Counter on a drawn row. This is a component change, not a token block.

**Why.** Ticket #840 of spec #808 (stories 26 to 29): the Surprise may stretch a Countable Variant with a Counter, and the Owner sees the Target before creating the Winnie, still never a time.

**What the handoff needs to take it in.** Frame 27c with a row that has a Target after its Variant. Then this entry goes.

## 2026-12-17 · #857 · The admin panel as wide as the window, its tables without a sideways scroll

**What changed.** The admin layout (`app/layouts/admin.vue`) drops its 1240px frame and is as wide as the window, with its 16px padding (#584 entry above). Every table of the panel (the Winnies, the Owners, a Winnie's page, the Games, a Game's Variants, the Time checks and the Genres) lays its columns out by share, each column at least as wide as what its cells cannot break (a date, a chip, a pill, a line of buttons), so nothing runs into the next column and none scrolls sideways from 1280px on; at 1280px each share holds that much in English and in German. Below that, on a phone too, each keeps its least width of before and scrolls inside its card. A column's head wraps, where it stood on one line. In the Time checks, Challenge has the share of In the Catalog, and a row's fields and buttons stand at the small button's height (`--btn-h-sm`, the fields' `--input-h` set to it in the row) at the foot of their cells, on one line; Open Winnie wraps above Counts and Doesn't count when the cell is too narrow for all three. On a Game's page Variant has the largest share, a Variant's buttons wrap, and so does the note under an Expected time an Admin set. Approve and Counts are the button's `won` variant, Reject and Doesn't count its `danger` variant, where they were `secondary` and `ghost` (#702 entry above). The Genres table hyphenates (`hyphens: auto`) by the page's language.

**Why.** Ticket #857 of spec #849 (2.0.1 – Dice Roll, stories 21 to 26): every table was wider than the panel and scrolled sideways, the Time checks' fields sat at different heights, Variant wrapped over many lines, the Genres broke words without a hyphen, and the four answers looked alike. The spec rules a new design out.

**What the handoff needs to take it in.** Nothing has to, as for the #584 entry: the panel is the maintainer's tool. Then this entry goes.

## 2026-12-17 · #855 · Winners in their Players' colours, faded

**What changed.** A `winnies:deviation #855` block in the light and the dark block of `app/assets/css/winnies-tokens.css` (and its copy in `docs/design_handoff_winnies/frames/phone/`) adds three tokens: `--winner-fade` (40%), the share of a Player's colour in a Winner's fill, the rest the won row's surface (`--color-won-surface`); and `--winner-ink-tint` with `--winner-ink-base`, the initials' ink: 30% of the colour on black in light, white in dark. A Won row's Winner chips on the Workspace, the Shared View and the Overlay (`UiPlayerChip`'s `winner`, `overlay-player-chips.vue`) fill with their Player's colour faded so, on the Overlay its deepened fill, under that ink, with the Player ring and no lip; a removed Player's chip, whose colour is gone with them, is the won row's surface under its won ink (`--color-won-text`). All's disc among the Winners (`UiAllDisc`'s `winner`) fades each slice the same way, and its pill keeps a live All pill's surface and ink without the lip. The grey filter, the 60% opacity and the sunken well of the #799 entry above are gone. The Winners show the arrow in both Looks, not the row's open hand. In light the ink reads at 5:1 or more on the fill for all twelve colours and 7:1 with the Overlay's deepened fills; in dark white reads at 7:1 or more.

**Why.** Ticket #855 of spec #849 (2.0.1 – Dice Roll, stories 11 and 12): grey Winners lost their Player's colour, so nobody could tell who won. The spec rules a new design out.

**What the handoff needs to take it in.** The three tokens in `02-tokens.md`, and in `03-components.md` (`player-chip`, `all-chip`) and frames 29e, 30c and 30g a Won row's Winners in their faded colours. Then the blocks and this entry go.

## 2026-12-17 · #852 · No Look in the cog where the page's Look is fixed

**What changed.** The settings controller (`app/components/settings-controller.vue`) leaves the Look out where a layout holds a Look whatever the Preference says (`useLookFixed()`, set by `provideLook`): the Landing, the Changelog, the Imprint and the Privacy Policy. Its Showcase note, the ⓘ of the #796 entry, is gone with it, and so is its message `settings.look.showcaseNote` in both languages. The Workspace, the Profile, the Shared View, the Overlay settings and the admin panel keep the Look. It amends the #653 entry's line on the cog's note, and frame 26h's `cog-note`. It is a component change, not a token block.

**Why.** Ticket #852 of spec #849 (2.0.1 – Dice Roll, stories 5 and 6): the cog offered a choice on the Showcase pages that changes nothing there. The spec rules a new design out.

**What the handoff needs to take it in.** In 26h, the Landing's cog without the Look and its `cog-note`. Then this entry goes.
