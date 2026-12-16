# 03 · Component inventory

Every component is custom (no component library). Names are kebab-case and map 1:1 to Vue SFCs (`<WButton>` → `w-button.vue`, or your own prefix). The plain-CSS reference for the core set is `reference/components/winnies-components.css` (`.w-*` classes, every state forceable with `.is-hover / .is-active / .is-focus`). Where the reference CSS and the screen prototypes differ, **the screen prototypes win** (they are later): e.g. the row grid is `22px 50px minmax(0,1fr) auto 112px 50px 50px 42px` in `WinniesWorkspace.dc.html`.

Conventions for every component:
- **Focus:** `outline: var(--focus-width) solid var(--color-focus); outline-offset: var(--focus-offset)` on `:focus-visible`. Never animated, never removed.
- **Hover:** lift (`translateY(var(--hover-lift) / 2)` for buttons, full `--hover-lift` + `rotate(--tilt-hover)` for rows). No opacity hovers except ghost buttons. Broadcast has no hover lift.
- **Press:** move down by the lip height, lip collapses (`--ease-spring`), release jelly (motion R02).
- **Disabled:** opacity .45, `cursor: not-allowed`, no lift, lip 2px. Locked controls that need explaining use `aria-disabled="true"` + visible reason instead of `disabled`.
- **Busy:** `aria-busy="true"`, icon swaps to `progress_activity` spinning (R35), label changes to the “…ing” word.
- **State = colour + shape/icon + word**, always all three.

Legend for tokens: only the main ones are listed; all values come from `app/assets/css/winnies-tokens.css`.

---

## 1. Foundations and brand

### `app-backdrop`
Page background. **Variants:** workspace (polka dots + grain), broadcast (dots, no grain; Overlay: none, transparent), showcase (dots + clay-swirl blobs). **Props:** dialect. **States:** static / drifting (A01). **Tokens:** `--backdrop-dots`, `--color-page`, `--color-page-pattern`, `--grain`, `--dur-drift`.

### `wordmark`
Lowercase “winnies”, each letter its own fill, lip and tilt (`--p-wm-*`, tilts −5, +3, −2, +5, −3, +2, −4°). 3-step lip (5/10/15 % of size) + one soft shadow. **Variants:** nav 40px, footer 32px, hero 136px (Landing), Showcase ≥ 100px. **Props:** size, waving (bool), as-link (href + label “winnies, go to your Workspace”). **States:** resting / waving (A08) / hero drop (S03). **Rules:** only on Milk or Night, never on an accent fill or over gameplay; min 24px; clear space = height of the “n”. Render as live text (Mochiy) with `aria-label="winnies"`, or use `assets/wordmark/winnies-wordmark.svg`. **Tokens:** `--p-wm-*`, `--wordmark-size`, `--hop-wordmark`, `--stagger-wordmark`.

### `winniebert` (mascot)
White mochi whose face shows the Winnie’s state. **Variants:** workspace 180px (Winnie header), showcase ≤ 320px (Landing 320, Changelog 230). Min 96px. One per screen. Never in the Overlay, nav, rows or menus. **Props:** mood (`snooze | run-0…run-5 | cheer | party`), size, interactive (Landing/Changelog: `<button aria-label="Boop Winniebert">`). **Mood logic:** paused → snooze; running → fatigue stage of the longest-running Challenge (thresholds `--fatigue-threshold-1…5` = 20 min, 1 h, 2 h, 3 h, 4 h); any Won → cheer for `--dur-cheer`; all Won → party (crown). Accessories: Bubblegum headband while running (slips at run-3), Butter crown on Complete. Stays white in dark mode. **States:** breathe (A03) / snooze breathe / beat per tick (T07) / stage change (T08) / cheer hop / Complete double jump. **Assets:** `assets/mascot/winniebert-*.svg` (static compositions); face layers `assets/faces/*.svg`. **Tokens:** `--p-winniebert-*`, `--radius-mochi`, `--winniebert-workspace`, `--winniebert-min`.

### `face-disc`
Small face on a coloured clay disc, one per Challenge row. **Variants:** row 54px (`--face-row`; 50 in the final grid), overlay 44px (`--face-overlay`). **Props:** mood: `ready` (untouched, Sky) · `snooze` (idle with time, Butter) · `run-0…5` (fatigue ramp `--fatigue-0…5`) · `won` / `won-too-easy` (< 1 h) / `won-finally` (≥ 3 h) (Matcha) · `party` (Butter). **States:** static / beat / stage change / won pop. Decorative (`aria-hidden`); the row status word carries meaning. **Tokens:** `--fatigue-*`, `--color-ready`, `--color-snooze`, `--color-won`, `--face-lip`.

### `icon`
Material Symbols Rounded. **Props:** name, size (18 / 22 / 28 / 30), fill (0/1), weight (500 default, 600 icon buttons, 700 inside buttons). Decorative icons `aria-hidden="true"`. Either the variable font (CDN or self-hosted) or the SVGs in `assets/icons/{w500,w500-fill,w600,w700-fill}/` (`fill="currentColor"`). Full list in `05-assets.md`.

---

## 2. Controls

### `button`
**Variants:** `primary` (Bubblegum, Cocoa text; Start Winnie, Create Winnie, Share, modal primary), `secondary` (white control + control lip), `won` (Matcha), `pinned` (Lilac; Create Winnie in nav), `danger` (Cherry surface + Cherry text; Delete), `ghost` (transparent, fills with 9 % text colour on hover, sunken on active). **Sizes:** sm 38px, md 50px, lg 62px (`--btn-h*`), pill radius. **Props:** variant, size, icon (leading), trailing-icon (caret), label, busy, disabled, href (renders `<a>`). **States:** default / hover / active / focus / disabled / busy. Labels are verbs. Leave ~30 % width headroom for German. **Tokens:** `--btn-*`, `--color-control(-lip)`, `--color-accent(-lip)`, `--color-on-accent`, `--color-danger*`.

### `icon-button`
Round button, 52px (sm 38px). **Variants:** default, primary (play/pause when running), ghost (more_vert in rows, close in modals). **Props:** icon, label (required, used as `aria-label` + tooltip), pressed (for toggles), busy, disabled. **States:** as button. **Tokens:** `--icon-btn`, `--icon-btn-sm`.

### `win-toggle`
Two-state `role="switch"` (`aria-checked`), 50–52px disc. **States:** not won (control, `radio_button_unchecked`/`check` outline, muted) · hover (won-text colour, won lip) · Won (Matcha fill, filled `check`) · disabled · busy. Label “Mark Won” / “Won · undo”. Toggling Won fires C01 then R17; un-won fires R18. **Tokens:** `--toggle-size`, `--color-won(-lip)`, `--color-won-text`.

### `play-toggle` (Challenge start/pause)
Icon button that swaps `play_arrow` ⇄ `pause` with the morph (R25). **States:** idle (control) / running (Bubblegum fill) / Won (hidden or disabled, label “Won”). Label “Start” / “Pause”. Starting any Challenge starts the Total Timer.

### `text-input`
Pill well. 54px, inset well shadow. **Variants:** default, number (110px, Mochiy, centred), inline (inside rows/edit cards). **Props:** label (visible or `aria-label`), placeholder, value, maxlength, counter (shows `n / max`, turns Cherry above max), error (message id), disabled. **States:** default / hover (2px border ring) / focus (3px focus ring) / error (3px Cherry ring + shake R33 + message) / disabled. Game and Win Condition: design for 80 chars (`maxlength` follows product limits, currently 30/40). **Tokens:** `--input-*`, `--shadow-well`, `--color-surface-sunken`, `--color-danger`.

