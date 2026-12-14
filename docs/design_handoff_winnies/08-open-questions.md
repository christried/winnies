# 08 · Open questions and assumptions

Decisions the design made that the functionality brief didn’t settle. **A** = assumption built into the prototypes (implement as described unless product says otherwise). **Q** = needs a product decision before or during build.

## Timers and states (as built in the prototypes)
- **A1 · Several Challenges can run at once.** Each has its own Challenge Timer. The Total Timer is a single wall-clock stopwatch that runs while at least one Challenge runs and the Winnie isn’t paused (it is **not** the sum of the Challenge Timers).
- **A2 · Pause Winnie keeps each Challenge’s running flag.** Pausing freezes everything; Start Winnie resumes exactly the Challenges that were running. If none were running, Start Winnie starts the first open Challenge in sort order. Start Winnie is disabled with 0 Challenges.
- **A3 · Starting a Challenge while the Winnie is paused un-pauses the Winnie** (brief: “starting any Challenge starts it”).
- **A4 · Marking a Challenge Won stops its timer.** Un-winning keeps its time and leaves it paused; it travels back to its group (R18) without celebration.
- **A5 · Sort rank:** Pinned (0) → open (1) → Won (2); a Pinned Challenge that is Won sinks to the Won group but keeps its pin glyph. Manual order applies inside each group. Dragging across groups reverts with a message.
- **A6 · Counter range:** count is clamped to 0…Target in Core (the button shakes at the bounds); Target is a whole number 1–9999. 6a “Counter overshoot” lifts the upper clamp.
- **A7 · Complete fires once per Winnie.** The flag is stored with the Winnie (server), so it never replays on reload, on another device, or on the Shared View/Overlay reload. If a Challenge is un-won after Complete, the Winnie leaves Complete; completing it again does **not** fire the big celebration again (only the normal C01 Won). → **Q:** confirm, or allow a second celebration.
- **A8 · Timer formats:** Total `MM:SS` under an hour, `H:MM:SS` from an hour. Challenge Timers `00:00` until first started, then always `H:MM:SS`. Fixed-width digit slots everywhere.
- **A9 · Fatigue thresholds** (faces and Winniebert): 20 min, 1 h, 2 h, 3 h, 4 h of the *longest currently running* Challenge. Won faces by duration: < 1 h, 1–3 h, ≥ 3 h. Thresholds are tokens.

## Product questions
- **Q1 · “N running” vs state pill.** The brief puts “N running” in the summary; the design replaced it with a Running / Paused / Complete pill because each running row already shows a pink ring + word. If the count matters (several running at once), use “Running · 2”. Decide.
- **Q2 · A third modal.** The brief lists two modals (Create, Delete Winnie). The prototypes confirm **Delete Challenge** with the same modal (“Delete {game}? Its timer and counter go with it.”). Alternative: delete immediately with an Undo toast (no modal). Decide.
- **Q3 · Features added by design, not in the brief:** Winnie overflow gained **Duplicate Winnie** and **Reset all timers**; the Complete area has **Share the win** and **Run it again**; the nav has **Report an issue** (opens GitHub Issues) and a version chip; an **offline banner** with “Last saved”; account menu shows **Settings** and **Language** (6a). Keep, cut or defer each.
- **Q4 · Daily quota wording.** Brief: “max 10 per 24h”. Copy says “The count resets at midnight.” Rolling 24 h needs different copy (“Try again in 3 h 12 min”); midnight needs a timezone (the Owner’s). Decide which.
- **Q5 · Theme on the Shared View and Overlay.** Assumed: Shared View has its own Light / Dark / Match system control, stored per Viewer in localStorage (default system). Overlay card: light by default, dark as an Owner setting (OBS has no colour scheme). The Overlay theme isn’t yet in the 6a Overlay settings frame — add it there.
- **Q6 · Sign-in card (15a–c) vs Landing (19a).** Assumed: `/` signed out = Landing; the sign-in card appears when a signed-in-only route is opened while signed out, and as the sign-in step of “Play this myself!”. Confirm routing.
- **Q7 · Dark Overlay card on very dark footage.** The card edge is 1.42:1 against black (content is fine). Proposed: in dark, an outer 2px ring in `--color-control-lip` (5.58:1). Not in the prototypes; needs a quick visual check.
- **Q8 · Shared View freshness thresholds.** Assumed: push updates (or poll ≤ 5 s); “Updated {n}s ago” after 10 s; stale (Butter) after 30 s; Reconnecting… after 2 s of lost connection; timers keep counting locally from the last snapshot.
- **Q9 · Overlay paging.** 5 Challenges per page (6a makes it 3–5), every 10 s, same sort as the Workspace (running/Pinned on page 1). Rotation pauses while a WON! stamp shows; if the Won row is on another page, flip to it first. On Complete, pages rotate through the Won list.
- **Q10 · Favicon “won”.** The brief says the favicon reflects idle / running / won; interpreted as idle / running / paused / **Complete** (a crown). A per-Challenge Won flash in the favicon was not designed.
- **Q11 · Field lengths.** Designed for ~80 characters in Game and Win Condition (wrap/ellipsis rules in 01 · 12 and 18i). Current limits 30 / 40; Winnie name 30. Notes (6a) 200.
- **Q12 · Sound.** Planned, muted by default: Off / Subtle / Full in settings, separate Overlay switch. Cue list in 04. No audio files exist; the moods are briefs for a sound designer.
- **Q14 · Placeholder facts.** `winnies.app` URLs, GitHub repo `winnies-app/winnies`, issue numbers, version numbers (v0.9.2 · beta), release dates and the changelog content are invented.

