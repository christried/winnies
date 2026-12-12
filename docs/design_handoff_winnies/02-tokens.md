# 02 · Tokens

The single source of truth is the app's own file, **`app/assets/css/winnies-tokens.css`**. Its Tailwind registrations are in `app/assets/css/main.css`. Design pages load a byte-for-byte copy, `frames/phone/winnies-tokens.css`; when the app's file changes, copy it there (and into the Claude artifact) in the same PR.

## Layers
| Layer | Prefix | Rule |
|---|---|---|
| 1 Primitives | `--p-*` | Raw hex, font stacks, sizes. **Never referenced by components.** |
| 2 Semantic | `--color-*`, `--space-*`, `--radius-*`, `--border-*`, `--lip-*`, `--text-*`, `--leading-*`, `--font-*`, `--icon-*`, `--timer-*`, `--shadow-*`, `--dur-*`, `--ease-*`, `--spring-*`, `--stagger-*`, `--z-*`, `--texture-*`, `--fatigue-*`, `--player-*`, `--confetti-*`, `--mode-*` | Shared block on `:root`; colours in a light block (`:root, [data-theme="light"]`) and a dark block (`[data-theme="dark"]`). |
| 3 Component | `--btn-*`, `--input-*`, `--row-*`, `--face-*`, `--winniebert-*`, `--toggle-size`, `--card-*`, `--nav-*`, `--overlay-*`, `--wordmark-*`, `--tooltip-*`, `--toast-w`, `--grain`, `--fingerprint`, `--ambient-motion`, `--hover-lift` | Sizes and switches per component. |
| 4 Dialects & modes | `[data-dialect="broadcast"]`, `[data-dialect="showcase"]`, `[data-motion-preset="calm"]`, reduced motion | Override layer 2/3 values only. Workspace = the defaults. |

Components read **only layers 2 and 3**.

## Switching
- **Theme:** `<html data-theme="light|dark">`. “Match system” (the UI label for System) = JS reads `matchMedia('(prefers-color-scheme: dark)')`, writes `data-theme`, and listens for changes. The choice (`light|dark|system`) is stored per user (server, with a cookie so SSR renders the right theme with no flash).
- **Dialect:** set on the surface root. Workspace pages: none (or `workspace`). Shared View + Overlay: `data-dialect="broadcast"`. Landing + Changelog: `data-dialect="showcase"`.
- **Reduced motion:** the OS media query is handled inside the token file. The in-app preference writes `<html data-motion="reduce">`.
- **Overlay Calm preset:** `data-motion-preset="calm"` on the Overlay root (Owner setting, Overlay settings in 2.0).
- Composite tokens (`--shadow-*`, `--backdrop-dots`) are declared inside the theme blocks, so set `data-theme` on `<html>` (where the blocks match), not on a nested element.

## Tailwind v4 usage
The Tailwind entry does three things:
1. Imports `winnies-tokens.css` **unlayered**. Unlayered CSS beats Tailwind’s `@layer theme`, so runtime values (theme, dialect, reduced motion) always win.
2. `@theme inline { --color-surface: var(--color-surface); … }` registers utility names (`bg-surface`, `text-text-muted`, `rounded-2xl`, `shadow-raised`, `ease-spring`, `font-display`, `text-xl`). The registrations point at the same names, so utilities read the live variable. (If your Tailwind build warns about a self-reference, keep the registrations and move them to a separate file imported **before** the token file; the cascade result is the same.)
3. Removes Tailwind’s default colour palette (`--color-*: initial`) and sets `--spacing: 4px`, so `p-3` = `--space-3` = 12px, `gap-3.5` = 14px.

Custom variants: `dark:`, `broadcast:`, `showcase:`, `reduced:` (all attribute-based).

Things that stay plain CSS (no utilities): multi-layer shadows with lips on stateful elements, textures (`--grain`, `--fingerprint`, `--texture-*`), `--backdrop-dots`, durations (use `duration-(--dur-hover)` arbitrary syntax or the motion composable).

## Skins (future)
A skin = a new pair of layer-1 + layer-2 blocks, e.g. `[data-skin="arcade"][data-theme="light"] { … }`. Rules:
- Keep every semantic name; change only values.
- Accents (`--color-accent / won / pinned / complete / ready`) must keep ≥ 4.5:1 with `--color-on-accent`.
- Run the contrast table in `07-accessibility.md` against the new values.
- Layers 3 and 4 never change per skin.