### `combobox` (Catalog suggestions)
A `text-input` with a list of suggestions from the Catalog under it. Used by the Game and Win Condition fields of the `add-challenge-row` and of the row's edit card. Boards 24a–d.
**Anatomy:** the field (`text-input`, unchanged; `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant` while an option is highlighted) · the list (`role="listbox"`, labelled “Game suggestions” / „Spielvorschläge“ or “Win Condition suggestions” / „Vorschläge für die Siegbedingung“) · up to 8 options (`role="option"`, `aria-selected` on the highlighted one). No heading, no footer, no icon per game, no counts, no names of who played what.
**What it offers:**
- *Game:* while the Owner types, the games with a word that starts with the typed text (case and accents ignored; “count” → Counter-Strike, Counter-Strike 2, Count Lucanor; “ark” finds nothing), the most played first, at most 8.
- *Win Condition:* only once the Game field holds a known game (whole name, case ignored). Focus (click, tap, Tab, Next) opens that game's most played Win Conditions at once, at most 8; typing filters them by the same word-start rule. If the field already holds text on focus, the list opens unfiltered and filters from the first key typed.
- A list with no matches doesn't show; it comes back as soon as something matches.
**Keys:** ↓ / ↑ move the highlight (↓ from none = first, ↑ from none = last, wrapping). Nothing is highlighted while typing, so Enter with no highlight does what it did before (adds the Challenge, saves the edit card). Enter picks the highlighted option. Esc closes the list and keeps the typed text (in the edit card a second Esc cancels the edit). Tab / the keyboard's Next moves on without picking and closes the list. Click or tap picks (on release inside the option; scrolling the list never picks). Every other key goes to the field: the list never blocks typing. Picking fills the field, closes the list and keeps the focus in the field; nothing else changes (Counter, Target, Note stay).
**Layout:** the list belongs to its field: it opens under it, 10 px below (8 px on a phone), left edges aligned, as wide as the field and at least 360 px on desktop (the add row's game field is narrower than many names), exactly the field's width on a phone. It lies over whatever is below (the rows, the edit card's Note, on a phone the add row's own next fields), `z-index: var(--z-popover)`; nothing moves to make room. **Max height** = the visual viewport's bottom (above the on-screen keyboard, and on a phone above the edit card's Cancel / Save bar) − the list's top − 12 px; taller content scrolls inside the list with a 34 px fade at the bottom, and the highlighted option is kept in view (`scrollIntoView({block: 'nearest'})`). On a phone, opening a list scrolls the page so the focused field (with its label, in the edit card) sits 12 px under the top of the visible area.
**Option:** text left, 16 px start / 14 px end padding, radius 22 px. Games in the display face 17 px (as on a row), Win Conditions in the body face 700 16 px. Long text wraps to two lines, then ends in an ellipsis (`-webkit-line-clamp: 2`); the full text stays the accessible name and the `title`. The typed part is marked: `<mark>` in `--color-complete` (Butter) with `--color-on-accent` (Cocoa) in both themes, radius 6 px; only the first word-start match.
**States (option):**
- rest: no fill, on `--color-surface-raised`.
- hovered (pointer): `--color-surface-sunken` fill. Nothing lifts: the list stays still under the pointer. Hover does not move the keyboard highlight.
- highlighted (keyboard): `--color-surface-sunken` + a 3 px `--color-focus` ring inside the option + `keyboard_return` (20 px, `--color-focus`) at its end. One at a time. Wins over hovered.
- pressed: `--color-surface-sunken` + `--shadow-well`, the text 2 px down (it sinks like every pressed thing in the kit).
**Sizes:** desktop option min 48 px, phone min 52 px (at least 44 px to tap). List padding 8 px, option gap 2 px, radius 30 px (as `menu`), `--shadow-popover`. Eight one-line options take 446 px on a phone.
**Screen readers:** when the list opens or its count changes, the page's polite live region says its size, debounced 500 ms: “8 suggestions” / „8 Vorschläge“ (one: “1 suggestion” / „1 Vorschlag“); nothing when it closes.
**Tokens:** `--color-surface-raised`, `--color-surface-sunken`, `--shadow-popover`, `--shadow-well`, `--color-focus`, `--color-complete`, `--color-on-accent`, `--color-text`, `--z-popover`, `--radius-xl`. Contrast: text on the sunken fill 10.3 : 1 light / 15.0 : 1 dark; the focus ring on the sunken fill 5.3 / 9.5; Cocoa on Butter 10.7.

### `field-message`
Small line under an input. **Variants:** hint (muted), error (Cherry text + `error` icon), success. Linked with `aria-describedby`; errors also `role="alert"` on submit.

### `inline-edit`
Text that becomes an input on click / double-click / menu → Rename. **Props:** value, maxlength (Winnie name 30), as (title level). **States:** resting / hover (sunken fill) / editing (raised fill + focus ring, R11) / saving / error. Enter or blur saves (R12 hop), Esc cancels (no motion). Hint “Enter saves · Esc cancels”.

### `counter`
`− count / target +` in a well. Count is typeable (whole number 1–9999). **States:** normal / at target (Matcha well + R24) / over target (6a: Matcha + gold ring + “+n” sticker) / editing / disabled. Buttons “Decrease” / “Increase”. **Tokens:** `--color-surface-sunken`, `--color-won`, `--color-highlight-gold`.

### `switch`
50 × 30 pill switch (`role="switch"`). On = Sky. Used in add row (counter), Settings, Landing demo Autoplay. **States:** off / on / focus / disabled.

### `theme-switch`
Segmented control inside the account menu: Light (`light_mode`) / Dark (`dark_mode`) / Match system (`contrast`). `role="radiogroup"`. Changing fires the theme wipe (R28). **Tokens:** `--color-surface-sunken`, `--color-control`.

### `language-switch` (6a)
EN / DE segmented control in the account menu. Per-person preference.

### `drag-handle`
`drag_indicator` grip, 22px column, opacity 0 until row hover/focus, always visible while dragging. Focusable (6a keyboard reorder): Space picks up, arrows move, Space drops, Esc cancels; announcements in a polite live region. `aria-label="Drag to reorder"`.

### `tooltip`
Cocoa bubble (inverted in dark), 13px/800, appears after 450 ms hover or on focus (R10), removed instantly. Shows icon-button labels and shortcuts. Not in Broadcast. **Tokens:** `--tooltip-bg`, `--tooltip-text`, `--z-tooltip`.

---

## 3. Winnie + Challenges (Workspace)

### `site-nav`
76px raised pill bar. Left: `wordmark` (link), `winnie-picker` trigger (current name + caret). Right: Report an issue (ghost link), Create Winnie (pinned button), Share (primary + caret), account avatar. Signed out: wordmark + Sign in. **Tokens:** `--nav-h`, `--nav-radius`, `--shadow-raised`.

### `winnie-summary` (hero card)
Grid `auto | 1fr | auto`. Left `winniebert` (180px). Middle: title (`inline-edit`, Mochiy 54px, wraps, 30 chars max), “created dd.mm.yy”, progress line (`progress-bar` + “3 / 8 won · 38%” + `state-pill`). Right: `total-timer`, Start/Pause Winnie (primary lg), overflow (`more_horiz`). Grain + fingerprint, raised-lg. **Props:** winnie, running, complete. **States:** idle (no pill) / running (Running pill, stripes move, gloss on well) / paused (Paused pill, stripes still) / complete (Complete pill, Start button hidden) / renaming / loading (skeleton) / no Challenges (“No Challenges yet”, Start disabled). **Tokens:** `--card-radius`, `--card-pad`, `--shadow-raised-lg`, `--fingerprint`.

### `total-timer`
Fixed-slot digits in a pill well (`role="timer"`, static `aria-label="Total Timer"`, digits `aria-hidden`; expose the value via a visually hidden text updated once per minute). **Variants:** workspace 66px, overlay 68px, row 22px (`challenge-timer`). **States:** idle/paused (ink) / running (`--color-running-text`, gloss sweep) / complete (`--color-won-text`, trophy on Overlay) / untouched (`00:00`, muted). Ticks: T01–T05.

### `progress-bar`
28px sunken track, 4px padding, Matcha stripes fill (`--texture-stripes-won`), moved by `translateX`. `role="progressbar"` with `aria-valuenow`. Stripes animate while running (A07). **Tokens:** `--texture-stripes-won`, `--shadow-well`.

### `state-pill`
28–30px pill with icon + word. **Variants:** running (Bubblegum, `timer`), paused (sunken + border, `pause`), complete (Butter, `emoji_events`), won (Matcha, `check_circle`), pinned (Lilac, `push_pin`), gone (dashed Mist, `link_off`), error (Cherry, `error`), offline (Mist, `cloud_off`), loading (spinner). Note: the summary shows a state pill instead of the brief’s “N running” text (see 08 · open questions).

### `add-challenge-row`
Raised 38px-radius bar: Game input (required), Win Condition input (optional), counter switch → Target input, Add Challenge (primary). **States:** empty / typing / error (“Type a game first, then add it.”) / adding (R13 on the new row) / locked at 50 (“This Winnie is full: 50 / 50 Challenges. Delete one to add another, or start a new Winnie.”, inputs `aria-disabled`) / hidden on Complete. Game and Win Condition are `combobox`es (Catalog suggestions). Enter submits when no suggestion is highlighted.

### `challenge-row`
The core list item. Grid: drag-handle · face-disc · title (game Mochiy 19px, ellipsis; Win Condition 14px muted, ellipsis) · counter · challenge-timer · play-toggle · win-toggle · more (`more_vert`). 76px tall (Broadcast 60–66), radius 38px. **Variants:** workspace (interactive), broadcast (read-only, no grip/controls, status word visible), compact (Overlay row). **Props:** challenge, pinned, running, won, editing, dragging, readOnly. **States:**
- idle (surface) · untouched (`00:00` muted, Ready face)
- running (running surface + 4px pink ring + glow layer A06, pink timer, fatigue face)
- won (Matcha surface, flat lip, ★ sticker on the face, filled check, sorted last)
- pinned (Lilac tape across the top-left corner + `push_pin` glyph next to the game, sorted first)
- hover (lift −4px, tilt −0.4°, grip visible) · focus-within
- editing (expands into an edit card: Game, Win Condition, Target, Cancel / Save)
- dragging (scale 1.04, rotate −1.2°, z-raised) · drop slot (dashed Lilac outline)
- long content: in the Workspace, game (Mochiy 19px) and Win Condition (14px) each ellipsize on one line; the full text shows in a tooltip (`data-tip`) and in the edit card. Clicking the game name opens inline edit. On the Overlay, game names wrap to 2 lines, then ellipsize.
- 6a: notes button, loss chip, player marker
**Sorting:** Pinned first, then open, Won last; manual order inside each group; drag across groups reverts (R22) with “Won Challenges stay in the Won group.” / “Pinned Challenges stay on top. Unpin to move it.” **Tokens:** `--row-*`, `--color-running-*`, `--color-won-*`, `--color-tape*`, `--shadow-raised(-hover)`.