## Implementation assumptions
- **I1 · Tailwind v4 mapping** uses `@theme inline` registrations that point at same-named runtime variables, with the token file imported unlayered (see 02). Verify against your exact Tailwind version; fallback described there.
- **I2 · Fonts** are self-hosted Latin/Latin-Ext subsets; no Japanese.
- **I3 · Wordmark SVG** is outlined from Mochiy Pop One glyphs without kerning (the live-text version is also unkerned because each letter is its own span). Identical shapes.
- **I4 · Winniebert SVGs** are static references; the animated mascot should be built from layers (see 05).
- **I6 · Reduced motion** also stops the favicon’s ticking arc (static dot) but not the tab title, which is content.
- **I7 · Tab title** updates once per second (“▶ 1:02:03 · Kitty vs. the world”), including in background tabs where the browser allows.
- **I8 · Contrast** was computed from the token hex values; the visual material effects (inner highlights, grain at 5 % alpha) don’t sit under text in a way that lowers these ratios.


## December 2026 additions
- **Profile sort and filter, remembered?** Whether the chosen states and the order are kept between visits (per browser, like the theme) is not decided. The frames (21d, 21d-phone) work either way.
- **Players group in Winnie settings.** Designed in 30f (Players, #481).
- **Discord post for giving up.** The setting is designed (20a); the message it posts is not written yet.
- **Given up and the daily quota.** Assumed: a Given up Winnie still counts as one of the Owner's Winnies and can be duplicated, renamed and deleted like any other.

## Players (30a–30g, #481)
What the frames assume where the spec and tickets leave it open:

- **The palette changes.** The twelve colours replace v1.2's eight (`--player-1` … `--player-8` change value) and the per-colour ink tokens become one `--player-ink` (white). Nothing in the app uses them yet.
- **The Bench's count** “{n} / 12 Players” counts the whole team, not the seats, so the limit is visible before + Player goes. Not in the spec.
- **“Everyone is on a Challenge.”** on a Bench whose Players all stand on Challenges (All still shown). Not in the spec.
- **Desktop rows overlap chips from the sixth** (step 16 px) instead of a “+n” chip, so no name is ever hidden behind a count; a phone row wraps. Twelve chips take 206 px on a desktop row.
- **Where the chips sit:** desktop before Losses / the Counter; phone a line of their own between game and timer; Shared View desktop before the status pill, phone under the game.
- **Put on… marks:** radios under the one-Challenge rule, check boxes with “several at once”; with several, Bench means “off every Challenge” and unticks all. The spec says Put on… adds with several; unticking a Challenge to take a Player off it is the design's addition.
- **A tap on a phone chip opens its menu; a move of 6 px drags it.** Because chips take `touch-action: none`, a swipe that starts on a chip drags instead of scrolling the page. The Bench and the chip line are short, so the page still scrolls from anywhere else; if that proves awkward, a long-press to pick up is the fallback.
- **The rename field on a phone** sits on its own line at the top of the Bench rather than in the seat (a 56 px seat is too narrow to type in).
- **+ Player** opens the same field, empty, with the next free colour on its chip; the frames assume Enter adds the Player and closes the field (it does not stay open for the next name).
- **The legend** lists the whole team in the order added, also Players on no Challenge, and never All.
- **All's menu** holds Put on… only; taking All off a row is Put on… → Bench, or dragging it off the list.


## Overlay settings (29a–29e, #477)
What the frames assume where the spec and tickets leave it open (the spec wins; Chris decides):

- **Defaults vs today's look.** The spec says every part is on by default *and* the default looks exactly like today. Today's Overlay shows no Win Condition and no Pinned marker (overlay-row.vue). The frames draw both on by default as the spec lists them; if the default must equal today, Win Conditions and Pinned marker should default to off. Recommended: off.
- **Rows per page vs screen height.** At L and XL (and with Win Conditions on), 8 rows a page do not fit in 1080 px. Assumed: a page holds the chosen count or as many as fit, whichever is less (XL with Win Conditions: 4; M: 7). The page doesn't warn about it.
- **Sidebar rows take two lines** (game, then pills and timer), at every sidebar width; corners keep one line.
- **Opacity is the plate's only.** Rows, wells and pills stay solid, so 7:1 holds over any footage; the name gets a halo below 100 %. Transparent has no opacity.
- **Transparent's text** is white with a dark outline, for every palette; the palette then colours only the ring, the progress and the running row's glow.
- **Own accent safety.** The ring takes the colour as picked; the progress pill's fill is deepened automatically for 7:1 and the Owner sees the deepened pill in the preview (no warning text).
- **Players' chips on the Overlay** are deepened copies of 30a's colours (7:1 for initials, 02-tokens). Overlap from the sixth chip and no chips on Won rows follow #743 (30c); if #743 changes, the Overlay follows.
- **Fonts change the display face only.** Win Conditions, the Losses word for screen readers and other small text stay in M PLUS Rounded 1c.
- **Winniebert's Ready** drawing: the artifact has no Ready Winniebert, the frames show run-0 as a stand-in; the build uses the Workspace's Ready.
- **Preview's Winnie** is a device-local choice (the Workspace's last open Winnie), not saved with the settings.
- **The “Live in OBS” chip** is static: it says the settings are live, not that an OBS source is connected (the app can't know).

## The Gauntlet (25a–25j, #698)
What the frames assume where the spec and tickets leave it open (the spec wins; Chris decides):

- **Hold to confirm the Reset.** The frames make the last-Life confirm a Cocoa button held for a second, as Give up's (23b), to be “weightier than a Loss”. If a plain press is wanted, drop the hold; the Cocoa button stays.
- **The Gauntlet chip's colour** is the planned `--mode-gauntlet-*` pair (cherry-100 / cherry-700), close to the Losses chip. It sits only on the card, the Shared View and the Overlay, never on a row, so the frames keep it; a calmer pair is a token change.
- **Icons:** Gauntlet `local_fire_department` (crossed `swords` read as an X at 17 px), Lives as drawn shields (hearts are Losses), the Reset `restart_alt`, Runs `history`.
- **This Run's time on the Shared View and the Overlay.** The spec names it for the card; the Shared View shows it too (same card), the Overlay does not (rows show this Run's time; totals stay off the Overlay).
- **The Loss toast's text** names the Lives left (“Loss on Elden Ring. 2 of 5 Lives left.”); today's wording otherwise.
- **The note after a Reset** stays until dismissed or until the new Run is played; the spec only asks for “a clear moment”.
- **The Shared View's line** after the banner stays until the next Run's first Loss or Won.
- **Run chip and Runs:** Runs opens from the Run chip on the card and from the Winnie menu (…); the menu item is not drawn.
- **Per Challenge on the card** shows no pool (“3 Lives · Per Challenge”); the danger ring marks only the rows on their last Life.
- **Runs' dates** are short (“Dec 10, 21:14”); “how far it got” is shown as “2 / 4 won”, read from the outcomes.
- **Discord Reset post:** title “Run 4 is over!”, fields Run length, Won in the Run, Total Timer; cherry bar. The Celebration's line for a Gauntlet reads “Once per Run, when every Challenge is Won within it.”
- **In order's “Up now” sticker** takes the Pinned tape's place (nothing is Pinned in order). Locked rows keep More (edit, Notes, delete).
- **Kit in `next` vs the artifact.** `next`'s kit lacks the 27/28 blocks (#745, #746 into staging); the Gauntlet block is appended at the end of both, so the files differ only by those blocks.

