# 07 · Accessibility

Targets (from the brief, final): WCAG 2.2 AA for all text and controls. **Stricter** for timers, the Overlay and focus rings: timers and all Overlay text ≥ 7:1 (AAA), focus ring ≥ 4.5:1 against every surface it can sit on, control boundaries ≥ 3:1. Decoration and motion never carry meaning alone.

## Contrast (computed from `app/assets/css/winnies-tokens.css`)
Ratios are WCAG 2.x relative-luminance ratios, foreground / background hex shown. All pairs pass.

| Foreground on background | Use | Target | Light | Dark |
|---|---|---|---|---|
| `color-text` on `color-surface` | Body text on cards | 4.5 | **11.82** pass (#4A2B3A / #FFF8FB) | **13.21** pass (#FFEEF5 / #352230) |
| `color-text` on `color-page` | Body text on page | 4.5 | **10.28** pass (#4A2B3A / #FFE3EC) | **15.67** pass (#FFEEF5 / #231520) |
| `color-text` on `color-surface-sunken` | Text in wells / inputs | 4.5 | **10.28** pass (#4A2B3A / #FFE3EC) | **15.00** pass (#FFEEF5 / #2A1823) |
| `color-text` on `color-surface-raised` | Menus, toasts, popovers | 4.5 | **12.37** pass (#4A2B3A / #FFFFFF) | **9.88** pass (#FFEEF5 / #4A3644) |
| `color-text-muted` on `color-surface` | Secondary text on cards | 4.5 | **6.05** pass (#7A5566 / #FFF8FB) | **7.06** pass (#CFA9BB / #352230) |
| `color-text-muted` on `color-page` | Secondary text on page | 4.5 | **5.26** pass (#7A5566 / #FFE3EC) | **8.37** pass (#CFA9BB / #231520) |
| `color-text-muted` on `color-surface-sunken` | Placeholder, counter target | 4.5 | **5.26** pass (#7A5566 / #FFE3EC) | **8.02** pass (#CFA9BB / #2A1823) |
| `color-text-muted` on `color-surface-raised` | Menu meta, toast secondary | 4.5 | **6.33** pass (#7A5566 / #FFFFFF) | **5.28** pass (#CFA9BB / #4A3644) |
| `color-text-accent` on `color-surface` | Links, accent text on cards | 4.5 | **6.44** pass (#B0175A / #FFF8FB) | **8.88** pass (#FFB3D2 / #352230) |
| `color-text-accent` on `color-page` | Links on page | 4.5 | **5.60** pass (#B0175A / #FFE3EC) | **10.53** pass (#FFB3D2 / #231520) |
| `color-running-text` on `color-running-surface` | Running row timer (AAA rule) | 7 | **7.56** pass (#80103F / #FFD2E5) | **8.01** pass (#FFB3D2 / #4A2238) |
| `color-running-text` on `color-surface-sunken` | Running Total Timer in its well (AAA rule) | 7 | **8.46** pass (#80103F / #FFE3EC) | **10.08** pass (#FFB3D2 / #2A1823) |
| `color-won-text` on `color-won-surface` | Won row timer (AAA rule) | 7 | **7.78** pass (#1F5233 / #D6F5E0) | **9.32** pass (#A8EFC2 / #1E3A2A) |
| `color-won-text` on `color-surface-sunken` | Complete Total Timer (AAA rule) | 7 | **7.54** pass (#1F5233 / #FFE3EC) | **12.60** pass (#A8EFC2 / #2A1823) |
| `color-text` on `color-running-surface` | Game name on running row | 7 | **9.19** pass (#4A2B3A / #FFD2E5) | **11.92** pass (#FFEEF5 / #4A2238) |
| `color-text` on `color-won-surface` | Game name on Won row | 7 | **10.60** pass (#4A2B3A / #D6F5E0) | **11.10** pass (#FFEEF5 / #1E3A2A) |
| `color-text` on `color-surface-sunken` | Paused Total Timer (AAA rule) | 7 | **10.28** pass (#4A2B3A / #FFE3EC) | **15.00** pass (#FFEEF5 / #2A1823) |
| `color-text` on `color-surface` | Overlay text on card (AAA rule) | 7 | **11.82** pass (#4A2B3A / #FFF8FB) | **13.21** pass (#FFEEF5 / #352230) |
| `color-pinned-text` on `color-surface` | Pinned glyph + word | 4.5 | **6.11** pass (#6A44C9 / #FFF8FB) | **8.36** pass (#CDB8FF / #352230) |
| `color-danger-text` on `color-danger-surface` | Error toast / message | 4.5 | **6.28** pass (#A3123F / #FFE0E6) | **6.96** pass (#FF8FB8 / #4A1426) |
| `color-danger-text` on `color-surface` | Field error message | 4.5 | **7.39** pass (#A3123F / #FFF8FB) | **6.94** pass (#FF8FB8 / #352230) |
| `color-gone-text` on `color-gone-surface` | Gone state | 4.5 | **5.84** pass (#66575F / #F3ECF0) | **6.84** pass (#BBA9B3 / #2C2329) |
| `color-offline-text` on `color-offline-surface` | Offline banner | 4.5 | **5.44** pass (#7A5566 / #F3ECF0) | **7.28** pass (#CFA9BB / #2C2329) |
| `color-text` on `color-complete-surface` | Complete area | 4.5 | **11.23** pass (#4A2B3A / #FFF4CC) | **11.63** pass (#FFEEF5 / #3A3018) |
| `color-on-accent` on `color-accent` | Primary button, Running pill | 4.5 | **4.79** pass (#4A2B3A / #FF6FAE) | **4.79** pass (#4A2B3A / #FF6FAE) |
| `color-on-accent` on `color-won` | Won toggle, Won pill | 4.5 | **8.27** pass (#4A2B3A / #9BE3B4) | **8.27** pass (#4A2B3A / #9BE3B4) |
| `color-on-accent` on `color-pinned` | Pinned pill, avatar | 4.5 | **7.01** pass (#4A2B3A / #CDB8FF) | **7.01** pass (#4A2B3A / #CDB8FF) |
| `color-on-accent` on `color-complete` | Complete banner | 4.5 | **10.67** pass (#4A2B3A / #FFEFA1) | **10.67** pass (#4A2B3A / #FFEFA1) |
| `color-on-accent` on `color-ready` | Info toast icon, untouched | 4.5 | **8.57** pass (#4A2B3A / #A8DEFF) | **8.57** pass (#4A2B3A / #A8DEFF) |
| `color-on-accent` on `color-highlight-gold` | Overshoot sticker | 4.5 | **7.68** pass (#4A2B3A / #FFC23D) | **7.68** pass (#4A2B3A / #FFC23D) |
| `tooltip-text` on `tooltip-bg` | Tooltip | 4.5 | **11.82** pass (#FFF8FB / #4A2B3A) | **11.82** pass (#4A2B3A / #FFF8FB) |
| `color-control-lip` on `color-surface` | Control boundary (lip) on card · non-text | 3 | **3.66** pass (#B86A8E / #FFF8FB) | **3.92** pass (#A07890 / #352230) |
| `color-control-lip` on `color-page` | Control boundary on page · non-text | 3 | **3.18** pass (#B86A8E / #FFE3EC) | **4.65** pass (#A07890 / #231520) |
| `color-running-ring` on `color-surface` | Running ring on card · non-text | 3 | **3.85** pass (#D9478A / #FFF8FB) | **5.72** pass (#FF6FAE / #352230) |
| `color-running-ring` on `color-page` | Running ring on page · non-text | 3 | **3.34** pass (#D9478A / #FFE3EC) | **6.78** pass (#FF6FAE / #231520) |
| `color-focus` on `color-page` | Focus ring on page (stricter rule) | 4.5 | **5.32** pass (#6A44C9 / #FFE3EC) | **9.92** pass (#CDB8FF / #231520) |
| `color-focus` on `color-surface` | Focus ring on card (stricter rule) | 4.5 | **6.11** pass (#6A44C9 / #FFF8FB) | **8.36** pass (#CDB8FF / #352230) |
| `color-focus` on `color-surface-sunken` | Focus ring on wells | 4.5 | **5.32** pass (#6A44C9 / #FFE3EC) | **9.49** pass (#CDB8FF / #2A1823) |
| `color-focus` on `color-running-surface` | Focus ring on running row | 4.5 | **4.75** pass (#6A44C9 / #FFD2E5) | **7.54** pass (#CDB8FF / #4A2238) |
| `color-focus` on `color-won-surface` | Focus ring on Won row | 4.5 | **5.48** pass (#6A44C9 / #D6F5E0) | **7.02** pass (#CDB8FF / #1E3A2A) |


| Player | Fill | Ink | Ratio |
|---|---|---|---|
| P1 blue | #4568EA | #FFFFFF | **4.75** |
| P2 orange | #BD5401 | #FFFFFF | **4.74** |
| P3 green | #026C2F | #FFFFFF | **6.59** |
| P4 violet | #8037BD | #FFFFFF | **6.56** |
| P5 red | #B81924 | #FFFFFF | **6.56** |
| P6 teal | #09817C | #FFFFFF | **4.73** |
| P7 ochre | #926E07 | #FFFFFF | **4.71** |
| P8 plum | #904079 | #FFFFFF | **6.57** |
| P9 azure | #09749C | #FFFFFF | **5.26** |
| P10 olive | #646706 | #FFFFFF | **6.03** |
| P11 brown | #7E4312 | #FFFFFF | **7.78** |
| P12 slate | #4B516F | #FFFFFF | **7.76** |


Notes:
- Accents always take Cocoa ink (`--color-on-accent`), in both modes. Never white text on pastel.
- Muted text is only used ≥ 13px/800 or ≥ 15px/500.
- Disabled controls (opacity .45) are exempt from contrast per WCAG, but every disabled control that needs explaining uses `aria-disabled` + a visible reason instead (add row at 50, Twitch “Soon”, locked event switches).
- **Overlay over gameplay:** the card is opaque, so all text pairs above apply. The light card (default) separates from any footage: Cocoa keyline vs white footage 12.4:1, Milk card vs black footage 20.07:1. **Dark card caveat:** on very dark footage the Night card (#352230) vs black is only 1.42:1, and the black keyline doesn’t help. Content still reads (AAA text), but the card edge doesn’t. Proposed fix (not in the prototypes): in dark, add an outer 2px ring in `--color-control-lip` (#A07890, 5.58:1 on black). See Q7.
- Players: always colour + initials, the full name as accessible name and (desktop) tooltip; a 2 px ring (`--color-player-ring`) gives the chip its edge in dark (30a). Over gameplay (Overlay, #687) a 3px surface ring + 1px keyline.

## Focus ring: Halo (#696, #697 · frames 28a–28c)
The rule: at least 4.5:1 against every surface the ring can sit on, light and dark; no layout shift; never reads as selected or running. Ratios computed as above; the lowest figure is in bold.

| Ring | Theme | Colour | Page | Card | Sunken well | Running row | Won row | Menu (raised) | Lowest |
|---|---|---|---|---|---|---|---|---|---|
| Halo (`--focus-ring`) | light | #4A2B3A | 10.28 | 11.82 | 10.28 | 9.19 | 10.60 | 12.37 | **9.19** |
| Halo (`--focus-ring`) | dark | #FFEEF5 | 15.67 | 13.21 | 15.00 | 11.92 | 11.10 | 9.88 | **9.88** |

Ring on its halo (`--focus-halo`), which fills the gap whatever is behind it: light 12.37 (#4A2B3A / #FFFFFF), dark 17.39 (#FFEEF5 / #140A11).

Notes: Cocoa / Night ink everywhere, far from the running Bubblegum and the Lilac Pinned colour. The ring is drawn outside the flow (an `::after`, or the outline with the halo as a shadow), so focus moves nothing; in a forced-colors mode the halo goes and the ring stays.

## Contrast · Minimal (#716 · frames 26a–26j)
Computed as above from the 26 pages' `minimal-tokens` block. All pairs pass.

| Foreground on background | Target | Light | Dark |
|---|---|---|---|
| `color-text` on surface / page / sunken / raised | 4.5 | **16.93 / 15.54 / 14.62 / 16.93** | **14.17 / 15.36 / 15.88 / 12.56** |
| `color-text-muted` on surface / page / sunken / raised | 4.5 | **6.68 / 6.13 / 5.77 / 6.68** | **6.91 / 7.49 / 7.74 / 6.12** |
| `color-text-muted` on running / Won surface | 4.5 | **5.96 / 6.02** | **6.07 / 6.08** |
| `color-text-accent` (links) on surface / page | 4.5 | **7.08 / 6.49** (#9C2F5A) | **8.72 / 9.45** (#EFA6C0) |
| `color-running-text` on running surface (AAA rule) | 7 | **8.74** | **9.12** |
| `color-won-text` on Won surface (AAA rule) | 7 | **7.79** | **9.69** |
| `color-text` on running / Won / Complete surface | 7 | **15.11 / 15.25 / 15.41** | **12.45 / 12.48 / 12.37** |
| `color-pinned-text` on surface | 4.5 | **6.82** | **9.72** |
| `color-danger-text` on danger surface / surface | 4.5 | **7.09 / 8.05** | **7.91 / 8.64** |
| `color-gone-text` on gone surface | 4.5 | **6.11** | **7.07** |
| `color-on-accent` (#1F1C1B) on accent / Won / Pinned / Complete / Ready / gold / Glum | 4.5 | **8.38 / 10.36 / 9.78 / 12.07 / 10.49 / 7.81 / 11.51** | same (accents don't change) |
| `color-control-lip` (control edge) on surface / page | 3 | **3.63 / 3.33** | **3.61 / 3.91** |
| `color-running-ring` on surface / page | 3 | **5.06 / 4.65** | **8.33 / 9.03** |
| `color-gone-border` on gone surface | 3 | **3.22** | **4.32** |
| `color-danger` (ring, icon) on surface | 3 | **5.72** | **4.72** |
| `focus-ring` (Halo) on surface / page | 4.5 | **16.93 / 15.54** | **14.17 / 15.36** |
| `color-focus` (drop slot) on page / running / Won | 3 | **6.26 / 6.09 / 6.14** | **9.01 / 7.30 / 7.32** |

**Overlay, Winnies palette in Minimal** (text ≥ 7):

| Pair | Light card | Dark card |
|---|---|---|
| `ov-ink` on card / row | **16.93 / 16.93** | **15.07 / 13.35** |
| `ov-soft` on card / row / running row | **9.45 / 9.45 / 8.44** | **11.11 / 9.84 / 9.76** |
| `ov-run-ink` on `ov-run` | **9.75** | **10.53** |
| `ov-prog-ink` on `ov-prog` | **10.36** | **10.36** |
| `ov-accent-ink` on `ov-accent` (icons in `ov-smark`, `ov-disc`; no text) | **5.06** (3 for graphics) | **8.38** |
| Card edge over footage | keyline #1F1C1B vs white footage **16.93** | outer ring #7A736E vs black footage **4.50** |

The other palettes and an own accent keep 29d's rule and figures. Notes: accents are never text colours on light surfaces (the accent fills reach 1.4–2.0 against white); they are fills with `--color-on-accent` on them, and every state also has its icon and word (`smark`, pills), so Minimal never tells a state by colour alone. Phone targets stay 44 px.

## Non-colour cues (every state has a shape/icon/word)
Idle: raised pill, Ready/Snooze face, `play_arrow`, word “Idle” for screen readers · Running: pink ring + `timer` badge + Running pill + pink timer · Won: Matcha, `check_circle`, filled check, ★ sticker, sorted last, word “Won” · Pinned: tape + `push_pin` + sorted first + “Pinned” · Complete: Butter banner, `emoji_events`, “Complete” · Gone: dashed outline, no lip, `link_off` · Error: Cherry ring + `error` + message · Offline: `cloud_off` + freshness line · Loading: spinner + `aria-busy` + “Loading…”.

## Motion and timing
- `prefers-reduced-motion` **and** an in-app toggle (`data-motion="reduce"`) turn all animation off; every moment lands on a readable end state (04 · reduced column).
- Anything that moves for more than 5 s has a pause: the Landing demo has an Autoplay switch and the video has Pause (WCAG 2.2.2). The Overlay is exempt (not interactive; it is the content being broadcast), but the Owner can choose Calm.
- No flashes faster than 3 per second (2.3.1). The Timeboxed vignette pulses once per second at most.
- Toasts: success 4 s, info 5 s, both pause on hover/focus; errors are sticky. Nothing important exists only in a timed toast (Undo also lives in the row menu / Ctrl+Z proposal).

## Screen readers
- Timers: `role="timer"` with a static label (“Total Timer”, “Challenge Timer, {game}”); digits `aria-hidden`; a visually hidden copy updates once per minute and on start/pause so readers aren’t told every second.
- Live regions (one polite region per page): Won and Complete (“Elden Ring Won. 4 / 8 won.”), Winnie paused/started, copy results, keyboard reorder steps (“Super Mario 64 picked up. Position 2 of 8.” … “Dropped at position 3.”), Shared View state changes (Reconnecting / Back live, not the seconds counter).
- Icon-only buttons have `aria-label` + tooltip. Decorative icons, faces, Winniebert (except when it is a button), confetti, sparkles and the backdrop are `aria-hidden`.
- Win toggle: `role="switch"` + `aria-checked`. Menus: `role="menu"` + `menuitem` (share menu is `role="dialog"` because it contains inputs/links). Modals: `role="dialog" aria-modal="true" aria-labelledby`.
- Wordmark: `aria-label="winnies"`; the nav wordmark link: “winnies, go to your Workspace”.
- `lang` on `<html>` follows the language setting (en / de).

## Focus order · Workspace (`/`, signed in)
Skip link first (“Skip to Challenges”, proposal), then document order:
1. **Nav:** wordmark link → Switch Winnie (opens picker) → Report an issue → Create Winnie → Share (opens share menu) → Account (opens account menu).
2. **Winnie summary:** Winnie title (button; Enter = rename, also double-click) → Start/Pause Winnie → More Winnie options.
   *(Complete: Share the win → Run it again replace Start/Pause.)*
3. **Add row:** Game → Win Condition → counter switch → Target (when on) → Add Challenge. At 50: inputs skipped (`aria-disabled` stays focusable only for the explanation link “start a new Winnie”).
4. **Challenge list,** top to bottom in sorted order (Pinned, open, Won). Per row: drag handle (6a keyboard reorder) → game name (click-to-edit button) → Decrease → count (input) → Increase → Start/Pause → Mark Won → More options for {game}. Rows are `<li>`; Tab moves between controls, not rows.
5. **Footer:** Imprint → Privacy Policy → Changelog → GitHub.
6. **Toasts** are not in the tab sequence until they contain an action; sticky error toasts with an action receive focus only if triggered by the user’s own action (e.g. failed save after pressing Save). F6 (proposal) cycles nav → main → toasts.

Rules: after adding a Challenge focus stays in the Game input (cleared) for fast entry · after deleting a row focus moves to the next row’s More button (or the previous, or the add row) · after Won travel focus follows the row to its new position · after reordering by keyboard focus stays on the grip · menus return focus to their trigger on close.

## Focus order · Menus
Open with Enter/Space/ArrowDown on the trigger; focus goes to the current or first item. ArrowUp/Down move (wrap), Home/End jump, type-ahead by first letter, Enter/Space activate, Esc closes and returns focus to the trigger, Tab closes and moves on. Share menu (dialog): Shared View Copy → Open in a new tab → Overlay Copy → Open in a new tab; Esc closes. Account menu: theme radiogroup uses arrow keys within the group.

## Focus order · Modals
- **Create Winnie:** focus lands in “Winnie name” → Cancel → Create Winnie (→ close ✕ if shown). Enter in the field submits, Esc cancels. Trap focus; return focus to the Create Winnie trigger on close. Quota state: focus lands on “Got it”. Busy: field + buttons `disabled`, focus stays on the primary (`aria-busy`), Esc ignored.
- **Delete Winnie:** focus lands on **Cancel** (the safe action) → Delete Winnie. Esc = Cancel. Busy: everything locked, Esc ignored. Error: message is announced (`role="alert"`), primary becomes Try again and receives focus. After a successful delete, focus goes to the Winnie picker trigger.
- **Delete Challenge:** same as Delete Winnie.
- Scrim click = Cancel except while busy. Background gets `inert`.

## Keyboard shortcuts (proposals, not in prototypes)
Space on a focused row = start/pause · W = Mark Won · P = Pin · N = focus Game input. Only when focus is inside the list, never while typing.