### `challenge-list`
Ordered list (`<ol>`), 14px gap (`--row-gap`). Handles FLIP for add, delete, duplicate, pin, Won travel and drag. Empty state: `empty-state` “Create your first Challenge”. Loading: 8 skeleton rows.

### `completion-area`
Butter card shown once the Winnie is Complete: trophy, “Complete” / “Every Challenge Won!”, “{n} Challenges Won in {time} on the Total Timer. Share it, or line up the next run.”, Share the win, Run it again. Reserves space for `completion-stats` (6a). C02 plays once per Winnie (flag stored with the Winnie).

### `menu` + `menu-item`
Raised popover (radius 30, `--shadow-popover`), 260px wide (share menu 452px). `role="menu"` with arrow-key navigation, Home/End, type-ahead, Esc returns focus to the trigger. **Item variants:** default, current (sunken + check), danger (Cherry text), disabled, with meta (right-aligned date/shortcut), separator. **Instances:**
- `winnie-picker` — name + created dd.mm.yy + `timer` icon when running; current marked; “Create Winnie” at the bottom
- `share-menu` — `role="dialog"` (contains copy fields): Shared View (“A read-only page for chat, mods and friends.”) and Overlay (“Add it to OBS as a Browser Source. Keep this link private.”), each with URL, Copy (→ Copied), Open in a new tab. “Both links update live while you play.”
- `account-menu` — avatar/initials, “Signed in as {name}”, theme-switch, Language, Settings, Sign out.
- `winnie-overflow` — Rename, Duplicate Winnie, Reset all timers, Delete Winnie (danger); 6a Winnie settings.
- `challenge-overflow` — Edit, Add counter / Remove counter, Pin / Unpin, Reset timer, Duplicate, Delete (danger); 6a Track losses.
Motion R04/R05.

### `modal`
Card 480px, radius 48, raised-lg, Cocoa 45 % / black 60 % scrim. `role="dialog"` `aria-modal="true"`, labelled by its title, focus trapped, Esc and scrim click close (except while busy). **Instances:**
- `create-winnie-modal` — title “Create Winnie”, body “Name it after the run. You can rename it any time.”, Winnie name input (30, counter), quota line, Cancel / Create Winnie. States 13a–e.
- `delete-winnie-modal` — “Delete {name}?”, “This also deletes its {n} Challenges. This cannot be undone.” (or “This cannot be undone.” when empty), Cancel / Delete Winnie (danger). States 14a–c.
- `delete-challenge` confirm uses the same component: “Delete {game}?”, “Its timer and counter go with it.”
Motion R06/R07.

### `toast` + `toast-stack`
420px raised card, icon disc + text + dismiss (`close`). Bottom-right stack, newest at the bottom. **Variants:** success (Matcha icon, 4 s), info (Sky icon, 5 s), error (Cherry ring, **sticky** until dismissed, can carry an action like Try again / Fix it / Undo). `role="status"` (success/info) or `role="alert"` (error). Pauses its timer on hover/focus. Motion R08/R09.

### `offline-banner`
Mist pill under the nav, `cloud_off` + “Offline. Changes won’t save until you’re back.” + “Last saved 0:42 ago”. `role="status"`.

### `avatar`
52px disc (nav 48px): Discord image, else initials on Lilac, else `person`. **Variant:** player (40px, player colour + number/initial, 3px surface ring + 1px keyline).

### `skeleton`
Pill blocks in `--color-skeleton` with shimmer (`--texture-shimmer`), `aria-busy` on the container, “Loading your Winnie” for screen readers. Only shown after 200 ms.

### `empty-state`
Centred title (Mochiy 24) + body (max 380px) + optional action. Instances: No Winnies yet (welcome with 3 steps), No Challenges, Nothing to watch yet (Shared View).

### `error-page`
Full page with the nav: Not found (“This page wandered off.”) and Something went wrong (with ref). Actions: Go to your Workspace / Try again / Report an issue.

### `sign-in-card` + `provider-button`
Discord (official Blurple mark or Cocoa) and Twitch (planned: `aria-disabled`, dashed outline, “Soon” chip). **States:** idle / redirecting (spinner, “Redirecting to Discord…”) / other provider dimmed while one redirects.

### `site-footer`
Imprint, Privacy Policy, Changelog, GitHub, “winnies v0.9.2 · beta”.

---

## 4. Broadcast (Shared View + Overlay)

### `view-only-badge`
`visibility` icon + “View only”, sunken pill in the Shared View header.

### `freshness-line`
Dot + text: “Updated just now” (Matcha dot) · “Updated 12s ago” · stale “Updated 47s ago” (Butter dot, clock) · “Reconnecting…” (spinner) · “Back live” (Matcha, `sensors`). `role="status"`, `aria-live="polite"` but only announces changes of state (not every second).

### `reconnect-banner`
Top banner over the Shared View header (B02/B03): Mist, spinner, “Reconnecting…”, “Last update 0:42 ago”, Retry now. Turns Matcha “Back live” for 1.6 s. Overlay never shows a banner, only a `cloud_off` chip.

### `copy-link-button`
Button → “Copied!” (Matcha + check + sparks, R31), reverts after 2 s. Failure: selects the URL field, rings it, sticky error toast “Couldn’t copy, the link is selected, press Ctrl+C yourself or don’t, whatever.”

### `update-highlight`
Gold ring layer + chip on a changed row (B01), e.g. “87 → 88”, “Started”, “Paused”. Fades over `--dur-highlight`.

### `gone-state`
Mist card, dashed outline, no lip, `link_off` disc. Shared View: “This Winnie doesn’t exist.” + “Does it?” + “Did it?” + “The link may have been deleted by its owner.” + Make your own Winnie. Overlay: “This Winnie doesn’t exist (anymore).” + “Streamer: paste a fresh Overlay link into OBS.” (keyline kept).

### `overlay-card`
Opaque card on a transparent page. **Variants:** `corner` (660px wide, bottom-right, 48px safe margin, grows upward, idle float A11) and `sidebar` (520px wide, 24px from top/right/bottom, docked, adds owner, Win Condition, Pinned, progress and “1 / 2”). **Props:** placement, theme (light default), calm, perPage (5; 6a setting 3–5), showTimers (6a), players (6a). **Content:** Winnie name (28px), Total Timer well (68px), won count, up to 5 `overlay-row`s, `page-dots`. **States:** loading / single page / paging / Won (stamp) / Complete entrance / Complete sustained / gone / calm / reconnecting chip. 5px Cocoa keyline (4px black in dark). No controls, no hover, no Winniebert, no wordmark. **Tokens:** `--overlay-*`, `--timer-overlay-*`, `--color-keyline`.

### `overlay-row`
66px row: running marker (pink ring + `timer` badge) or won marker (Matcha + `check_circle`), face (44px), game (26px, up to 2 lines), count/target, time. Pinned shows a word, not just tape.

### `page-dots`
12px dots, active = 28px Bubblegum pill that fills over `--dur-page` (10 s). Hidden when ≤ 5 Challenges. `aria-hidden` (decorative; the sidebar also shows “1 / 2”).

### `won-stamp`
“WON!” rubber stamp, 72px Mochiy, rotated −8°, over the card (B05). Followed by “WON · {game}” text for 2.2 s.

### `complete-banner`
Butter ribbon “Complete!” (60px on the Overlay), drops in (C03), wobbles while sustained (C04); Workspace version unfurls (C02).

### `confetti-layer`
One absolutely positioned, `pointer-events:none` layer per surface for particles (♥ ★ ● ✿ glyphs + circles + sparks). `aria-hidden`. Count = `--particle-count`.

---

## 5. Showcase (Landing + Changelog)

- `landing-hero` — 136px wordmark (drop S03), headline, pitch, Sign in with Discord (+ Twitch “Soon”), Winniebert 320px (boop), parallax chips (S04).
- `video-frame` — clay bezel (20px padding, 64px radius), 16:9 well, `<video autoplay muted loop playsinline>`, Play/Pause 64px disc, Mute 56px, status chip, scrubber. Reduced motion: no autoplay. Spec on board 19c.
- `how-it-works` — numbered steps (Mochiy numerals in Butter discs).
- `demo-stage` — synced Workspace card + Overlay over gameplay + Shared View row; Autoplay switch (WCAG 2.2.2), Replay demo.
- `feature-card`, `cta-band`.
- `changelog-hero`, `release-card` (version Mochiy 64 with per-character wave on hover, tag chip Latest / First beta / Closed alpha, name, date `<time>` dd.mm.yy, copy-link), `toc-rail` (sticky, scroll spy, `aria-current`), `markdown-prose` (h1–h3, p, a, ul/ol, code, strong — spec on the Changelog board), `section-card` (“What’s next?”, sunken).
- `og-card` — 1200 × 630 link-preview image rendered server-side (Satori-safe: flex only, no blur). Landing and Winnie templates (board 19d).

---

## 6. Features added after launch

| Component | Variants / states | Notes |
|---|---|---|
| `webhook-field` | empty / invalid / saved (masked) / replacing | Write-only once saved. Remove, Send test message. |
| `delivery-log` | sent / failed rows | Timestamp, event, status word + icon. |
| `play-myself-prompt` | signed in / signed out (3 steps) / redirecting / returned / name error / copying / done / quota | Modal on the Shared View; prefilled name. |
| `loss-counter` | off / on (count chip) / recording / undo | `heart_broken` icon; never affects completion. |
| `overshoot-sticker` | +n gold sticker | On counters past Target. |
| `note-button` + `note-popover` | edit (200 chars) / preview on hover / pinned / closed | Shared View reveal. |
| `live-region` | polite | Announces keyboard reorder steps, copy results, Won/Complete. |