## Surprise me (27a–27g, #710)
- **Heading in lower case.** The prompt's “for about 10 h” is drawn as the list's heading as written. If it reads too bare, “Your Surprise, for about 10 h” is the alternative.
- **Quick picks show their hours** (“A day · 10 h”). They are the Owner's own hours, not a Challenge's time, so the frames assume the “no time anywhere” rule doesn't cover them.
- **Hours start at 3** (An evening) when the Surprise opens. The spec gives no default.
- **Changing hours or Genres keeps the drawn list** until Surprise me is pressed again; the heading keeps the hours it was drawn for. The spec says pressing again draws anew, not whether a change clears the list.
- **Placeholder shows the default name.** Once a list is drawn the name field's placeholder reads “Surprise · 10 h”, so the default isn't a surprise. The spec only says what an empty name becomes.
- **Phone footer pins** as one row (Cancel, Create Winnie) once the Surprise is open, where 13a-phone stacks the two buttons at the end of the content. Needed so Create Winnie is always reachable with 50 rows.
- **The list header sticks** while the rows scroll, so Reroll all stays in reach. Not in the spec.
- **While a row rerolls** its remove is off too, and Surprise me, Reroll all, the quick picks and the Genres are off while a whole draw is on its way. The spec doesn't say.
- **Nothing to swap on a reroll** gets no visible notice, only an announcement; the row stays. The spec says “nothing to swap, said so”; a toast or inline line under the row are the alternatives.
- **Nothing found's hint** says “Try more hours or other Genres.” for every case; with no Genres picked “other Genres” is moot. A second line without Genres is possible.
- **German Genre names** (Abenteuer, Jump ’n’ Run, Kampfspiel, Rennspiel, Sport, Strategie, Rollenspiel, Rhythmus; the rest unchanged) are proposals; #711 confirms the list.
- **“Katalog”** is used for the Catalog in German; the glossary has no German entry for it yet.
- **Icons:** `auto_awesome` for the disclosure, `casino` for Surprise me, Reroll all and a row's reroll, `close` for remove.