## Token reference (quick)
- **Spacing** (`--space-*`): 0-5 2 · 1 4 · 1-5 6 · 2 8 · 2-5 10 · 3 12 · 3-5 14 · 4 16 · 4-5 18 · 5 20 · 5-5 22 · 6 24 · 7 28 · 7-5 30 · 9 36 · 10 40 · 12 48 · 14 56 · 16 64 · 20 80 (px).
- **Radius**: xs 10 · sm 14 · md 20 · lg 24 · xl 30 · 2xl 38 · 3xl 48 · 4xl 52 · pill 999 · round 50% · mochi `50% 50% 44% 44% / 62% 62% 38% 38%`. Nothing has a sharp corner.
- **Type**: display = Mochiy Pop One (display, game names, buttons, **all digits**); body = M PLUS Rounded 1c 500/700/800. Sizes 2xs 11 · xs 13 · sm 15 · md 16 · base 17 · lg 18 · xl 21 · 2xl 22 · 3xl 24 · 4xl 34 · 5xl 44 · 6xl 54 · 7xl 92 · 8xl 120. Single-line Mochiy needs line-height ≥ 1.4 (`--leading-label` 1.45).
- **Timers**: Mochiy has no tabular figures, so every character sits in a fixed slot: digits `0.7em`, colons `0.36em` (muted colour). Total 66px in a 100px pill well, Overlay 68px in a 96px well, row 22px (row slots are slightly tighter in the prototype: 0.66em / 0.34em). Formats, as built: **Total Timer** `MM:SS` under an hour, `H:MM:SS` from one hour. **Challenge Timer** `00:00` when untouched, otherwise always `H:MM:SS` (e.g. `0:52:40`, matching the brief’s sample data), so a row timer never changes width mid-run.
- **Lips** (solid clay thickness, unblurred offset shadow): xs 3 · sm 4 · md 5 · lg 8 · xl 12 (Showcase 12/16). Press = move down by the lip height and collapse the lip.
- **Borders**: hairline 1 · thin 2 · ring 3 · state 4 (running ring) · keyline 5 (Overlay). Focus: Halo, a 3px ring 3px outside the control with the gap filled (below).
- **Z-index**: base 0 · raised 1 · sticky 10 · dropdown 20 · popover 30 · scrim 40 · modal 50 · toast 60 · tooltip 70 · confetti 80 (theme wipe 90).
## Glum (1.7.1, #767 · frames 32a–32d)
A Given up Winnie's Mood. `winnies-tokens.css` holds its disc, the same in light and dark as Snooze's: `--color-glum` Mist 300 (`--p-mist-300`, #DCCFD6) and `--color-glum-lip` Mist 600 (`--p-mist-600`, #8C7A84). The 32 pages' `<style id="glum-tokens">` blocks drew them before the build moved them here.

## Focus ring candidates (1.7.1, #696 · frames 28a–28c)
**Chosen: C Halo, built in #697.** `winnies-tokens.css` holds its values: `--focus-ring` #4A2B3A (`--p-cocoa-900`), dark #FFEEF5 (`--p-night-ink`); `--focus-halo` #FFFFFF, dark #140A11 (`--p-night-1000`); `--focus-width` 3px; `--focus-offset` 3px, the gap the halo fills. `--color-focus` stays violet for the rings that aren't keyboard focus (the drop slot, the Bench while dropping, the copied link's field). The other candidates' rows below stay until 1.7.1's cleanup.

Five candidates; Chris picks one on the PR. The build moves only the chosen one's values into `winnies-tokens.css` and drops the rest. On the 28 pages they sit in a `<style id="focus-tokens">` block. Every candidate but D draws the ring round the whole shape, lip included: the ring's box is the control's box grown by offset + width on every side, plus the lip's depth at the bottom (`--fl`: button 4, large button 5, icon button 3, ghost/field/switch/menu item 0 px).

| Candidate | `--focus-width` | `--focus-offset` | `--focus-color` light | `--focus-color` dark | Other |
|---|---|---|---|---|---|
| Today | 3px | 3px (outline, box only) | `--color-focus` #6A44C9 | #CDB8FF | — |
| A Hug | 3px | 3px clear | `--focus-ring` #4A2B3A (Cocoa 900) | #FFEEF5 (Night ink) | follows the lip |
| B Tint | 3px | 3px clear | per control: `--focus-tint-control` #6E4558, `--focus-tint-accent` #9E1450, `--focus-tint-won` #2E6B45 | #CFA9BB, #FF9FC8, #9BE3B4 | follows the lip |
| C Halo | 3px | 3px filled with `--focus-halo` | `--focus-ring` #4A2B3A, halo #FFFFFF | #FFEEF5, halo #140A11 (Night 1000) | follows the lip |
| D Lift | 3px | −6px (ring inside the edge, inset 3px) | `--focus-inner` #4A2B3A; on Bubblegum, Won and an on switch `--focus-inner-on-accent` #4A2B3A | #FFEEF5; on-accent #4A2B3A | buttons rise by `--lift-hover` (−4px) and the lip grows by 4px, as on hover; fields, switches, menu items don't move |
| E Keyline | 3px | 0 | `--focus-ring` #4A2B3A | #FFEEF5 | follows the lip |

Proposed new names: `--focus-ring`, `--focus-halo`, `--focus-tint-*`, `--focus-inner`, `--focus-inner-on-accent`; whichever wins replaces `--color-focus` in the components (keep `--color-focus` for the other uses: drop slots, the Bench while dropping, the Players rename field).
