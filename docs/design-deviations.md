# Design deviations

Where the app's copy of a handoff file differs from the handoff's own, on purpose. The handoff stays the design's source of truth (ADR-0001), and the two do not differ, except inside a block in the token file's copy that starts with `/* winnies:deviation #<issue> start */` and ends with `/* winnies:deviation #<issue> end */`. One entry per deviation, newest last: the date, the issue, what changed, why, and what the handoff would need to take it in, so the block can go.

An entry about the engine, or any change that is not a token block, has no block to name: its text says "an engine change, not a token block" (#337). It is still an entry in the shape above, with its issue number in the heading.

The rule is `CODING_STANDARDS.md` § Design; this file is the log it points to.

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

**What changed.** A game or Win Condition cut with an ellipsis (`app/components/challenge/clipped-text.vue`) shows its whole text in R10's tooltip on a mouse's hover and on a keyboard's focus only. A tap brings up none: the press that focuses the line hides the bubble (`app/components/ui/tooltip.vue`), so on a phone the whole text is read in the edit card, which a tap on the game or the menu's Edit opens. R10 and spec story 58 bring the tooltip up on focus, which a tap also gives. This is a component change, not a token block.

**Why.** Touch never hovers, and a press hides every tooltip of the kit, so a bubble does not sit on the menu or card that the same press opens (#430). The edit card already holds the whole text (`03-components.md` `challenge-row`, long content).

**What the handoff needs to take it in.** R10 in `04-motion-and-sound.md` and the long content of `03-components.md` `challenge-row` saying that on touch the edit card, not the tooltip, shows the whole text. Then this entry goes.

## 2026-12-03 · #435 · The Shared View's rows wrap to two lines and have no Idle word

**What changed.** On the Shared View's rows (`app/components/shared/shared-challenge-row.vue`) the game and the Win Condition each wrap to two lines and are then cut with an ellipsis, with no tooltip. SharedView.dc.html keeps each on one line with an ellipsis, and no frame draws a wrapped row. An open row, never started or paused, shows no word in the state column, where the prototype's rows show an "Idle" pill with `pause`; running and Won rows keep their "Running" and "Won" pills, and Pinned keeps its pin and word beside the game. This is a component change, not a token block.

**Why.** Spec #432 decided the wrapping: a Viewer has no edit card and the Broadcast Dialect no tooltip, so two lines are where nearly all of a long text is read. "Idle" is not a glossary word (it blurs Not started and Paused, `GLOSSARY.md`), and the Workspace's row (`challengeRowLook`) has no word for an open Challenge either.

**What the handoff needs to take it in.** `03-components.md` `challenge-row`, variant broadcast, and SharedView.dc.html's rows with the game and the Win Condition on up to two lines each, then the ellipsis, and with no word for an open row. Then this entry goes.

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

## 2026-12-03 · #446 · The Shared View under 640px

**What changed.** Under 640px wide (Tailwind's `sm`), the Shared View is laid out for the 390px floor, which no frame draws (spec #432, "Own builds"). The page's sides are 16px, not 32px (`app/layouts/shared.vue`). The header (`shared-header.vue`) keeps one row, smaller on a phone (#498, below). The Reconnecting banner (`shared-reconnect-banner.vue`) takes its own place above the header instead of lying over it, so the header's actions stay in reach. The summary (`shared-summary.vue`) has 20px sides and the Winnie name 34px, not 48px. Complete's card (`shared-complete.vue`) stacks the trophy over its words, with 24px sides and a 32px heading. A row (`shared-challenge-row.vue`) puts the Face and the game on its first line and the Counter and the Challenge Timer on the next ones, as the Workspace's row does under 640px. The freshness line's two lines (`shared-freshness-line.vue`) wrap instead of being cut. From 640px up nothing changes. This is a component change, not a token block.

**Why.** At 390px the desktop layout scrolls sideways, the banner covers Copy link and the theme control, and the freshness line's sentence and a long name's words are cut (#326, #446). The sizes are the nearest the page already uses; nothing new was drawn.

**What the handoff needs to take it in.** A 390px frame of the Shared View (17b with its Reconnecting banner, 17h, 17i and 17j) with this layout, or another one the code then follows. Then this entry goes.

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

**What changed.** The example run of frame 19a (`app/components/landing/landing-example-run.vue`) differs from `LandingPage.dc.html` in these places. Its three parts are the app's own components, each under its own Dialect (`<DialectPart>`), where the prototype draws look-alikes in Showcase: the Workspace card is the Workspace's summary over its Challenge rows, one under the other at up to 1080px, not the prototype's one card of 420px beside the rows; the Overlay part is the Overlay's corner card with its own stamp and banner; the Shared View part is the Shared View's summary and rows. The Shared View frame, which the prototype has in "Made for going live" only, is also the example's third part, under the stage, there as the live board where "Made for going live" keeps a still (#461). The address bar reads `winnies.christried.me/shared/4b1d7e52-9c3a…`, the real Share Link format with a made-up UUID cut short, not `winnies.app/shared/k1tty-vs-world`. The Shared View frame has no Copy link button, no "View only" pill and no freshness line; the Overlay has no link field and no "Copy Overlay link"; neither demo toast exists (#191). The stage's chip reads "Live", without an Owner's name (#184). The stage's four notes beside it are not built: the stage stands alone, centred. The pitch reads "A Winnie playing itself.", without "real" (#191). A Counter in the script counts in steps of the clock, and its last step reaches the Target, which wins the Challenge by the Counter's own rule, where the prototype counts in its own timer and wins in a step of its own. Autoplay is the kit's switch in a pill with its word. The run plays from the page's load, not from the moment the section scrolls into view. To make room for a part's own Dialect, `app/assets/css/dialect-parts.css` gives an element with a Dialect other than Showcase the root's value of every token a Showcase block redeclares, and the `showcase:` variant stops at such an element (`main.css`); the token file itself is unchanged.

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

**What the handoff needs to take it in.** Frame 19d's Winnie card without the Total Timer, the state chip, the Owner line and the running pip, with "N / M won", a "No Challenges yet" state, and fallback fonts named for a name's characters the display font lacks. Then this entry goes.

## 2026-12-04 · #467 · The Changelog's failure state: no staged failure, a shorter line, no chip and no GitHub link

**What changed.** The Changelog's failure state (`app/components/changelog/changelog-failure.vue`, shown by `app/pages/changelog.vue`) differs from frame CL-b and `ChangelogPage.dc.html` in these places. Try again really loads again and does not fail once on purpose; each Try again that fails shows the line "Still nothing…" and shakes the card, where the prototype reads "Still nothing. Try once more, the second try is the lucky one.". The `CHANGELOG.md · 404 Not Found` chip and "Read the release notes on GitHub instead" are gone. Back to winnies carries `arrow_back`, as the app's 404 button does, not `home`, which the app does not ship. Try again's busy label is "Looking again…" with the kit's spinner. The card has no grain, fingerprint or gloss sweep. Below `sm` the "4 · Winniebert · 4" row is zoomed to 60 % and the heading is 40px, so the card holds a 390 px phone with no sideways scroll; an own build. This is a component change, not a token block.

**Why.** #190 and spec #456: no staged fail-once, so a promise that the next try works would be false; the release notes no longer live in one file or on GitHub. The icon set is the handoff's cuts the app ships (`app/utils/material-icons.ts`). The 390 px floor allows no sideways scroll, and at the handoff's 190px numerals the row is wider than the phone.

**What the handoff needs to take it in.** Frame CL-b without the chip and the GitHub link, with "Still nothing…" as its line, the button's icon and busy label as above, and its 390 px form. Then this entry goes.

## 2026-12-04 · #472 · The hero clip shows the app's example run, loops softly and has a JPEG poster

**What changed.** The clip in the Landing's video frame (`public/hero/hero.mp4`, `hero.webm`, `hero-poster.jpg`, made by `pnpm clip`) differs from frame 19c's `videoSpec` in these places. It shows the app, not a stream: the Landing's example run played by hand, as four shots of about five seconds each: the Workspace card (a Challenge is started and its Counter ticks), the Shared View at its Share Link, the Overlay over the handoff's busy gameplay stand-in with a WON! stamp, and the Workspace card again as the last Challenges are Won and the Winnie is Complete. There is no real gameplay, and Winniebert reacts where he lives, in the Workspace card, never over the gameplay (#193). "Share" is the Shared View: the Share menu is the signed-in Workspace's and the Landing's example has none (#191). Between two shots the picture dips to the page's colour, and at the end it dips out and back in to its first frame, a soft loop where 19c asks for a seamless one. The two videos are together under 6 MB, where 19c allows 6 MB each. The poster is the clip's first frame as a JPEG only, with no AVIF beside it: a `<video>` takes one poster. The clip is drawn in the light theme and serves the dark Landing too. This is an asset and a script, not a token block.

**Why.** #193: the clip is about the app, nobody records gameplay, the stand-in is the only gameplay, Winniebert stays where he lives, and the loop closes by fading through the background. Spec #456: the clip is captured by a committed script from the built Landing, so it can be made again when the look changes, and its two files are together under 6 MB. The built Landing has no signed-in Workspace and no database, so the Share menu cannot be in a capture of it.

**What the handoff needs to take it in.** Frame 19c's `videoSpec` with the app's story in place of "real gameplay with Winniebert reacting", a soft loop, 6 MB for both files together and a single poster. Then this entry goes.

## 2026-12-04 · #489 · Play this myself!'s prompt names no Owner and lists only what a Copy carries

**What changed.** The prompt of frames 04b, 04f, 04g and 04h (`app/components/shared/play-myself-prompt.vue`) never names the source Owner: its subtitle reads "Copy “{Winnie name}”" and, once made, "Copied from “{Winnie name}”", where the prototype reads "… by kittyspeedruns" and "Copied from kittyspeedruns". "Comes with you" lists the Challenges, their order ("Exactly as they are here", for "Exactly as kittyspeedruns has it"), the Pins and the Counter Targets with the snapshot's real counts, leaves out a line whose count is 0, and words the Target's example with the first real Target ("Like 0 / {Target}"). "Starts fresh" lists every timer, the Counter counts and the Won states, without "Losses". The footnote is "The original never changes." alone, without "Notes come along too. Players and Discord stay with kittyspeedruns.". 04h has no Winniebert beside the name. The name's counter `n / 30` shows at any length, as the prototype draws it, where Create Winnie's shows only within 10 characters of the limit. The prompt is the kit's modal at 660px with a subtitle under the title (`UiModal`'s `wide` and `subtitle`). On a phone the header's button is the kit's small size without its icon, so it shares the header's second line with Copy link and the theme control; the subtitle wraps there instead of being cut. This is a component change, not a token block.

**Why.** Spec #486: the Owner's Discord name stays off public surfaces (#184); a Copy carries no Losses, Notes or Players because they do not exist yet (#479, #480, #481). Winniebert never appears on the Shared View (`GLOSSARY.md`). The phone's header has 326px for its second line, which the medium button with its icon does not leave.

**What the handoff needs to take it in.** Frames 04b to 04h without the Owner's name, the trimmed lists and footnote, no Winniebert in 04h, and a phone header with the small button. Then this entry goes.

## 2026-12-04 · #491 · Play this myself!'s 04i waits a relative time, has a Challenge Quota variant, and no Copy says why

**What changed.** Frame 04i (`app/components/shared/play-myself-prompt.vue`) reads the Winnie Quota's refusal as Create Winnie and Duplicate word it: the server's "You can create 10 Winnies per day." in bold, then the relative "Try again in 3 h 12 min.", where the prototype reads "You’ve made 10 Winnies today, and copies count too." and "Come back after midnight and this button will be waiting. Or delete a Winnie you made today to free up a spot.". Its title is "That’s {limit} for today". The Challenge Quota, which no frame draws, gets the same box under the title "Not enough Challenges left today", with "You can add 200 Challenges per day." and "It has {n} Challenges, and you have {left} of today’s 200 left.". Both have "Go to my Workspace" (the plain Workspace in a new tab) and "Keep watching", which takes the focus. The prompt never shows the prototype's "{left} of 10 Winnies left today" help line, in 04h or anywhere. A Winnie deleted or emptied of its Challenges while the prompt was open, and a failed request, which no frame draws either, show the kit's error box (Delete Winnie's): for a Gone or emptied Winnie in place of the form, with "Keep watching" alone; for a failed request under the form, whose name stays and whose action reads "Try again". Each outcome is said in a live region inside the prompt. This is a component change, not a token block.

**Why.** Spec #486: the Quota counts a rolling 24 hours, so there is no midnight to wait for (hand-off Q4, settled as relative); the Quota speaks only when it refuses, and no endpoint tells the prompt how many are left before (out of scope). A Copy can be refused by either Quota (story 34), and a Winnie can go or empty while the prompt is open (stories 38 and 39).

**What the handoff needs to take it in.** Frame 04i with the relative wait and without "midnight", its Challenge Quota variant, no "{left} of 10 Winnies left today" line, and frames for a Gone or emptied Winnie and for a failed request with Try again. Then this entry goes.

## 2026-12-04 · #492 · Back from sign-in is a chip in the prompt, with no avatar in the Shared View's header

**What changed.** Frame 04e draws the signed-in Viewer twice: an avatar disc with their initial at the end of the Shared View's header ("Signed in as beanbag"), and the chip "Signed in as {name}. Picking up where you left off." in the prompt. The app shows the chip alone (`app/components/shared/play-myself-prompt.vue`), with the Viewer's own display name and their initial on its Ready disc; the header stays as it is for everyone, signed in or not. The chip shows only on the arrival from the sign-in the prompt started, not when the button opens the prompt later, and it has no pop: `04-motion-and-sound.md` names no moment for it. A display name too long for one line wraps inside the chip, where the prototype's chip is one line of 40px. The steps of 04c stand one under the other on a phone, and its Sign in with Discord is the kit's medium button (50px) where the prototype's is 60px: the large one's "Redirecting to Discord…" is wider than the card at 390px. 04c and 04d have no Owner's name in the subtitle, like the other frames (#489). A sign-in the server refuses to start, which no frame draws, is said under the prompt's Sign in with Discord as the kit's field message, "Couldn’t sign you in with Discord.", and the button starts it again: the app's toast for it would lie under the open prompt, out of reach. This is a component change, not a token block.

**Why.** Spec #486: an avatar, a menu or sign-out on the Shared View's header are out of scope, and the Shared View is a view-only page that looks the same to every Viewer. The chip already says which account the Copy goes into.

**What the handoff needs to take it in.** Frame 04e without the header's avatar, a chip that wraps a long name, 04c at 390px, and a frame for a sign-in that could not start. Then this entry goes.

## 2026-12-04 · #490 · 04h's celebration follows the motion notes, not the prototype's confetti

**What changed.** When the prompt reaches 04h (`app/components/shared/play-myself-prompt.vue`, recipe `m.copyReady` in `app/utils/motion/engine.ts`), the card jellies at half amplitude and C01's fountain bursts from "Open my Winnie" at the surface's particle count (28 on the Shared View), with C01's cue `won.yay` at 18 % of the jelly. The prototype's `playConfetti` (`SharedViewP6.dc.html`) instead bursts 36 pieces with a wider spread (380), cone 3 and gravity 140 from 04h's icon disc, and cues `play.done` (C10). The card's .5 amplitude is the prototype's, since the motion notes name none. This is a recipe, not a token block.

**Why.** Spec #486 and the ticket ask for the row "Play this myself! copy ready" of `04-motion-and-sound.md`'s Planned features: "Prompt card jelly + C01 fountain from the button (Shared View 28 particles)", cue `won.yay`. The two parts of the handoff disagree, and the motion notes are where a recipe's name and timing come from (`CODING_STANDARDS.md`).

**What the handoff needs to take it in.** One version of 04h's celebration in both the motion notes and the prototype, with the card's amplitude and a moment ID. Then this entry goes.

## 2026-12-05 · #499 · No state pills and no "created" on the Workspace and the Shared View

**What changed.** The Workspace's and the Shared View's Challenge rows draw no Pinned, Running or Won pill beside the game (`app/components/challenge/challenge-row.vue`, `app/components/shared/shared-challenge-row.vue`), and the Shared View's row loses its state column: its grid is Face · game and Win Condition · Counter · Challenge Timer. The Winnie summary and the Shared View's summary draw no Winnie state pill and no "created dd.mm.yy" (`app/components/winnie/winnie-summary.vue`, `app/components/shared/shared-summary.vue`). Neither Complete area draws the "Complete" pill (`app/components/winnie/winnie-complete-area.vue`, `app/components/shared/shared-complete.vue`). No state is lost to a screen reader: the Challenge Timer's and the Total Timer's spoken state say running, paused, won and Complete, the toggles' names say them on the Workspace, the Complete areas are named "Winnie Complete" with their heading, and a Pinned row carries a visually hidden "Pinned" after its game. `UiStatePill` keeps only its `offline` variant, for the Overlay's offline chip; the other eight variants, the loading spinner and the slot are gone. The public Shared View payload still carries the creation date. This is a component change, not a token block.

**Why.** Spec #494 (1.1.1, the review of 1.1.0): every state was said twice, by the Face, the timer, the colours and the toggles, and then by a pill. "created" is no longer needed on either summary.

**What the handoff needs to take it in.** Frames 04, 05, 06a, 10, 17b and 17i, the `challenge-row` and `winnie-summary` components and the `state-pill` component without the pills, the Shared View's row without its state column, and both summaries without "created". Then this entry goes.

## 2026-12-05 · #497 · The nav without version badge and Report an issue, in one row; the footer's Report an issue

**What changed.** The Workspace's nav (`app/components/app-nav.vue`, `app-wordmark.vue`) has no version badge beside the wordmark and no Report an issue, in all three of its forms. It never wraps: its order is the wordmark, the picker, Create Winnie, Share, the theme control and the avatar (or Sign in with Discord). Under 640px (Tailwind's `sm`) the wordmark is drawn at 75 %, the gaps are 4px, the picker (`winnie-picker.vue`) shows only its caret, Create Winnie and Share are the kit's small (38px) icon buttons with their names as tooltips (Create Winnie in the Pinned colour), and Sign in with Discord reads "Sign in" (its name stays "Sign in with Discord"), as the Landing's nav does. The footer (`app-footer.vue`) reads Imprint, Privacy Policy, Changelog and Report an issue, a plain link to the new-issue page in a new tab without an icon, and the version at its right; it has no GitHub link. This is a component change, not a token block.

**Why.** Spec #494: the header holds only what an Owner acts on, and the footer's version is the one version marker. The 1.1.0 review found the nav wrapping into a second row on a phone; at 390px the six controls fit one row only in their small forms.

**What the handoff needs to take it in.** The nav's frames without the badge and Report an issue, a frame of the nav at 390px, and the footer with Report an issue in place of GitHub. Then this entry goes.

## 2026-12-05 · #502 · The Target field sits left of the Counter switch and hugs its digits

**What changed.** In the add row (`app/components/challenge/challenge-add-row.vue`) the Target field comes before the Counter switch, where frame 03 puts it after: its place is held, invisible and inert, while the Counter is off, so switching it on moves nothing. Its well is two digits wide, with one digit's room more for the caret, and grows with a longer number up to the four digits of the largest Target (`UiTextInput`'s `digits`), where the hand-off's is 180px, plus 8px of room a side, which is no padding, so the placeholder sits centred in the well. As it grows it takes the room from Game and Win Condition: it stays 12px from Win Condition and from the switch, and the switch does not move. Its placeholder reads "Target" in the body font at 11px, where the hand-off's reads "Target (optional)" in the well's display font, and is gone while the field has the focus. Its message may run past the narrow well, up to 16rem, under the switch and Add Challenge. The edit card's Target (`app/components/challenge/challenge-edit-card.vue`) is labelled "Target", without "(optional)", has no placeholder ("No counter" would not fit; the hint under it still says what an empty Target means), and its well is sized the same way inside its 190px column. The add row stands 12px further from the Winnie card, so the card's lip no longer lies over it. This is a component change, not a token block.

**Why.** Spec #494: the switch moved sideways when switched on, and a 180px field for a one or two digit number with a placeholder that did not fit read as rough in the review of 1.1.0.

**What the handoff needs to take it in.** Frame 03's add row with Target left of the switch, its narrow well and placeholder, the edit card's label "Target" without a placeholder, and the larger gap under the Winnie card. Then this entry goes.

## 2026-12-05 · #504 · The Overlay deals its pages evenly, and its card keeps one height

**What changed.** The Overlay's pages (`app/utils/overlay-paging.ts`) hold at most 5 Challenges, as before, but deal them evenly: the page count is the count divided by 5, rounded up, every page holds the count divided by the pages, rounded down, and the first pages take one more until none are left over. Frame 18c's eight Challenges page as 4 + 4, where the frame draws 5 + 3; seven page as 4 + 3 and eleven as 4 + 4 + 3. With more than one page the card (`app/components/overlay/overlay-card.vue`) is as tall as its fullest page on every page: the rows sit at the top, and a page with one row fewer keeps the free room below them, above the page dots. A card of one page hugs its rows as before. This is a component change, not a token block.

**Why.** Spec #494: a page of 5 followed by a page of 2 left the second page nearly empty, and the card changed its height on every flip, which moves a lot on stream.

**What the handoff needs to take it in.** Frame 18c and `01-screen-index.md` with eight Challenges as 4 per page, the even split in `03-components.md` `overlay-card`, and the card's one height across its pages. Then this entry goes.

## 2026-12-05 · #498 · The Shared View's header keeps one row on a phone

**What changed.** Below the `sm` breakpoint the Shared View's header (`app/components/shared/shared-header.vue`) stays one row, where frame 04a's phone width wraps it into a second line: the wordmark is drawn at three quarters of its size, as the nav's is; "View only" shows its eye alone, its words kept for a screen reader; and Play this myself! is the kit's small icon button in Pinned with `stadia_controller`, its name as accessible name and tooltip. That tooltip shows although the Broadcast Dialect has none (`UiTooltip`'s `inBroadcast`): a Viewer points at the Shared View, the Overlay is the one with no pointer. This is a component change, not a token block.

**Why.** Spec #494: the header grew a second line on a phone once Play this myself! was added, and every header now keeps one row at every width.

**What the handoff needs to take it in.** Frame 04a at 390px in one row, "View only" as its eye, and a tooltip on the Shared View in `03-components.md` `tooltip`. Then this entry goes.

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

**What changed.** The kit's button has a hold form, `app/components/ui/hold-button.vue` (`UiHoldButton`), which `UiModal` (`app/components/ui/modal.vue`) uses for its action when it is given `hold`. Delete Winnie's confirm and its Try again (`app/components/winnie/delete-winnie-modal.vue`) take it, and so do the Copy dialog's "Make my copy", "Duplicate" and Try again (`app/components/shared/play-myself-prompt.vue`, #509); Delete Challenge, Create Winnie and "Sign in with Discord" stay a single press. In the Copy dialog the name is checked as a hold would start, so a refused name shows the field's error and no fill (`UiHoldButton`'s `mayStart`), and Enter in the name field moves the focus to the confirm instead of submitting, where frame 04b's form submits on Enter. The button reports "confirmed" once it has been held for one second by a pointer or by Space or Enter (`app/utils/hold-to-confirm.ts`, `HOLD_MS`), and the action starts then, without waiting for the release. While held, a layer inside the button fills from left to right in `currentColor` at 22% over the variant's colour, under the icon and the words; letting go early, moving off, blur or closing the dialog empties it over `--dur-fast`. A press too short shows "Hold to confirm" for a moment in the handoff's tooltip bubble (`UiTooltip`, which now exposes `show` and `hide` for this; its own behaviour is unchanged). The accessible name adds ", hold to confirm". The fill is two engine recipes the handoff does not have, `m.holdFill` and `m.holdEmpty` (`app/utils/motion/engine.ts`); `m.holdFill` plays under reduced motion too (CODING_STANDARDS § Motion). This is a component and engine change, not a token block.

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

**What changed.** The footer's Imprint and Privacy Policy (`app/components/app-footer.vue`) lead to `/imprint` and `/privacy` in the same tab, where the handoff's footer (`03-components.md` `site-footer`, `07-accessibility.md`) gives no target and the app had opened the maintainer's site in a new tab. The pages (`app/components/legal/`) have no frame in the handoff. They are built from the Changelog's parts on the Showcase layout: its header, one card with a release card's raised surface and padding at most 880px wide, the notes' prose (`markdown-prose`) inside it, and the footer. The text is German content with its own h1, marked `lang="de"`; that h1 is a release card's heading size, 64px, not the prose h1's 92px, and on a phone the h1 is 40px and the h2s 28px, with hyphenation and long words allowed to break, so that German compounds such as "Datenschutzerklärung" never make the page scroll sideways. This is a component change, not a token block.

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

**What changed.** The Landing's Example run (`app/components/landing/landing-example-run.vue`, frame 19a's `#lp-demo` and the Shared View frame of `#lp-streamers`) no longer draws the Workspace card, the Overlay and the Shared View under each other. Under the Workspace card sit two toggle buttons, "Stream Overlay" (`videocam`) and "Shared View" (`view_carousel`), the kit's secondary `UiButton` at `md` as Replay demo, with `aria-pressed`. Nothing shows below them until one is pressed. A press opens its part in a box under the buttons, a press on the other swaps it, a press on the open one closes the box (`exampleDisclosureAfter` in `app/utils/example-run.ts`). A part is mounted when it opens and shows the run as it stands; a Won or a Complete from while it was closed is not replayed. The box opening plays `m.editIn`, the edit card's opening, on the box; a swap and a close change it in place, and under reduced motion nothing moves. With the Overlay comes one line in full text colour at weight 700: "Add it to OBS as a Browser Source at 1920 × 1080. The background is already transparent." The line beside the Autoplay switch is gone in both states of the switch, with its element; the #463 entry's sentences about it no longer apply. It amends the #462 entry, whose Shared View frame is always shown under the stage. This is a component change, not a token block.

**Why.** Spec #518: a review of 1.1.0 found the Landing too long, and the three parts under each other were most of the Example run's length. The handoff has no disclosure and no moment for a box that opens, so the nearest opening recipe stands in.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with the two toggle buttons and the box under the Workspace card, the OBS line with the Overlay, no line beside Autoplay, the copy in `06-copy.md`, and a moment for the box in `04-motion-and-sound.md`. Then this entry goes.

## 2026-12-05 · #531 · Screenshots of real games behind the Example run's Overlay

**What changed.** The Example run's Overlay part (`app/components/landing/landing-example-run.vue`, frame 19a's `data-ovworld`) is drawn over screenshots of real games, where the handoff has its busy CSS gameplay stand-in (`Gameplay.dc.html`). Seven pictures, given by the maintainer, sit in `app/assets/screenshots/` as WebP at the Overlay source's 1920 × 1080, with a note beside them that they belong to their publishers and are not under the repository's licence. A slideshow (`landing-example-screenshots.vue`) shows one at a time behind the card, for 10 seconds on the surface clock each, in a loop: Fall Guys, Counter-Strike 2, League of Legends, Fortnite, Elden Ring, a platform party game, World of Warcraft, in a random order that is shuffled once per page load (every picture once per round, the same round again and again). The next one fades in over the shown one (`m.screenshotFade`, an Ambient recipe of opacity 0 to 1 over `--dur-land` on the in-out ease, a moment `04-motion-and-sound.md` doesn't have); where the Ambient tier is off, under reduced motion or with the ambient motion paused, the first of the shuffled order stays (`exampleScreenshotsAt`, `exampleScreenshotOrder`), so it differs from visit to visit. Only the shown picture and the next one are in the page. Until one has loaded, the stage shows its plain backdrop, the sunken surface. There is no dark veil under the light card: the card is an opaque surface with its keyline, lip and drop shadow, and it reads clearly over both the brightest picture (Fall Guys) and the darkest (Elden Ring), so a veil would only darken the games. The Overlay's own stories keep the three CSS stand-ins (`app/utils/gameplay.ts`). This is a component change, not a token block.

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

**What changed.** The hero clip (`public/hero/`, made by `pnpm clip` with `scripts/hero-clip/capture.mjs`) is recorded from the reworked Example run. Its four shots are the #472 entry's, but the Overlay's shot shows the Overlay over the slideshow's screenshot of Fall Guys (#531) where that entry has the handoff's gameplay stand-in, and the Shared View's shot shows Winniebert in its summary (#537). The capture opens the Shared View in the Example run's disclosure (#530) before the first frame and swaps the Overlay in while the picture is dipped; it seeds the page's randomness before that, so the shuffled slideshow starts on Fall Guys in every capture. It amends the #472 entry: the clip has a still of a real game, though still no recorded gameplay. This is an asset and a script, not a token block.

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

**What changed.** The German of Create Winnie's lead is „Benenn sie nach der Challenge, die du angehst. Du kannst sie jederzeit umbenennen.“, where the hand-off has „Benenn ihn nach dem Run. …“ (`copy/strings-by-surface.md`): it follows the English as it stands after 1.1.4. Delete and complete reads „Löschen und abschließen“, the Delete Challenge variant's body „Das ist die letzte offene Challenge, also wird {name} komplett …“, and a Challenge's text past its limit „Maximal 80 Zeichen. Hier sind es {n}.“ (the hand-off's „Dieser hat“ stays for a Winnie's name). The reorder's announcements, the timer's spoken value, the hold-to-confirm hint („Zum Bestätigen halten“), the offline banner and the Complete area's toasts have no German in the hand-off and are the build's own. This is a copy change, not a token block.

**Why.** Spec #483 (story 29 and "Terms"): the German starts from the hand-off's table, corrected to the binding terms and to the copy as it stands after 1.1.4; what the hand-off has no German for is written by the build and read by the maintainer on staging.

**What the handoff needs to take it in.** `copy/strings-by-surface.md` and the German frames 6a 11 with these lines, and German for the reorder's announcements, the spoken timer, the hold hint, the offline banner and the Complete area's toasts. Then this entry goes.

## 2026-12-05 · #549 · German terms and lines that differ from the hand-off's German

**What changed.** The German follows the binding terms of spec #483 (story 29, `GLOSSARY.md` § German) and the English as it stands after 1.1.4, where the hand-off's German (`copy/strings-by-surface.md`, the German frames 6a 11) says otherwise:

- The wordmark's name is „winnies, zur Startseite“, where the hand-off has „winnies, zu deinem Workspace“: the wordmark leads to the Landing since #533, and the app calls the Workspace „Meine Winnies“. The name starts with the wordmark's visible "winnies", which axe's name check holds (the story run has it on, #549).
- The Winnie name's placeholder is „Benenn deine Winnie, z. B. Kitty vs. the world“, where the hand-off has „z. B. Kitty gegen den Rest der Welt“: the sample Winnie keeps its name in every language, as the Example run's does (spec #483, story 27). The How it works cards keep it too, and their games and Win Conditions: the Challenge card's is the Example run's Fortnite with „Ranked Duos“ (#576).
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

**What changed.** The Shared View's header (`app/components/shared/shared-header.vue`, `shared-copy-link.vue`) shows "View only" and Copy link as their icons alone, and Play this myself! as an icon button with its name as its tooltip, below `lg` (1024 px), where #498 did so below `sm` (640 px) only. Each control keeps its words for a screen reader, and the wordmark is smaller below `sm` as before.

The Workspace's nav (`app/components/app-nav.vue`, `winnie-picker.vue`) keeps #497's forms: Create Winnie and Share are icon buttons and the picker shows its caret alone below `sm` only. From `sm` up the nav is two groups, the wordmark with the picker and the controls, and where both do not fit on one row (about 640 to 860 px, longer in German) the controls drop to a second row at the right, with their words. The picker's name gives way first: it is cut with an ellipsis as far as the row needs, and its tooltip shows it whole, as it does for a name past 224 px. From about 860 px the nav is one row again, 76 px high. German's words are not shortened. This is a component change, not a token block.

**Why.** Spec #483 (story 32): German runs about 30 % longer, and at 640 to 1023 px the words did not fit on the one row. The Shared View's header was 757 px wide in English already and 807 px in German, and the Workspace's nav 996 px in English and 1024 px in German (with the longest name), so the pages scrolled sideways. The header has the compact forms the frames already draw for a phone, up to a laptop. The nav lets its controls wrap instead, as the spec asks ("fixes what breaks by letting text wrap or shortening the German, not by shrinking type"), so no control loses its words.

**What the handoff needs to take it in.** Frames 17b and 04 at a tablet's width with the header's compact forms, `03-components.md`'s `shared-header` with the `lg` breakpoint, and the Workspace frames' nav at 640 to 860 px with the controls on a second row. Then this entry goes.

## 2026-12-05 · #549 · The Shared View's progress line wraps on a phone

**What changed.** On a phone (below `sm`) the progress line in the Shared View's summary (`app/components/shared/shared-summary.vue`) may wrap onto a second line, balanced, where it stays on one line elsewhere. In German, „8 / 8 gewonnen · 100 %“ at 20 px is wider than the summary's column at 390 px. This is a component change, not a token block.

**Why.** Spec #483 ("Room for German"): a line that does not fit wraps; type is not shrunk.

**What the handoff needs to take it in.** Frame 17b at 390 px in German with the line wrapped. Then this entry goes.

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

**What changed.** The settings controller's cog (`app/components/settings-controller.vue`) is the kit's icon button in its default colour and size (52px, the clay lip, the lift on hover, the press and the focus ring), as the Winnie card's ⋯ menu is, where #540 drew it as the ghost icon button. It amends the #540 entry. The account control's avatar (`app/components/account-control.vue`) keeps its 48px disc, its picture or initial on Lilac and its Lilac lip of 5px, and takes the clay's lift on hover and press (R01, R02) through the icon button's `avatar` variant (`app/components/ui/button.vue`), where the handoff's avatar does not move. The theme switch's third choice (`app/components/ui/theme-switch.vue`, `app/utils/theme-switch.ts`) reads "System" in English, where `06-copy.md` A3 has "Match system", and shows Tabler's `device-desktop` where the handoff has the Material `contrast` (the yin-yang). German already read „System“ (#549). This is a component and copy change, not a token block.

**Why.** Spec #564 (1.2.1 – Polish): the flat cog and the still avatar looked unlike every other icon control in the app, and "Match system" with a yin-yang did not say "my computer decides". The three choices now read alike.

**What the handoff needs to take it in.** `03-components.md`'s `site-nav` and `avatar` with the clay cog and the avatar's lift, every frame's nav with them, and `06-copy.md` A3, `05-assets.md`, `03-components.md`'s `theme-switch` and `copy/strings-by-surface.md` with "System" and a monitor icon. Then this entry goes.

## 2026-12-06 · #574 · The sign-in buttons in their brands' colours, both providers live, and the Copy dialog's sign-in with both

**What changed.** The sign-in button (`app/components/sign-in-button.vue`, `03-components.md` `provider-button`, frames 15b and 15c) is the kit's primary clay button filled with its provider's brand colour, Discord's Blurple `#5865F2` or Twitch's purple `#9146FF`, the same in both themes, with the provider's official mark (`assets/brand/discord-official.svg`, `twitch-official.svg`) and the label in white (`--p-white`). The hand-off draws it on the accent, and 15c's second button on Lilac, each with the Cocoa mark and the on-accent ink. Its lip is the fill darkened, `color-mix(in oklab, <fill> 72%, black)`, where the accent has a token of its own; the two colours and their lips are the `discord` and `twitch` variants of `UiButton` (`app/components/ui/button.vue`), not tokens. White has 4.61:1 on Blurple and 4.64:1 on the purple, so the label's colour did not have to move off white; the on-accent Cocoa would have 2.68:1 and 2.66:1. Twitch is a working sign-in, not the planned one of `03-components.md` (`aria-disabled`, dashed outline, "Soon" chip). The pair (`app/components/sign-in-pair.vue`) is 15c's: side by side, Discord first, the other dimmed to 45% and disabled while one redirects; where the two don't fit on one line they wrap, one under the other, which no frame draws. The Landing's hero and final call show the pair where frame 19a has Sign in with Discord and the "Soon" button, and the hero's nudge (S05) wiggles the two buttons one after the other, Discord first and Twitch when Discord's wiggle has ended, each the same 900ms wiggle, on the same 8s beat and under the same rules (not while the pair is hovered, focused or busy, asked again at Twitch's turn); where the two stack on a phone the order holds. The final call's pair does not wiggle. In the Copy dialog's sign-in (frames 04c and 04d, `app/components/shared/play-myself-prompt.vue`) the pair stands where Sign in with Discord stood, and the first of the three steps reads "Sign in" where the frame reads "Sign in with Discord". A sign-in that fails names its provider, "Couldn’t sign you in with Twitch.", where `06-copy.md` has Discord's sentence alone. It amends the #458 and #461 entries (no Twitch button on the Landing) and the #492 entry (the Copy dialog's one sign-in). This is a component change, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch): most streamers live on Twitch, so it is a way in beside Discord wherever someone signs in, and each button wears its brand's colour and official mark so that people find theirs at a glance. The two purples are close because they are the brands' own; the mark and the word tell the buttons apart. A step that named one provider would be wrong for half of the Viewers.

**What the handoff needs to take it in.** `03-components.md`'s `provider-button` and frames 15b, 15c, 19a, 04c and 04d with the two brand-coloured buttons, their white marks and their lips as tokens, Twitch as a working provider, the pair's stacked form on a phone, the step "Sign in", and `06-copy.md` with "Sign in with Twitch", "Redirecting to Twitch…" and "Couldn’t sign you in with Twitch." in both languages. Then this entry goes.

## 2026-12-06 · #576 · The sample Winnie holds Challenges from real runs

**What changed.** The Landing's Example run (`app/utils/example-run.ts`) and both pictures of How it works (`app/components/landing/landing-how-it-works.vue`) show a sample of their own where `LandingPage.dc.html`'s `DATA` has Elden Ring, Super Mario 64, Cuphead, Celeste, Dark Souls III, Hollow Knight, Hades and Tetris Effect. The Winnie is still "Kitty vs. the world", created 03.10.26, with the made-up Share Link, and holds, in this order: Overwatch ("Quick Play Role Queue, two wins back to back"), Pinned and running; Fortnite ("Ranked Duos"), Counter 1 / 2; Trackmania Nations Forever ("Beat 5 Fullspeed maps"), Counter 2 / 5; Dead by Daylight ("Escape with 3+ survivors"), Open with time on it; Pratfall ("Beat Level 1 and 2"), never started; Counter-Strike 2 ("Win a Competitive match"), Brotato ("Win a run on Danger Nightmare (co-op mod)") and Teamfight Tactics ("Top 4 three times, then win a Normal game"), Won. The Total Timer stands at 20:49:40, not 14:32:07. The script tells the handoff's story with its step timing: Overwatch is Won 3 s in; Pratfall starts and is Won 4 s later; Fortnite starts and its Counter reaches 2 / 2, which wins it; Trackmania Nations Forever starts and counts 3, 4, 5, which wins it; Dead by Daylight starts and is Won, which makes the Winnie Complete, 8 / 8, 43 s in; the Complete entrance plays for 9 s and the sample starts again. Between a Won and the next start nothing runs, so the Total Timer pauses there, as the handoff's does. How it works' Winnie picture shows Overwatch Running, Pratfall Ready and Counter-Strike 2 Won, where it shows Elden Ring, Cuphead and Hades. How it works' Challenge picture shows Fortnite with "Ranked Duos", its Counter at 1 / 2 and its Challenge Timer at the sample's 2:13:44, where it shows Super Mario 64, "All stars", 87 / 120 and 4:01:10, so one press of + wins it; its Win Condition is the same in every language, and the card's line names "a Counter like 1 / 2 wins". The sample is the same in every language. This is a component change, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch, stories 21 to 31): the handoff's sample read like a wish list of famous hard games, not like the challenges people run together.

**What the handoff needs to take it in.** `LandingPage.dc.html`'s `DATA`, `demo0` and `SCRIPT` with the new sample and script, and frame 19a's How it works and Example run drawn with them. Then this entry goes.

## 2026-12-06 · #575 · Every nav's sign-in is one Sign in with a menu of both providers

**What changed.** Every nav that offers a sign-in shows one "Sign in" button that opens the app's menu (`UiMenu`, 03-components.md `menu`) with Sign in with Discord and Sign in with Twitch, Discord first (`app/components/sign-in-menu.vue`): the Landing's nav (`landing/landing-nav.vue`), the Changelog's nav that the legal pages share (`changelog/changelog-nav.vue`) and the app nav's account control for a visitor on the signed-out Workspace and the error page (`account-control.vue`). Frame 19a's nav has Sign in with Discord, `03-components.md`'s `site-nav` "Sign in", and no frame draws a sign-in menu. The button is the kit's primary `UiButton` on the accent with a caret, as Share is, not a provider's brand colour. The menu's items are not the menu's text rows: each is the provider's sign-in button of the Landing's hero (`sign-in-button.vue`, the #574 entry), in its brand fill with its white mark and white label and the clay's lip, lift and press, at the nav's size (50 px), full width and one under the other in the menu's wide panel (340 px), where `03-components.md`'s `menu` has 44 px rows with a Material icon. They keep the menu's roles, names and keys. Choosing one starts its sign-in; while any sign-in of the page is on its way, from the menu or from a pair in the page, the button is busy with the spinner and "Redirecting to Discord…" or "Redirecting to Twitch…" and opens nothing. On a phone the busy button shows the spinner and "Sign in", the whole sentence staying its name, so the nav keeps one row. The phone form that read "Sign in" with "Sign in with Discord" as its name (`compact`) is gone: the button reads "Sign in" at every width. It amends the #458 entry (the nav's "Sign in with Discord"), the #464 entry (`compact` on `SignInButton`), the #465 entry (the Changelog's Sign in with Discord) and the #497 entry (the Workspace's signed-out nav). This is a component change, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch, stories 3 and 20): Twitch goes wherever someone can sign in, and two brand-coloured buttons would not fit a nav's one row on a phone. One Sign in with a menu keeps every nav one row at every width and no nav with a Discord-only button.

**What the handoff needs to take it in.** `03-components.md`'s `site-nav` with Sign in as a menu trigger and its menu of the two providers' brand-coloured buttons, frames 19a, CL-a and the Workspace's signed-out nav with it, its busy state, and `06-copy.md` with "Sign in" as the nav's word in both languages. Then this entry goes.

## 2026-12-07 · #577 · Real game footage behind the Example run's Overlay

**What changed.** The Example run's Overlay part (`app/components/landing/landing-example-run.vue`, frame 19a's `data-ovworld`) plays seven short clips of real games behind the card, where the handoff has its busy CSS gameplay stand-in (`Gameplay.dc.html`) and the #531 entry has screenshots, which are gone. The clips are the maintainer's: League of Legends, Elden Ring, Fortnite, World of Warcraft, Counter-Strike 2, Falling Platforms and Fall Guys, 5 to 8 s each, made by `pnpm footage` (`scripts/footage/`) into `app/assets/footage/` as 1280 × 720, 30 fps H.264 MP4 without an audio track, about 1 MB each, each with a WebP still of its first frame and a record of their sizes, hashes and lengths (`footage.json`), and a note beside them that they belong to their publishers and are not under the repository's licence. The player (`landing-example-footage.vue`) is muted, inline, without controls and hidden from assistive technology. Each clip plays once through for its recorded length on the surface clock, and then the next fades in over it (`m.footageFade`, the #531 entry's `m.screenshotFade` renamed: opacity 0 to 1 over `--dur-land` on the in-out ease), in a loop, in an order shuffled once per page load (`exampleFootageAt`, `exampleFootageOrder`). Only the playing clip and the next are in the page. Where the Ambient tier is off, under reduced motion, with the ambient motion paused, or once a clip could not play, the still of the first clip of the shuffled order stays, and no clip is loaded. The Overlay's own stories keep the three CSS stand-ins (`app/utils/gameplay.ts`). It replaces the #531 entry's screenshots and slideshow; the rest of that entry (no veil under the card, the sunken backdrop until a picture has loaded) stands. This is a component change and assets, not a token block.

**Why.** Spec #565 (1.3.0 – Hello, Twitch, stories 38 to 46): over a still picture a visitor can't judge how the Overlay sits on a live stream (#516). The maintainer and the players visible in the footage have agreed to its publication.

**What the handoff needs to take it in.** Frame 19a and `LandingPage.dc.html` with a slot for game footage behind the Overlay in place of the stand-in, and a moment for the clips' cross-fade in `04-motion-and-sound.md`. Then this entry and the #531 entry go.
