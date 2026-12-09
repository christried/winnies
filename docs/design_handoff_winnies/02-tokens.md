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
- **Borders**: hairline 1 · thin 2 · ring 3 · state 4 (running ring) · keyline 5 (Overlay). Focus 3px + 3px offset.
- **Z-index**: base 0 · raised 1 · sticky 10 · dropdown 20 · popover 30 · scrim 40 · modal 50 · toast 60 · tooltip 70 · confetti 80 (theme wipe 90).

## Player colours (2.0, #481 · frames 30a–30g)
Twelve colours for Players, replacing the eight `--player-1` … `--player-8` of v1.2. Proposed here; the build ticket moves them into `app/assets/css/winnies-tokens.css` (layer 1 `--p-player-N`, layer 2 `--player-N`). Until then the frames carry them in a `<style id="player-tokens">` block of their own.

A Player's colour is the lowest index the Winnie's Players don't have, so the order matters: the first five are the most different from each other.

| Token | Name | Light | Dark | Ink (initials) | Ink contrast |
|---|---|---|---|---|---|
| `--player-1` | blue | `#4568EA` | `#4568EA` | `#FFFFFF` | 4.75 |
| `--player-2` | orange | `#BD5401` | `#BD5401` | `#FFFFFF` | 4.74 |
| `--player-3` | green | `#026C2F` | `#026C2F` | `#FFFFFF` | 6.59 |
| `--player-4` | violet | `#8037BD` | `#8037BD` | `#FFFFFF` | 6.56 |
| `--player-5` | red | `#B81924` | `#B81924` | `#FFFFFF` | 6.56 |
| `--player-6` | teal | `#09817C` | `#09817C` | `#FFFFFF` | 4.73 |
| `--player-7` | ochre | `#926E07` | `#926E07` | `#FFFFFF` | 4.71 |
| `--player-8` | plum | `#904079` | `#904079` | `#FFFFFF` | 6.57 |
| `--player-9` | azure | `#09749C` | `#09749C` | `#FFFFFF` | 5.26 |
| `--player-10` | olive | `#646706` | `#646706` | `#FFFFFF` | 6.03 |
| `--player-11` | brown | `#7E4312` | `#7E4312` | `#FFFFFF` | 7.78 |
| `--player-12` | slate | `#4B516F` | `#4B516F` | `#FFFFFF` | 7.76 |
| `--player-ink` | — | `#FFFFFF` | `#FFFFFF` | — | one ink for all twelve (replaces `--player-N-ink`) |
| `--color-player-ring` | the chip's 2 px ring | `#FFFFFF` (`--p-white`) | `#CFA9BB` (`--p-night-muted`) | — | ring on night surfaces 5.3–8.0 : 1 |

- **Same fill in both themes**, like the accents. The fills sit between relative luminance 0.085 and 0.17 (mostly two steps, 0.17 and 0.11, alternating along the order) and spread round the hue circle; the closest pair in OKLab is teal / azure (ΔE 0.074).
- **Contrast:** white initials 4.71 : 1 or more on every fill (AA for the 12–16 px display face). In light the fill is the chip's edge (4.5 : 1 or more on `--color-surface`, 3.4 : 1 or more on `--color-running-surface`). In dark the fills sit near 2 : 1 on the night surfaces, so the ring is the edge.
- **Kept clear of states:** no pink (running is pink), no pastel (Won Matcha, Pinned Lilac, Complete Butter are pastel and always take Cocoa ink); the chips are saturated mid-tones with white ink, so a chip never reads as a state.
- The chip's lip is the fill mixed 60 % with black (`color-mix(in srgb, var(--pc) 60%, #000)`), no token.