## Focus ring (28a–28c, #696)
- **Which candidate.** Chris picks one on the PR. The frames assume the same ring on every control and surface; the build makes only that one.
- **Focus by mouse.** The frames show keyboard focus only (`:focus-visible`); a click shows no ring, as today.
- **D Lift and the press.** A focused button that is pressed sinks from its lifted height; the frames don't show it. Also: Lift moves on hover and on focus the same way, so a hovered button and a focused one look alike apart from the ring.
- **Broadcast and Showcase.** The Shared View has no hover and the Overlay no focus; the Landing and Changelog have deeper lips (12/16 px). The ring follows the lip there too; not drawn.
- **Other rings that use `--color-focus`** (the drop slot, the Bench while dropping, the Players rename field, `.field--focus`) stay violet unless Chris wants them to follow.
- **No new UI strings.**


## The Briefing (31a–31f, #765)
- **The pencil on the Workspace panel** is an addition: the spec puts Add and Edit only in the Winnie menu. It is a shortcut to the same dialog; drop it if the menu should be the only way.
- **Past 1000 characters.** The frames let the text run past the limit with the count in danger and refuse Save with “Briefing is too long.”, like the Note's soft limit, but show the count from the first character. A hard `maxlength` would make the error unreachable from the UI.
- **The folded line shows no preview** of the text, as the spec says (“Briefing” and the toggle). A first-line preview would tell a Viewer whether it is worth opening; not drawn.
- **The panel on the Workspace sits inside the summary.** On a phone an open Briefing pushes the Challenges down while the Winnie is Not started; assumed fine, since nothing runs yet.
- **A Briefing on the Profile's Winnie cards and the Winnie picker:** not shown anywhere but the Workspace and the Shared View.