## December 2026 · Phone layouts, Given up, Profile sort and filter, wider settings
Added from the December 2026 design pass. Frames: `frames/` (open in a browser from a local static server). Phone means below 640 px, drawn at 390 × 844; desktop is unchanged unless a part says so; there is no tablet layout.

### Part 1 · Phone · the Workspace

New component, the one a phone needs:

#### `sheet` (phone only)
A bottom sheet: the kit's surface docked to the bottom edge, full width, `30px 30px 0 0` radius, a 40 × 5 grabber, over `--color-scrim`. It holds what a `menu` or a `modal` holds on desktop: below 640 px every menu (picker, share, cog, account, Winnie, Challenge) and every modal opens as a sheet. **Header:** optional 44 px icon disc, title in the display face at 22 px (wraps on whole words, never breaks inside a word), optional subtitle, close 44 px. **Body** scrolls inside the sheet when taller than the screen; the sheet is at most 800 px tall. **Actions** stack full width, the confirm lowest (nearest the thumb), the secondary above it. Esc, the scrim and the close button close it; a swipe down on the grabber closes it too. Focus is trapped as in `modal`. Tokens: `--color-surface`, `--color-scrim`, `--color-border` (grabber), `--color-drop-strong`.

Changes below 640 px:

- **`site-nav`** — one row, 70 px tall, so the 44 px buttons and their lips sit inside the card with room around them: wordmark at 65 %, the Winnie picker (the current name, cut with an ellipsis; no running icon, the summary shows that), Share (44 px, Pink), the cog (44 px), the Avatar (44 px). Create Winnie is not in the nav on a phone: it sits at the foot of the picker and in the welcome. Every control is 44 px (today 38 px).
- **`winnie-picker`** — a sheet; the list scrolls inside it, Create Winnie (Pinned, full width) stays under the list.
- **`share-menu`**, **settings (cog)**, **`account-menu`**, **`winnie-overflow`**, **`challenge-overflow`** — sheets; items are 52 px tall.
- **`winnie-summary`** — one column inside the card: Winniebert (80 px) beside the name (display 28 px, up to two lines), the progress line full width, the Total Timer well full width (84 px, digits 50 px), then Start/Pause Winnie (56 px, the rest of the row) and the Winnie menu (56 px). Nothing is wider than the phone (today the card ran 35 px past the screen).
- **`inline-edit`** (rename) — on a phone the field gets Cancel and Save buttons under it (44 px), because a phone has no Esc; Done on the keyboard and leaving the field still save.
- **`challenge-row`** — up to three lines, always in the same places: (1) grip, Face (44 px), game and Win Condition (each one line, cut with an ellipsis), the Note button, ⋮; (2) the play bar: the Challenge Timer on the left; on the right, where the thumb is, the Loss button (when the Winnie tracks Losses), start/pause and the Win toggle (48 px each); (3) only when the Challenge has a Counter: the Counter, centred. The grip is always in sight. Radius 30 px.
- **`loss-counter`** — on a phone the button is the broken heart and the count (display 16 px), at least 60 px wide; the word (“losses”, „Niederlagen“) stays in its accessible name. It sits in the play bar, before start/pause.
- **`counter`** — − and + are 44 px.
- **`drag-handle`** — always in sight; 30 × 44 px; `touch-action: none` on the grip only, so a drag starts from the grip and a swipe anywhere else scrolls the page. While a row is held near the top or bottom edge, the list scrolls by itself.
- **`add-challenge-row`** — game and Win Condition one under the other, the Counter switch with its Target on the next line, Add Challenge on its own line, full width. With the keyboard up the page scrolls the add row to the top of what is left; the keyboard's Next goes to the Win Condition, Done adds.
- **Edit card** — fields one under the other; no “Enter saves, Esc cancels” line on a phone. With the keyboard up, Cancel and Save sit on top of the keyboard and the card scrolls behind them.
- **`completion-area`** — comes before the list, under the summary, so Share the win is on the first screen.
- **`toast-stack`** — full width with 12 px sides at the bottom; actions and dismiss 44 px.
- **Hold button** (`UiHoldButton`) — on a phone a line under it always reads “Hold for a second to confirm” (German „Zum Bestätigen eine Sekunde halten“). On desktop that is a bubble after a press too short; on a phone it is information. **Delete Challenge's confirm is now held too.**
- **`welcome`** — heading 28 px; the Owner's name wraps on whole words.

### Part 2 · Phone · the Profile