## The give-up moment and Glum (32a–32d, #767)
- **The name Glum** is a proposal for the glossary (English). Others weighed: Sniffle (close to Snooze at a glance), Bummed (slang), Teary (too much crying for a state that stays). German, if the glossary wants a row: „Geknickt“.
- **Won and never-started Faces turn Glum too**, because the Mood module makes every Face of a Given up Winnie Snooze today and the spec swaps Snooze for Glum. 23c drew Won and Ready Faces unchanged; if a Won Challenge should keep its Won Face in a Given up Winnie, that is one condition in `faceMood`.
- **Proposed tokens** `--color-glum` (Mist 300) and `--color-glum-lip` (Mist 600) are not in the token file; the build adds them, and `02-tokens.md` lists them.
- **The tear at rest** wells slowly (`well` loop). If a lasting tear on a Winnie that stays Given up for weeks feels too heavy, drop the loop and keep the tear still, or drop the tear from the rest face and keep it in the moment only.
- **The Celebratory switch** covers the moment, as it covers Complete; it is not a celebration, but it is the same kind of one-off moment. A separate switch was not drawn.
- **A give up from another device** plays after the Workspace's own change highlight (04c), 300 ms in. The spec says it plays “as the Complete celebration does”; Complete does not wait for the highlight, so the build may start both at 0 if that is simpler.
- **Several Shared View tabs, or a Viewer who joins mid-moment:** a page that loads while the moment plays elsewhere shows Glum at rest; nothing is replayed.
- **No new UI strings.** The chip “Given up” and the pill are 23d's.

## The Minimal Look (26a–26j, #716)
- **Q · The Overlay's default font under Minimal.** The 26 frames set the Overlay to Lexend to show it at home in Minimal; the Overlay's default font stays Mochiy (29d) unless the Streamer picks another. Should the default follow the Overlay's Look (Minimal → Lexend) while the Streamer hasn't picked a font?
- **A · The Overlay has its own Look.** It follows the Overlay settings, not the Streamer's Look in the app, as its theme does today; Reset to default makes it Kawaii.
- **A · The Shared View's header** shows the settings (cog, now with the Look) where Kawaii frames showed the theme button. If the Shared View keeps a lone theme button, the Look goes into the same menu as on the Workspace.
- **A · Won row timer** is green (`--color-won-text`, 7.79 / 9.69 on the Won surface) in Minimal, where Kawaii keeps the ink colour; it carries the state with the `smark` and the pill.
- **A · Won and Complete moments** in Minimal: no stamp, banner, confetti or Face; the Complete card (`done`) fades in, the Overlay's Won row gets a 2.2 s green ring. Celebratory and Calm switches still apply on top.
- **A · Calm's note** on Overlay settings says “no floating, no flips, no confetti”; under Minimal there is nothing to float or flip, so the note stays as it is. A Minimal-only wording was not drawn.
- **A · Snooze** takes Complete's Butter in Minimal (no separate yellow), and Glum (#767) its own grey; neither shows as a Face in Minimal, only in Kawaii.
- **A · Admin pages** follow the Look through tokens only; no frames.
- **A · Landing, Changelog, legal pages** stay Kawaii whatever the Look; only the cog's note on the Landing says so.

## The compact Gauntlet card (33a–33c, #791 story 43, #801)
- **The Total Timer becomes the small one** on a Gauntlet's card only. The Shared View's summary (25h) and the Overlay keep 25c's arrangement, as they are out of scope; if they should follow, that is a new request.
- **Not started reads 00:00 / “Total 00:00”**, the Standard card's format; a running Run reads h:mm:ss as the rows do. After a Reset the big clock shows 0:00 running (spec story 42).
- **The phone card is one line taller than a Standard card** (the Lives' own line) and about 60 px shorter than 25c-phone. Putting the Lives beside Winniebert too did not fit at 390 with 5 shields and the number.
- **A two-line name on a phone** pushes the chips down beside Winniebert; nothing wraps under him. A long name in a narrow desktop card wraps as on a Standard card.
- **The Minimal phone well** stays content-wide as 26b-phone draws it; Kawaii's is full width as 04-phone's.
- **No new UI strings and no new tokens.** “Total {time}” is the rows' `workspace.row.timeTotal` (“Gesamt {time}”).