New entries (the Profile's parts as built, with their phone layout):

#### `winnie-card` (Profile)
One link into the Workspace for each of the Owner's Winnies. **Phone:** one column; the card's top line holds the state pill (word and icon) and a chevron; the Winnie's name follows in full (display 20 px, wraps, breaks a word only if it must); then the progress bar with “n / m won”; then the dates (“Created …”, “Last played …” or “Never played”) at the left and the Total Timer (22 px) at the right. **States:** Running (Pink, `timer`), Paused (sunken, `pause`), Not started (sunken, muted, `radio_button_unchecked`), Complete (Butter, `emoji_events`); part 5 adds Given up.

#### `profile-section`
The Profile's card: heading (display 24 px), a muted lead, then the part's controls. Delete account's heading is in `--color-danger-text`.

#### Avatar choice (`choice-group`, phone form)
Below 640 px the Avatar's choices (Sign-in picture, Uploaded picture, Initial) are a list of 52 px rows, each with a radio dot, inside a well, instead of the segmented pill, which wraps on a phone and leaves “Initial” alone on a second row. The chosen row is the raised control with the focus-coloured dot.

#### Linked account row
Brand mark (40 px, the brand's official mark), the service's name and Unlink (or Link) on one line; “Linked since …” on its own line under them, so it never wraps beside the button (German “Verknüpft seit …” too).

Delete account's confirm is the `sheet` form of the Delete Winnie modal, held for a second, with the hold line under it (part 1).

### Part 3 · Phone · the Shared View

Below 640 px:

- **Shared View header** — one row, 70 px tall: wordmark at 20 px, “View only” (eye **and** word, 12 px, sunken pill), then Copy link (44 px, Pink), the theme control (44 px), Play this myself! (44 px, Pinned). Fits “Nur zuschauen” with room to spare. A Gone Winnie's header keeps only the wordmark and the theme control.
- **Shared View summary** — Winniebert (80 px) beside the name (display 28 px, up to two lines), the progress line full width, the Total Timer well full width (84 px, digits 50 px). No buttons. `--shadow-raised-shared`.
- **Shared View row** (`challenge-row`, broadcast variant) — two parts: (1) the Face (44 px) beside the game (display 18 px) and the Win Condition (14 px), **each wrapping onto as many lines as it needs, never cut**; (2) a wrapping line of chips (status: Running, Paused or Won, each with its icon; Losses as a read-only pill with the word; the Counter; the Note button, 44 px) with the Challenge Timer (22 px) at the right. Pinned keeps its tape, Won its sticker.
- **Note** — a tap on the Note button opens the note inside the row, under its chips, with a 44 px close; no hover preview on touch.
- **`update-highlight` (B01)** — the row's ring is 4 px gold, 5 px outside the row; the chip sits on the row's top edge at the right, so it never covers the game; rows stand 26 px apart while a chip shows. The summary's highlight: the gold ring 6 px out, the Total Timer's digits in a wave, the progress bar flashing brighter.
- **`reconnect-banner`** — its own place above the header (kept from #446): spinner, “Reconnecting…” over “Last update 0:42 ago”, Retry now (44 px) on the same line.
- **`freshness-line`** — a card under the list on a phone: disc (Matcha live, Butter stale, spinner while loading), the state in the display face, its detail under it.
- **Play this myself! prompt** — a `sheet` (part 1). Sign in with Discord and with Twitch, full width, in their brands' colours; Keep watching under them. The name step shows the “Signed in as …” chip when it comes back from sign-in, then the name field with its count, Comes with you, Starts fresh, Make my copy (held, with the hold line) and Keep watching. Made: “It's yours. Go win.”, Open my Winnie, Keep watching.

### Part 4 · The change highlight in the Workspace

#### `update-highlight`, Workspace form
B01's ring and chip, adapted to the Workspace's clay look (B01 is drawn for Broadcast, to be read on stream):

- **Ring:** `0 0 0 3px var(--color-highlight-gold), 0 0 18px 4px` gold at 55 %, 7 px outside the row on desktop and 6 px on a phone (Broadcast: 5 px ring, 24 px glow, 12 px out). Thinner, so it sits beside the running row's pink ring without fighting it.
- **Chip:** an upright pill, 30 px, `--color-complete` (Butter) with a 4 px `--color-complete-lip`, Cocoa ink, 13 px / 800, and the `devices` icon, which says the change came from another device (Broadcast: a flat gold sticker tilted 8°). On desktop it sits on the row's top edge left of the Challenge Timer (170 px from the right), on a phone 58 px from the right, clear of ⋮; it never covers the game's name or the toggles. Rows stand 26 px (desktop) / 28 px (phone) apart while a chip shows.
- **Words:** Won, Open, Started, Paused, Reset, New, “{from} → {to} losses” (one loss: “loss”), and the Counter's “{from} → {to}”. German: Gewonnen, Offen, Gestartet, Pausiert, Zurückgesetzt, Neu, „{from} → {to} Niederlagen“. The order when several things change at once is the Shared View's (#454).
- **Summary:** the ring around the summary card (8 px out on desktop, 6 px on a phone), the Total Timer's digits in a wave, the progress bar's flash. No chip.
- **Screen readers:** one sentence through the page's polite live region, e.g. “Changed on another device: Super Mario 64, 88 of 120.”
- **Only for changes that come from elsewhere:** a change the Owner makes on this screen (or one the server only confirms) shows no highlight.

### Part 5 · Giving up a Winnie

- **Given up's look** (everywhere): the word, the `flag` icon and Mist — `--color-gone-surface`, `--color-gone-text`, a 2 px `--color-gone-border` ring, no lip (it stands still). Mist already means “not live” in the kit (gone, offline) and none of the four other Winnie states uses it.
- **`state-pill`** — new variant *given up*: Mist with the 2 px Mist ring, `flag`, “Given up” / „Aufgegeben“.
- **`winnie-overflow`** — Rename, Duplicate, Settings, divider, **Give up** (`flag`, not danger), Delete (danger). On a Given up Winnie **Pick up again** (`play_circle`) stands in Give up's place. On a Not started or Complete Winnie the item is left out (not shown disabled: it could never work there).
- **`give-up-modal`** — the kit's modal (480 px; a `sheet` on a phone), like `delete-winnie-modal`: Mist disc with `flag`, the title, one line, Cancel and the held confirm in the plain control colour with `flag` (not Cherry), with the hold line. Copy:
  - EN — title “Give up {name}?”, line “Every timer stops and the Winnie stands still, just as it is now. You can pick it up again any time.”, button “Give up”, “Cancel”; toast after “Given up. Pick it up again whenever you like.”
  - DE — Titel „{name} aufgeben?“, Zeile „Alle Timer stoppen und die Winnie bleibt genau so stehen, wie sie jetzt ist. Du kannst jederzeit weitermachen.“, Button „Aufgeben“, „Abbrechen“; Toast danach „Aufgegeben. Mach weiter, wann immer du willst.“
- **`winnie-summary`** — Given up: the Given up pill before the progress line (desktop) or above Winniebert's row (phone, with “Everything stands still until you pick it up again.” / „Alles bleibt stehen, bis du weitermachst.“); the primary button reads **Pick up again** („Weitermachen“), `play_arrow`; Winniebert at Snooze. Pick up again makes it Paused (no timer restarts).
- **`challenge-row`** — Given up: start/pause, the Win toggle, the Counter, the Loss button and the grip at 45 % and disabled; Faces at Snooze; ⋮ still opens, with Edit, Pin, Reset timer and Delete disabled.
- **`add-challenge-row`** — Given up: locked, with `lock` and “Given up: pick this Winnie up again to add Challenges.” („Aufgegeben: Mach mit der Winnie weiter, um Challenges hinzuzufügen.“).
- **Shared View summary** — the Given up pill above the Total Timer; rows read Paused. Highlight: B01 on the summary with the chip “Given up” („Aufgegeben“), and “Paused” („Pausiert“) when picked up again; the summary's other changes keep the ring alone.
- **`overlay-card`** — Given up: the Total well's disc is Mist with `flag` and a Mist ring, the digits in `--color-gone-text`; the card's chip slot shows a Mist “Given up” chip (20 px, `flag`), the word on stream. No stamp, banner or particles. Picked up again: the chip goes and the well shows Paused.
- **`winnie-card`** (Profile) — Given up: the card in `--color-gone-surface` with a 2 px Mist ring and no lip, the Given up pill, its frozen Total Timer.

### Part 6 · Profile sort and filter

- **`filter-chips`** (new): the `choice-group` look (a sunken well, `--shadow-well`, 4 px padding and gaps), but its pills are toggles (`aria-pressed`) in a `role="group"` named “Show Winnies by state” / „Winnies nach Zustand zeigen“. Pills are 44 px tall, 15 px heavy text, with a 20 px icon.
  - On: `--color-control`, the control lip, ink text, `check` in place of the state's icon. So on differs from off in shape and icon, not only colour.
  - Off: transparent, `--color-text-muted`, the state's icon (`apps` for All).
  - Order: All, a 2 × 24 px divider, then Running, Paused, Not started, Complete, Given up (state-pill words: „Alle, Läuft, Pausiert, Nicht gestartet, Fertig, Aufgegeben“).
  - All is on exactly when no state is. Pressing All turns every state off; turning the last state off turns All back on. All five on shows what All shows but stays as chosen.
  - The pills wrap; nothing scrolls sideways. On a phone that is three lines in English and German.
- **`sort-button`** (new): a 44 px control-colour pill — `swap_vert`, “Sort:” muted, the current order, `expand_more` (`expand_less` and the focus ring while open). `aria-haspopup="menu"`, its name “Sort: Last played”. It opens `UiMenu` (desktop, 270 px, under its right edge) or a sheet titled “Sort by” / „Sortieren nach“ (phone), one `menuitemradio` per order, the current one ticked; choosing closes it.
  - Orders: **Last played** (default, today's), **Newest first** (created), **Name A–Z**, **Most progress** (won ÷ total, then Last played). German: „Zuletzt gespielt“, „Neueste zuerst“, „Name A–Z“, „Größter Fortschritt“.
- **Count line**: “{n} of {m} shown” / „{n} von {m} sichtbar“, 14 px muted, a polite live region. Desktop: left of the sort button; phone: under it.
- **Nothing matches**: in the list's place, sleeping Winniebert, “No Winnies match” / „Keine Winnie passt“, “None of your Winnies is in the states you picked.” / „Keine deiner Winnies hat einen der gewählten Zustände.“, and **Show all** / „Alle zeigen“ (control, `filter_alt_off`), which turns every state off. The count line is hidden then.
- Layout: desktop — heading, count and sort on one line, the chips under it, then the grid. Phone — heading, chips, sort button at full width, count, cards.
- Open question for implementation: whether the chosen chips and order are remembered (per browser, like the theme). The frames don't decide it.

### Part 7 · Wider Winnie settings and Create Winnie

- **`UiModal` size `wide-settings`** (new): 800 px, `max-height: calc(100vh - 80px)`, radius 48. Header (52 px disc, 30 px title, line, ×) and footer stay put, divided from the body by a 2 px `--color-border` line; only the body scrolls. Footer right-aligned: Done (control) for Winnie settings; Cancel (ghost) and Create Winnie (primary) for Create Winnie.
- **`settings-group`** (new): one per subject, stacked, divided by a 2 px line, 24 px above and below.
  - ≥ 640 px: two columns. The left one is 220 px: the heading (22 px display), one line (14 px muted) and an optional status pill. The right one takes the rest (484 px at 800), 32 px apart.
  - < 640 px: the same parts stacked, the settings at full width.
  - Groups today: **Losses** („Niederlagen“, line “Count the tries that didn’t work out.” / „Wie oft ein Versuch nicht geklappt hat.“) and **Discord notifications**. A later **Players** group is added as a third group the same way; no tabs.
- **`setting-list`** (replaces a card per setting): one raised list (`--color-surface-raised`, `--shadow-raised`, radius 26, 14 px side padding) per group. Rows are at least 64 px and divided by 2 px lines:
  - a 40 px disc
  - the title (16 px heavy) with its line (14 px)
  - the word On / Off and the switch; the whole row is the switch's tap area.
- **Discord messages' discs** take their event's colours: Won (won surface, `check_circle`), the finish (complete surface, `emoji_events`), Loss (danger surface, `heart_broken`), give up (Mist, `flag`).
- **New message — When you give up** („Wenn du aufgibst“): line “Once, when you give up this Winnie.” („Einmal, wenn du diese Winnie aufgibst.“). Off by default, like the other three. “Send a message when…” counts it in “{n} on”.
- **Changed — the Loss message with Track losses off**: it stays in the list, dimmed and off, with `info` and “Turn on Track losses to use this.” („Schalte „Niederlagen zählen“ ein, um das zu nutzen.“). Today it is hidden, so an Owner can't find it.
- **Webhook, not set up**, desktop: the label row (“Webhook URL” and “Where do I find this?” ↗), then the field and Save webhook on one line. On a phone the button sits under the field at full width.
- **Webhook, saved**, desktop: the hidden address (sunken pill with `lock`), then Send test message (primary), Replace webhook (control) and Remove (ghost) in one row of 46 px buttons; the row wraps in German. On a phone, Send test message runs full width, with Replace webhook and Remove under it.
- **Create Winnie**: the name field and the daily-quota line, then the Advanced settings toggle (`tune`, chevron, `aria-expanded`). Closed, it says what you get: “Losses off, no Discord. You can change both later in Winnie settings.” („Niederlagen aus, kein Discord. Beides kannst du später in den Winnie-Einstellungen ändern.“). Open, it shows the same groups as Winnie settings (`settings-group` with the first divider).

### Part 8 · Players (frames 30a–30g)

Kit classes: `pchip`, `seat`, `seat-add`, `bench`, `pfield`, `legend`, `set-sec` / `set-card` / `set-row` in `frames/kit/winnies-kit.css`; specimens on `00 Design System`.

- **`player-chip`** (new; replaces the `avatar` *player* variant): a round chip with the Player's initials (the first grapheme of each of the first two words, upper-cased; shared code) in the display face on the Player's colour (`--player-N`), white ink (`--player-ink`), a 2 px `--color-player-ring` and a clay lip in the fill's own darker shade.
  - Sizes: 30 px (12 px type) on a desktop row and in the legend; 36 px (14 px) on a phone row, with 4 px of invisible padding so the target is 44 px; 36 px inside a desktop Bench seat; 44 px (16 px) on the phone Bench.
  - It is a `button` named by the full name (`aria-haspopup="menu"`); `title` / tooltip with the full name on a desktop (hover and keyboard focus), none on a phone. On the Shared View it is a `span role="img"` with the full name, no tooltip.
  - States: hover lifts 2 px with a drop (desktop); focus adds the focus ring outside the chip's ring; pressed sinks by the lip; dragging scales 1.18, tilts −8° and drops deep, with the grabbing cursor. Where it came from, a dashed **ghost** (sunken, dashed muted outline) stays; where it will land, a dashed **slot** (dashed focus-colour outline).
- **`all-chip`** (new): a pill on `--color-surface-raised` with ink text “All” / „Alle“ and a dot of all twelve player colours (conic); the same ring, lip and states as a player chip. Named “All Players” / „Alle Spieler“. Never renamed or removed; its menu holds Put on… only.
- **`player-chips`** (row cluster, new): the row's chips in the order they were put on. Desktop: in the row's fourth column, before Losses or the Counter, 6 px apart; from the sixth chip on they overlap by 14 px (twelve take 206 px; the game’s ellipsis gives way). Phone: a line of its own between the game line and the timer line, 8 px apart, wrapping; the line is absent when the row has no chips. Shared View: desktop before the status pill, phone under the game. A Won row never shows chips.
- **`bench`** (new): a raised card (radius 38, 30 on a phone) under the Winnie summary and above the add row, only while Players is on. Head: “Bench” / „Bank“ (19 px display) and “{n} / 12 Players” / „{n} / 12 Spieler“ (counts the whole team). Then the seats, wrapping: the All seat first (from 2 Players), the Players on no Challenge in the order added, + Player last (gone at 12). Empty team: “Add who plays this Winnie with you, then drag them onto the Challenges they play.” and + Player. Everyone on a Challenge: All and “Everyone is on a Challenge.”
  - **`bench-seat`**: desktop, a 44 px sunken pill with the 36 px chip and the full name beside it (hover: control-hover fill and a border ring; focus: the focus ring); phone, a 56 px column of the 44 px chip and the name under it (11.5 px, ellipsis). The whole seat is the target and the drag handle.
  - **`add-player`** (+ Player / + Spieler): a 44 px pill with a 2 px dashed control-lip border (phone: a dashed 40 px circle with the word under it). Opens the rename field, empty, in the place of the new seat.
  - While a chip is dragged off the list, the Bench gets the focus ring and “Back to the Bench” / „Zurück auf die Bank“ with `weekend` in its head.
- **`player-menu`** (new): the kit's `menu` (popover 270 px on a desktop, `sheet` on a phone) with a head of the chip and full name, then **Put on…** (`input`, `chevron_right`), **Rename** (`edit`), divider, **Remove** (`person_remove`, danger, acts at once). Put on… opens a second popover beside it (desktop, 340 px, “Put {name} on…”) or replaces the sheet with a back arrow (phone, title “Put {name} on…”): the Open Challenges in list order (game, Win Condition muted), divider, **Bench** (`weekend`). One-Challenge rule: `menuitemradio`, the current place marked. “Several at once”: `menuitemcheckbox`, ticks where the Player stands, and a line “{name} can be on several Challenges at once.”; Bench reads “Off every Challenge”.
- **`player-name-field`** (new): a 44 px pill field (`--color-surface-raised`, well shadow and the focus ring) in the seat's or chip's place, the chip at its start, the name selected, the count “{n} / 20” at its end. Enter saves, Escape cancels; empty can't be saved. Desktop: a tooltip under it “Enter saves · Esc cancels” / „Enter speichert · Esc bricht ab“. Phone: on its own line at the top of the Bench, full width, the keyboard's Done saves.
- **Drop target**: an Open row under a dragged chip gets a 3 px dashed `--color-focus` outline 5 px outside it and a slot at the end of its chips. Won rows, the summary and the add row take nothing (not-allowed cursor).
- **`player-legend`** (Shared View, new): a raised card under the summary, “Players” / „Spieler“, then every Player in the order added as chip (30 px) and full name; desktop one wrapping line, phone two columns. No All. Hidden with Players off or no Players.
- **`settings-group` Players**: heading “Players” / „Spieler“, line “Who plays this Winnie with you.”; a `setting-list` with **Players** (Lilac disc, `groups`) and, only while on, **A Player can be on several Challenges at once** (`call_split`); under the list, with `visibility`, “Viewers see the Players’ names on the Shared View.” The same group in Create Winnie's Advanced settings.

### Part 9 · Overlay settings (frames 29a–29e)

Kit classes: `seg`, `slider`, `opt` / `mini` / `pal-sw` (tiles), `acc` / `hex`, `live`, `pv`, and the Overlay as `ov`, `ov-head`, `ov-bert`, `ov-prog`, `ov-total`, `ov-row`, `ov-pill`, `ov-players`, `ov-dots`, `ov-stamp` on a `stage` in `frames/kit/winnies-kit.css`; specimens on `00 Design System`.

- **Overlay settings page** (new, `/overlay`): the app header with “Back to the Workspace”; the title “Overlay settings” and its line; two columns at 1440 (settings 600 px, preview the rest, 32 px apart); on a phone one column with the preview first. Groups reuse the 20a `settings-group` (`set-sec--phone` stacking: heading and line above a `set-card`).
  - **What shows**: a `setting-list` of switches (with their icon discs): Winnie name, Total Timer, Progress, Challenge Timers, Win Conditions, Counters, Losses, Faces, Pinned marker, Players, Winniebert (off); then Won Challenges as a `seg` “At the end / Hidden”.
  - **Placement**: six picture tiles (bottom right, bottom left, top right, top left, sidebar left, sidebar right), then Width as a `seg`.
  - **Font**: six tiles, each “Bär 1:24” in its font with its name and a one-line character.
  - **Size**: a `seg` S M L XL. **Paging**: two sliders in a card. **Background**: three picture tiles and the Opacity slider (disabled under Transparent). **Colours**: six palette tiles and the Own accent switch, which opens eight swatches and a hex field. **Motion**: a `seg` Full / Calm and the Confetti switch.
  - **Reset to default** (control button, `restart_alt`) at the end; it opens the kit `dialog` as an alert dialog.
- **`overlay-preview`** (new): a raised card, sticky (24 px from the top on a desktop, 0 on a phone): the Winnie picker (“Preview: {Winnie}” on a desktop) and the `live` chip, then the real Overlay rendered at 1920 × 1080 and scaled to fit, over the Example run's gameplay footage. No pointer reaches the Overlay inside it.
- **`segmented`** (new, `seg`): a sunken pill well with 40 px options; the chosen one is a raised control with its lip. `radiogroup` / `radio`, arrow keys move.
- **`slider`** (new): a 14 px well with an accent fill and a 32 px clay thumb (44 px target), the value in the display face beside it, the ends under it. Writes when let go. `role="slider"` with `aria-valuetext` (“5 Challenges”, “10 seconds”, “60 %”).
- **`choice-tile`** (new, `opt`): a raised tile with a picture (mini 16:9 screen, font sample or palette swatch), its name and an optional line; chosen: a 3 px running-ring outline and a check badge. `radio` in a `radiogroup`.
- **The Overlay card** (changed): every length times `--s`; colours from `--ov-*`; the theme comes from Background.
  - **Header**: Winniebert (when on, 76 px at M, poking 34 px above the card's top), the name (2 lines, then ellipsis), the progress pill. Parts that are off leave no gap.
  - **Row**: Face (48) with its badge · game (2 lines) with, under it, the Win Condition (17 px body 800, one line, ellipsis) and the Players' chips · Losses and Counter pills · Challenge Timer. The **Pinned marker** is a 30 px Lilac disc with `keep` before the game name. In the sidebar the row takes two lines (game block; then pills left and timer right).
  - **Players' chips**: 34 px (14 px initials) in the order put on, overlapping from the sixth; All is a pill on the row colour; fills deepened for 7:1 (`--pc-ov`). Won rows have none.
  - **Background**: light card (`data-theme="light"`); dark card (`data-theme="dark"` plus a 5 px outer ring in `--ov-outer` outside the black keyline); transparent (no plates on the card, rows or well; text white with a 7 px `#1A0F17` outline; pills, Faces and the running ring keep their fills).
  - **Opacity** applies to the card's plate only; below 100 % the name gets a 6 px halo in `--ov-card`.
- **Words** for the page are in the PR body.

### Part 10 · The Gauntlet (frames 25a–25j)

Kit classes: `chip--gauntlet`, `chip--run`, `shields` / `shield` (`is-lost`, `is-last`), `lives`, `lifepill`, `gnum` / `gtot`, `row--g`, `well--run`, `runline`, `mode` / `modes`, `stepper-n`, `tag-up`, `row--locked`, `ibtn--lock`, `grip--locked`, `chip--order`, `btn--heavy` with `hold`, `dlg-ic`, `rlist`, `reset-stamp`, `reset-note`, `runs` / `run` / `rtab` / `oc`, `reset-banner`, `reset-line`, `ov-gline` / `ov-chip` / `ov-lives`, `ov-reset`, `dc-post`. No new tokens: the chip uses the planned `--mode-gauntlet-disc` / `--mode-gauntlet-ink`; everything else is existing semantic tokens.

- **`gauntlet-chip`** (new): a 34 px chip (`local_fire_department`, “Gauntlet”) in the mode pair with a soft lip. Only on a Gauntlet: card, Shared View, Overlay, the Discord switch.
- **`run-chip`** (new): a clay chip button “Run N ›” (`history`, `chevron_right`), 44 px target on a phone; opens Runs. Accessible name “Run 4. Open Runs”.
- **`lives`** (new): up to 10 clay shields (22 px; 15 small, 28 large; a mask, `--shield-shape`) then the number “3 / 5 Lives” (display digits). Full: accent fill, accent-lip edge and lip. Lost: a sunken well with a control-lip edge, no lip. The last Life: the one shield in danger with danger-text edge, the number in danger text, and a “Last Life” tag (danger surface, 2 px danger ring). Above 10 Lives: one shield and the number. `role="img"`, name “3 of 5 Lives left”.
- **Card** (changed, Gauntlet only): under the name a line of the chip, the Run chip and `lives` (Shared) or “3 Lives · Per Challenge”; a `well--run` (“This Run”, 34 px digits) left of the Total Timer's well; Pause Winnie and … move under the two wells. Phone: the line wraps; this Run's time is a 44 px `runline` under the Total Timer.
- **Row** (changed, Gauntlet only): the Losses chip shows this Run's Losses with “9 in total” under it; the timer shows this Run's time with “Total 3:12:44” under it (`gnum`/`gtot`, 12.5 px body 700, muted); the timer column grows to 128 px. Per Challenge adds a `lifepill` before the Losses (≤ 5 Lives as small shields + “2 / 3”, above 5 one shield + number; last: danger, “Last Life”). The chip whose Loss would be the Reset gets a 3 px danger ring. Phone: a middle line with the Lives pill and “Total 3:12:44 · 9 losses”.
- **In order** (new states): `tag-up` “Up now” (accent sticker, −4°) on the playable row; locked rows: Start becomes `ibtn--lock` (sunken, lock), Won and Counter disabled, Losses dimmed, Face and text at 62 %, More stays; `grip--locked` (lock glyph) once the Run is played; a `chip--order` beside “Challenges” (“In order”, then Cocoa “Order locked until the Reset”).
- **`mode-picker`** (new): a `radiogroup` of two raised cards (mode disc, name, one-line rule), chosen with the running-ring outline and check badge; stacked in the 800 px dialog and on a phone.
- **`lives-stepper`** (new): − / field / + (44 px buttons, 76 px field in display digits); − disabled at 1 or at the floor, + at 99; typing allowed; error ring and the floor message under the row's text.
- **Game Mode settings card**: Lives (accent disc, `shield`), Lives are (`seg` Shared / Per Challenge under the text, with the line for the one picked), In order (switch). Track losses in a Gauntlet: on, disabled, “A Gauntlet always counts Losses: each one costs a Life.”
- **Switch-to-Standard dialog**: alert dialog, control-colour confirm with `flag`; two `rlist` panels, Goes / Stays, with this Winnie's numbers.
- **Last-Life dialog** (new): alert dialog 600 px; `dlg-ic` (cherry broken heart, danger ring), the Lives line, title, “This ends Run N and resets everything. This can't be undone.”, Resets / Stays panels, Cancel and `btn--heavy` “End Run N” (Cocoa fill, deeper lip, `restart_alt`) held for a second with a `hold` fill; “Hold for a second to confirm”. Phone: a sheet, confirm full width.
- **`reset-note`** (new): under the card after a Reset: `dlg-ic` with `restart_alt`, “Run 4 is over. Elden Ring took the last Life.”, what was reset, a Runs button and Dismiss; a 3 px Cocoa inner ring. Polite live region.
- **Runs** (new): dialog 820 px / full sheet. `run` cards newest first; the current one ringed (`run--now`, accent disc, “Now” chip, live length, Lives left). Ended: number disc, “Ended by {game} · {date}”, “2 / 4 won”, length; a chevron opens the `rtab` (Challenge, Time, Losses, How it ended with `oc--won` / `oc--ended` / `oc--open`). Empty state sentence. Read-only on the Shared View.
- **`reset-banner`** (new, Shared View): a Cocoa banner under the card for ~20 s (keyline in Broadcast), a ring that empties over the 20 s; then `reset-line` in the summary.
- **Overlay**: `ov-gline` under the header (chip, Run, `ov-lives` right-aligned; last Life in danger), all lengths × `--s`; Per Challenge rows get a Lives pill. `ov-reset`: a centred 760 px Cocoa card with a white ring and black keyline (fixed colours, either Background), title, the Challenge, the new Run's shields.
- **Discord**: a fifth `setting-list` row “A Run is reset” (Cocoa disc, `restart_alt`, Gauntlet chip), only for a Gauntlet; the Celebration's line changes for a Gauntlet; `dc-post` preview of the Reset post in Discord's dark look, cherry embed bar.

### Part 11 · Surprise me (frames 27a–27g)
- **Create Winnie modal** (changed): under the name and quota line, a second disclosure, **“Or let Winnies surprise you”** (`auto_awesome`, chevron, `aria-expanded`), built as Advanced settings and above it. Closed, one muted line: “Say how long you have, and Winnies picks Challenges from the Catalog.” Open, the Surprise panel grows in place. The body scrolls between the fixed header and footer: desktop up to 64 px from the window's top and bottom; on a phone the sheet rises to 40 px from the top and its footer pins as one row (Cancel ghost, Create Winnie Pink filling the rest), lifting with a shadow while there is more below. Kit: `modal`, `modal-head`, `modal-body`, `modal-foot(--lift)`, `disclose`.
- **`sx` Surprise panel** (new): a white raised card (surface-raised, 2 px border, lip) inside the modal: “How long do you have?”, the stepper, the quick picks; “Genres · optional” with its toggles and help line; **Surprise me** (Lilac `btn--pinned btn--md`, `casino`; full width on a phone); then the drawn list or a notice.
- **`stepper`** (new): − and + round clay buttons (44 px) around a 92 × 52 px well showing the hours in the display face and the unit (“h”, „Std.“). The well is a `spinbutton` (1–24, typing a whole number, arrows step by 1, Page Up/Down by 5); − is off at 1, + at 24.
- **Quick picks** (`seg seg--picks`, kit `segmented`): An evening 3 h, An afternoon 5 h, A day 10 h, A marathon 24 h as a `radiogroup`, 52 px, the name over its hours; desktop one row, phone a 2 × 2 grid (`seg--grid`). Picking one sets the stepper; hours matching no pick leave none on.
- **`gtog` Genre toggle** (new): a 38 px clay pill (44 px on a phone, `gtog--44`) with a 2 px border; `aria-pressed="true"` turns it Sky (`--color-ready`, as a switch that is on) with a leading check. Wraps freely; 19 in the spec's order. Help line: “None picked: a mix of everything.” / “Only from the Genres you picked.”
- **`sx-head`** (new): “for about 10 h” (display 20) and **Reroll all** (control button, `casino`) at its right. While the list scrolls past, it sticks under the modal's header (`sx-head--stuck`, a shadow under it).
- **`sx-row` drawn Challenge** (new): a 64 px min pill row (surface, 2 px border, lip): game in display 17 (16 on a phone), two lines then ellipsis, full name as tooltip; the Win Condition under it in one line; reroll (`casino`, clay `ibtn`) and remove (`close`, ghost muted `ibtn`), both 44 px, named “Reroll, {game}, {Win Condition}” / “Remove, {game}, {Win Condition}” (without the Win Condition when it has none). No number, time, count or person. States: `is-rolling` (sunk into a well, text at 40 %, die turning, both buttons off, `aria-busy`), `is-new` (the change highlight's gold ring, fading), `is-leaving` (remove). The rows are not editable.
- **`sx-note`** (new): a sunken note with `info`: “That's all the Catalog has for this so far.” under the list; `role="status"`.
- **`sx-empty`** (new): no list; snoozing Winniebert (92 px), “Nothing in the Catalog fits this yet” (display 18) and “Try more hours or other Genres.”; `role="status"`.
- **Name field** (changed): once a list is drawn, its placeholder shows the default name, “Surprise · 10 h” / „Überraschung · 10 Std.“.
- **Hover and pressed** for the new clay pieces follow the kit's buttons: hover lifts 1 px and lightens, pressed sinks onto the lip; disabled is 45 % without lip. Focus: today's ring (28 replaces it everywhere once picked).
- **Words** are in the PR body.

### Part 12 · Focus ring (frames 28a–28c)
- **The ring** is one piece for every focusable control: drawn outside the flow (a pseudo-element or a box-shadow stack, never a border or margin), so focus never moves anything. For A, B, C and E it follows the control's whole shape with the lip: same gap at top, sides and bottom. Pills keep a pill ring; round icon buttons get a ring round the circle and its lip; menu items a ring at their 20 px radius + offset.
- **What it needs from each control**: its lip depth (`--fl`), its radius, and for B its colour family (neutral, Bubblegum, Won). Controls with `overflow: hidden` (buttons, fields) have to let the ring out.
- **D Lift** reuses the hover lift (`--lift-hover`) with the lip grown to match, plus a 3 px ring inset 3 px.
- Candidates and values: `02-tokens.md`; contrast: `07-accessibility.md`.


### Part 13 · The Briefing (frames 31a–31f)
- **`briefing-card`** (new, Shared View): directly under the Winnie's head, above “Challenges”, as wide as the summary. It wears the Broadcast keyline (`--shadow-raised-shared`) like the summary, so it reads as part of the page's head, not as a row's Note.
  - Head: a 44 px Sky badge (`--color-ready`, its lip `--color-ready-lip`, `assignment` filled), the title “Briefing” (22 px display; 20 px on a phone), and the toggle pill (40 px, control colours, display 15 px, chevron). The whole head is one `<button aria-expanded aria-controls>`; the pill is only its look.
  - Body: 16 px (15.5 on a phone), weight 600, line height 1.6, `white-space: pre-wrap`, `overflow-wrap: anywhere`. Desktop indents it to the title (56 px) and stops at 72 characters a line; a phone runs it full width. Padding 16/16/22/20 (phone 12/12/18/14), radius 30.
  - Links: `--color-link`, weight 800, a 2 px underline 3 px below, and `open_in_new` (16 px) after the address. `target="_blank" rel="noopener noreferrer"`; the accessible name adds “(opens in a new tab)” / „(öffnet in neuem Tab)“.
  - Folded: the head alone, one line; the pill says Read.
  - No Briefing: nothing renders.
  - Distinct from the Note on purpose: the Note is Butter, `sticky_note_2`, a white bubble inside its row; the Briefing is Sky, `assignment`, a page-level card.
- **`briefing-panel`** (new, Workspace): the same head and body inside the Winnie summary, across its full width (`grid-column: 1 / -1`) under the Total Timer and its buttons; on a phone under Start Winnie. `--color-surface-raised` with a 4 px `--color-border` lip, radius 30. Beside the head a 44 px ghost pencil, “Edit Briefing”, opens the dialog.
- **The fold** (both): open while the Winnie is Not started, folded once started. A person's own open or fold wins until reload and is not stored.
- **Winnie menu**: Add Briefing (`assignment_add`) or Edit Briefing (`assignment`) right after Rename, in every Winnie state.
- **`briefing-dialog`** (new, on the kit's modal; a sheet on a phone): the 52 px Sky badge (44 on a phone), the title (Add Briefing / Edit Briefing), one muted line under it, ×; then the field: label “Briefing” and the count “n / 1000” always on one line above it; a textarea radius 22, at least 220 px, growing to 60 % of the viewport and then scrolling; one hint under it, and on Edit a second one about emptying. Cancel and Save (primary, `check`). Past 1000 the count turns `--color-danger-text`, Save is refused with the field's error. On a phone with the keyboard open the sheet grows to the top and Cancel and Save ride on the keyboard (06b-phone's rule); Return makes a new line.
- **Copy dialogs**: “Comes with you” gains a last line when there is a Briefing: `assignment`, “Briefing”, “The Briefing comes along.”
- **Change highlight**: B01 on the card (`.ring-gold`), with the chip in `.ring-chip` (gold, `sync`) on its top edge at the right. Kit: `.ring-chip` is new and fits any highlighted card.

### Part 14 · The give-up moment and Glum (frames 32a–32d)
- **Glum** (new Mood): what Winniebert and every Face of a Given up Winnie show, Won and never-started Challenges included, where Snooze is shown today (`faceMood`, `winniebertMood` in `shared/utils/mood.ts`). Picking up again makes the Winnie Paused, and Paused shows Snooze.
- **`face-disc`, Glum**: Mist 300 disc, Mist 600 lip (proposed tokens `--color-glum: var(--p-mist-300)`, `--color-glum-lip: var(--p-mist-600)`, the same in light and dark). `faceDiscColours` gains `glum`. Kit: `.face--glum`.
- **The face layer** `glum.svg`: worried brows (inner ends up), heavy lids looking down with a low glint, a small soft frown, the blush at .35, and one tear under the left eye. The tear is an accent with class `tear` (`face.ts`'s `ACCENT_LOOP` gains `tear` → the new `well` loop, 04).
- **Winniebert, Glum**: the Snooze body cooled to a lilac grey (gradient #FFFFFF → #EFE8F5 → #CFC0DE, lip #DCC3DA, shadow rgba(120,90,130,.4)), the Glum face, no headband, no zzz. `winniebertLook` gains `glum` with that tint.
- **The moment** belongs to Winniebert (`UiWinniebert` gains `sigh()`, beside `cheer()` and `celebrate()`) and to each visible Face; the sigh puffs are three Mist circles in the surface's particle layer. Timing in 04, Part 14.
- **Not an error**: no Cherry, no shake, no `error` or `warning` icon anywhere in the moment or the Mood.

### Part 15 · The Minimal Look (frames 26a–26j)
Every piece is Kawaii's piece with Minimal's tokens; the kit's "Minimal" block (`frames/kit/winnies-kit.css`, all under `[data-look="minimal"]`) holds what tokens alone can't change. Functions, order and targets are the same in both Looks.
- **Material rule:** no lip anywhere. A raised piece is a 1 px line plus a small drop (`--shadow-raised`); a control's edge is `--color-control-lip`, a container's `--color-border`. Pressed is a darker fill, never a sink. Containers 16–20 px radius; buttons, chips, switches and icon buttons keep pills and circles.
- **`wm-min`, the wordmark:** “winnies” set in Lexend 600, upright, ink colour, no wave (26 px desktop, 21 px phone). Kawaii's SVG wordmark is not used in Minimal.
- **`smark`, the state mark:** takes the Face's slot in rows, the summary and Profile cards. A 24 px glyph only where a state needs one: `timer` (Running, `--color-running-text`) and `check_circle` (Won, `--color-won-text`); otherwise the slot is empty and the row keeps its width. No Faces and no Winniebert anywhere in Minimal.
- **Rows:** Running row is a 2 px ring in `--color-running-ring` on `--color-running-surface`; Won row is `--color-won-surface` with its 1 px `--color-won-surface-lip` line, a green timer and the disabled play button (as on 00). Pinned keeps its tab (`tape`), upright, Lilac, with `push_pin`. Dragging: `.row--lifted` (a control-lip line and a deeper drop, no tilt) and `.slot` (2 px dashed focus colour).
- **`chip--won`, `chip--pinned`:** state pills in the accent fill with `--color-on-accent`; every pill keeps its icon and word.
- **`done`, the Complete card:** replaces the Complete banner and the WON! stamp. A Butter-surface card with a 1 px Complete line, a 52 px Butter disc with `emoji_events`, the title and line Kawaii's banner already has, and the same actions. Phone: `done--phone`, stacked.
- **`empty`:** the no-Winnies and no-Challenges states, a 44 px muted icon in a sunken circle instead of Winniebert.
- **`gone`:** the Shared View's and the Overlay's Gone card: dashed `--color-gone-border`, `link_off`, no Face.
- **`cog`, the Look control:** in the cog menu (and its phone sheet) a radio group “Look” right under Theme: Kawaii and Minimal, each with a tiny picture (`look-mini--kawaii`, `look-mini--minimal`) and its word. The order is Theme, Look, Reduce motion, Language. On the Landing the control stays and a `cog-note` under it says the Landing stays Kawaii.
- **Overlay settings:** a group “Look” first on the page (Kawaii, the default and the Reset value, or Minimal). While Minimal, the Faces, Winniebert and Confetti switches are hidden, not disabled, with one line that the choices are kept for Kawaii.
- **Overlay pieces:** card with a 2 px keyline and no lip (dark: the 3 px outer ring of 29b stays); rows 12 px radius with a 1 px line; no glow on the running ring. `ov-smark` (28 px disc, `timer` on the running ring, `check` on Won) stands in the Face's place before the game. Complete: `ov-prog--done` says Complete! and `ov-done` is one line under the name. Won: the row turns green, `is-just-won` adds a 3 px green ring for 2.2 s. Gone: the `ov-done` card in the Gone colours.
- **Profile filters and cards:** `fchip` (filter chips, pressed = ink fill) and `wcard` (Winnie card with `smark`, name, meta).

### Part 16 · The compact Gauntlet card (frames 33a–33c)
- **`well--g`** on `well well--total` (`well--total-phone` on a phone): a column, this Run's time as `timer--total` (66 px; 50 px on a phone, line-height 1) in the Total Timer's ink and running colour, then `gtot gtot--card` “Total {time}” (`workspace.row.timeTotal`, 14 px, muted) under it. The well keeps 100 px (84 px). Screen readers: two timers, “This Run” and “Total Timer”. It replaces 25c's `well--run` beside the Total Timer and the phone's `runline`.
- **Card layout:** the Standard card's columns (Winniebert · name, Gauntlet line, progress · the well over Start / Pause Winnie and the menu), bottom edges shared. On a phone the Gauntlet chip and the Run chip sit beside Winniebert under the name, and the Lives take one line under that block.
