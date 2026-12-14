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

## Overlay palettes (2.0, #692 · frames 29a–29e)
Six palettes for the Overlay; the first is today's look. Proposed here; the build ticket moves them into `app/assets/css/winnies-tokens.css`. Until then the frames carry them in a `<style id="overlay-tokens">` block of their own, as `.pal-<name>[data-theme="light|dark"]`.

The Overlay's **Background** picks the column: light card = light, dark card and transparent = dark. The Owner's theme Preference never does. Won (matcha) and Complete (butter) keep their app tokens in every palette, so they mean the same on every stream.

### Winnies (`pal-winnies`) · today’s pink and cocoa
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--ov-card` | `#FFF8FB` | `#352230` | the card's plate |
| `--ov-row` | `#FFFFFF` | `#4A3644` | an Open row |
| `--ov-well` | `#FFE3EC` | `#2A1823` | Total Timer well, Counter pill |
| `--ov-lip` | `#FF9FC8` | `#140A11` | the card's and rows' lip |
| `--ov-border` | `#F5B8CF` | `#4A3644` | an Open row's inner ring |
| `--ov-ink` | `#4A2B3A` | `#FFEEF5` | all Overlay text |
| `--ov-soft` | `#5E3A4B` | `#F2D3E1` | Win Conditions, timer colons (still ≥ 7:1) |
| `--ov-ring` | `#D9478A` | `#FF6FAE` | running ring, glow, badge, Total Timer disc |
| `--ov-run` | `#FFD2E5` | `#4A2238` | the running row |
| `--ov-prog` | `#9BE3B4` | `#9BE3B4` | the progress pill (“3 / 8 won”) |
| `--ov-prog-ink` | `#4A2B3A` | `#4A2B3A` | its text |
| `--ov-dot` | `#B86A8E` | `#A07890` | page dots at rest |
| `--ov-keyline` | `#4A2B3A` | `#000000` | the card's outline |
| `--ov-outer` | `—` | `#A07890` | dark card only: the outer ring for dark footage (Q7) |

### Lilac (`pal-lilac`) · violet clay
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--ov-card` | `#FAF7FF` | `#2A2340` | the card's plate |
| `--ov-row` | `#FFFFFF` | `#3A3157` | an Open row |
| `--ov-well` | `#EEE6FF` | `#1E1930` | Total Timer well, Counter pill |
| `--ov-lip` | `#CDB8FF` | `#0E0B18` | the card's and rows' lip |
| `--ov-border` | `#DCCCFF` | `#3A3157` | an Open row's inner ring |
| `--ov-ink` | `#2E2247` | `#F3EEFF` | all Overlay text |
| `--ov-soft` | `#45366A` | `#DCD2F5` | Win Conditions, timer colons (still ≥ 7:1) |
| `--ov-ring` | `#8B6BE0` | `#A68BE8` | running ring, glow, badge, Total Timer disc |
| `--ov-run` | `#E4D9FF` | `#3A2C66` | the running row |
| `--ov-prog` | `#CDB8FF` | `#CDB8FF` | the progress pill (“3 / 8 won”) |
| `--ov-prog-ink` | `#2E2247` | `#2E2247` | its text |
| `--ov-dot` | `#A68BE8` | `#8E7CC0` | page dots at rest |
| `--ov-keyline` | `#2E2247` | `#000000` | the card's outline |
| `--ov-outer` | `—` | `#8E7CC0` | dark card only: the outer ring for dark footage (Q7) |

### Sky (`pal-sky`) · cool blue
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--ov-card` | `#F5FAFF` | `#1C2B3A` | the card's plate |
| `--ov-row` | `#FFFFFF` | `#28394B` | an Open row |
| `--ov-well` | `#E3F4FF` | `#142130` | Total Timer well, Counter pill |
| `--ov-lip` | `#A8DEFF` | `#070D14` | the card's and rows' lip |
| `--ov-border` | `#C2E6FF` | `#28394B` | an Open row's inner ring |
| `--ov-ink` | `#14324A` | `#EAF5FF` | all Overlay text |
| `--ov-soft` | `#2A4B66` | `#CFE3F5` | Win Conditions, timer colons (still ≥ 7:1) |
| `--ov-ring` | `#2F86C6` | `#74B8E0` | running ring, glow, badge, Total Timer disc |
| `--ov-run` | `#CDEBFF` | `#1F3F5C` | the running row |
| `--ov-prog` | `#A8DEFF` | `#A8DEFF` | the progress pill (“3 / 8 won”) |
| `--ov-prog-ink` | `#14324A` | `#14324A` | its text |
| `--ov-dot` | `#74B8E0` | `#6E9CC0` | page dots at rest |
| `--ov-keyline` | `#14324A` | `#000000` | the card's outline |
| `--ov-outer` | `—` | `#6E9CC0` | dark card only: the outer ring for dark footage (Q7) |

### Peach (`pal-peach`) · warm orange
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--ov-card` | `#FFF8F2` | `#36251B` | the card's plate |
| `--ov-row` | `#FFFFFF` | `#4A3426` | an Open row |
| `--ov-well` | `#FFE8D6` | `#2A1C14` | Total Timer well, Counter pill |
| `--ov-lip` | `#FFC9A0` | `#120A06` | the card's and rows' lip |
| `--ov-border` | `#FFD9BC` | `#4A3426` | an Open row's inner ring |
| `--ov-ink` | `#4A2A16` | `#FFF1E6` | all Overlay text |
| `--ov-soft` | `#653A20` | `#F3D8C4` | Win Conditions, timer colons (still ≥ 7:1) |
| `--ov-ring` | `#C2601A` | `#FF9F5A` | running ring, glow, badge, Total Timer disc |
| `--ov-run` | `#FFDCC2` | `#55301C` | the running row |
| `--ov-prog` | `#FFC9A0` | `#FFC9A0` | the progress pill (“3 / 8 won”) |
| `--ov-prog-ink` | `#4A2A16` | `#4A2A16` | its text |
| `--ov-dot` | `#E09A66` | `#C08A66` | page dots at rest |
| `--ov-keyline` | `#4A2A16` | `#000000` | the card's outline |
| `--ov-outer` | `—` | `#C08A66` | dark card only: the outer ring for dark footage (Q7) |

### Cocoa (`pal-cocoa`) · sober brown
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--ov-card` | `#F7F1EC` | `#2B211C` | the card's plate |
| `--ov-row` | `#FFFDFB` | `#3B2E27` | an Open row |
| `--ov-well` | `#EADFD6` | `#1F1814` | Total Timer well, Counter pill |
| `--ov-lip` | `#C9B3A3` | `#0A0705` | the card's and rows' lip |
| `--ov-border` | `#DCCBBE` | `#3B2E27` | an Open row's inner ring |
| `--ov-ink` | `#3A2418` | `#F6ECE4` | all Overlay text |
| `--ov-soft` | `#55392A` | `#E3D2C5` | Win Conditions, timer colons (still ≥ 7:1) |
| `--ov-ring` | `#9A6A4A` | `#C99A74` | running ring, glow, badge, Total Timer disc |
| `--ov-run` | `#E8D5C6` | `#4A3326` | the running row |
| `--ov-prog` | `#D8C2B0` | `#D8C2B0` | the progress pill (“3 / 8 won”) |
| `--ov-prog-ink` | `#3A2418` | `#3A2418` | its text |
| `--ov-dot` | `#B39684` | `#A88A74` | page dots at rest |
| `--ov-keyline` | `#3A2418` | `#000000` | the card's outline |
| `--ov-outer` | `—` | `#A88A74` | dark card only: the outer ring for dark footage (Q7) |

### Graphite (`pal-graphite`) · no colour, most sober
| Token | Light | Dark | Used for |
|---|---|---|---|
| `--ov-card` | `#F7F7F8` | `#24242A` | the card's plate |
| `--ov-row` | `#FFFFFF` | `#33333B` | an Open row |
| `--ov-well` | `#E9E9EC` | `#1A1A1F` | Total Timer well, Counter pill |
| `--ov-lip` | `#B9B9C2` | `#050507` | the card's and rows' lip |
| `--ov-border` | `#D4D4DA` | `#33333B` | an Open row's inner ring |
| `--ov-ink` | `#1E1E24` | `#F4F4F6` | all Overlay text |
| `--ov-soft` | `#3A3A44` | `#DCDCE2` | Win Conditions, timer colons (still ≥ 7:1) |
| `--ov-ring` | `#5A5A6A` | `#B4B4C2` | running ring, glow, badge, Total Timer disc |
| `--ov-run` | `#E2E2E8` | `#3E3E4A` | the running row |
| `--ov-prog` | `#C8C8D2` | `#C8C8D2` | the progress pill (“3 / 8 won”) |
| `--ov-prog-ink` | `#1E1E24` | `#1E1E24` | its text |
| `--ov-dot` | `#9A9AA8` | `#8A8A98` | page dots at rest |
| `--ov-keyline` | `#1E1E24` | `#000000` | the card's outline |
| `--ov-outer` | `—` | `#8A8A98` | dark card only: the outer ring for dark footage (Q7) |

**Contrast** (checked for every palette and both cards): `--ov-ink` and `--ov-soft` ≥ 7:1 on card, row, well and running row (lowest: Winnies light, soft on the running row, 7.1); the progress ink ≥ 8.3:1 on its pill; ink on a Won row ≥ 10.6:1; the ring ≥ 3.7:1 on the light card (non-text).

### Own accent
One colour, stored as hex, that replaces `--ov-ring` (as picked) and `--ov-prog` (made safe) on the Overlay. The progress pill's ink is cocoa `#1A0F17` or white, whichever contrasts more with the accent; if that is below 7:1, the fill is mixed with black (white ink) or white (cocoa ink) in 1 % steps until it reaches 7:1. Examples: `#7C3AED` → `#6B32CC` with white (7.1); `#E0245E` → `#AA1B47` with white (7.1); `#00D1E0` stays, cocoa (10.0). The settings offer eight swatches (`#FF6FAE #7C3AED #2F86C6 #00D1E0 #22C55E #FFC23D #FF7A1A #E0245E`) and a hex field.

### Overlay-only text colours
| Token | Light | Dark | Why |
|---|---|---|---|
| `--ov-loss-ink` | `#80103F` (`--p-pink-900`) | `#FFB3CF` | the Losses pill's number; the app's `--color-danger-text` is 6.3:1 (light) and 7.0:1 (dark) on `--color-danger-surface`, below the Overlay's 7:1 |

### Player fills on the Overlay
Initials on a chip are Overlay text too, so on the Overlay each Player colour (30a) is deepened (mixed with black) until white reaches 7:1. `--pc-ov` per chip; the app's chips elsewhere keep `--player-N`.

| Player | App fill | Overlay fill | White on it |
|---|---|---|---|
| `--player-1` | `#4568EA` | `#3550B4` | 7.10 |
| `--player-2` | `#BD5401` | `#924101` | 7.05 |
| `--player-3` | `#026C2F` | `#02672D` | 7.05 |
| `--player-4` | `#8037BD` | `#7A34B4` | 7.05 |
| `--player-5` | `#B81924` | `#AF1822` | 7.06 |
| `--player-6` | `#09817C` | `#07635F` | 7.10 |
| `--player-7` | `#926E07` | `#705505` | 7.02 |
| `--player-8` | `#904079` | `#893D73` | 7.05 |
| `--player-9` | `#09749C` | `#076081` | 7.00 |
| `--player-10` | `#646706` | `#595C05` | 7.10 |
| `--player-11` | `#7E4312` | `#7E4312` | 7.78 |
| `--player-12` | `#4B516F` | `#4B516F` | 7.76 |

## Overlay fonts (2.0, #691 · frame 29d)
Six fonts for the Overlay's display text (Winnie name, games, timers, pills, the WON! stamp). Win Conditions and other small text stay in M PLUS Rounded 1c. All are SIL Open Font License 1.1, self-hosted: `assets/fonts/` (Latin + Latin Extended WOFF2, `fonts.css`, licences in `assets/fonts/licences/`). One weight each, set as `--font-weight-display` on the Overlay.

| Font | Weight | Character | Files |
|---|---|---|---|
| Mochiy Pop One (default) | 400 | playful, today's | `MochiyPopOne-400-latin.woff2` (exists) |
| Fredoka | 600 | round, light-hearted | `Fredoka-600-latin(-ext).woff2` |
| Baloo 2 | 700 | bold and friendly | `Baloo2-700-latin(-ext).woff2` |
| Nunito | 800 | rounded, calm | `Nunito-800-latin(-ext).woff2` |
| Lexend | 600 | clear, made for reading | `Lexend-600-latin(-ext).woff2` |
| Atkinson Hyperlegible | 700 | most sober, most legible at a distance | `AtkinsonHyperlegible-700-latin(-ext).woff2` |

Each has ä ö ü Ä Ö Ü ß and all digits (checked). Fallback after the chosen face: the app's display stack (M PLUS Rounded 1c, then Twemoji for emoji). Timers keep their fixed slots in every font.

## Overlay sizes (2.0, #690 · frame 29c)
| Setting | Value |
|---|---|
| Size factor `--s` | S 0.8 · M 1 (today) · L 1.2 · XL 1.4, on every length of the card; the 48 px safe margin stays |
| Corner width (at M) | narrow 540 · normal 660 (today, `--overlay-card-w`) · wide 800 px |
| Sidebar width (at M) | narrow 440 · normal 520 (`--overlay-sidebar-w`) · wide 620 px; from 48 px below the top to 48 px above the bottom |
| Rows, timers off | min height 66 → 58, Face 48 → 42, row gap 10 → 8 (at M) |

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

## Minimal, the second Look (2.0, #653, #716 · frames 26a–26j)
Kawaii stays the default and keeps every value above. **Minimal** is the same semantic names with other values: one block for both themes (type, shape, accents, motion) and one per theme, selected by `data-look="minimal"` on `<html>` beside `data-theme`. The Dialects (Workspace, Broadcast) sit on top as today. The values sat in a `<style id="minimal-tokens">` block on the 26 pages; the build moved them into `app/assets/css/winnies-tokens.css` (#717, the Overlay's Winnies palette #720) and dropped the blocks.

- **Font:** Lexend (OFL, one of the six Overlay fonts), variable 400–700, self-hosted (`assets/fonts/Lexend-400-700-latin(-ext).woff2`, `fonts.css`). Text and every digit. Body 400, strong 500, heavy and display 600. Timers keep fixed slots, at Lexend's width: digits `0.62em`, colons `0.3em`; the Total Timer at 400, row timers at 500.
- **Material:** no lips (`--lip-*` 0). Where Kawaii draws a lip, Minimal draws a 1 px line in `--color-border` (containers) or `--color-control-lip` (controls, 3:1 against what they sit on). Containers 16–20 px radius, pills and circles stay on controls.
- **Accents** are the same in light and dark and all take `--color-on-accent` (#1F1C1B) at 8.3:1 or more (07). Snooze takes Complete's Butter.
- **Motion** knobs are the Overlay's Calm values and shorter (04, "Minimal").

| Token | Light | Dark |
|---|---|---|
| `--color-page` | #F6F5F3 | #161514 |
| `--color-page-pattern` | #F6F5F3 | #161514 |
| `--color-surface` | #FFFFFF | #1E1D1C |
| `--color-surface-raised` | #FFFFFF | #282726 |
| `--color-surface-sunken` | #F0EEEB | #121110 |
| `--color-lip` | #E3E0DC | #000000 |
| `--color-border` | #E3E0DC | #34312F |
| `--color-text` | #1F1C1B | #EEEBE8 |
| `--color-text-muted` | #615B57 | #ABA5A0 |
| `--color-text-accent` | #9C2F5A | #EFA6C0 |
| `--color-link` | #9C2F5A | #EFA6C0 |
| `--color-link-hover` | #1F1C1B | #EEEBE8 |
| `--color-control` | #FFFFFF | #282726 |
| `--color-control-lip` | #8C8580 | #7A736E |
| `--color-control-hover` | #F6F5F3 | #302F2D |
| `--color-focus` | #5B4BB0 | #B9AEF0 |
| `--focus-ring` | #1F1C1B | #EEEBE8 |
| `--focus-halo` | #FFFFFF | #000000 |
| `--color-player-ring` | #FFFFFF | #ABA5A0 |
| `--color-danger` | #C0294F | #E0597C |
| `--color-danger-surface` | #FCEDF0 | #3A1B24 |
| `--color-danger-text` | #9A1C3E | #F4A3B8 |
| `--color-running-surface` | #FBEFF3 | #36222B |
| `--color-running-ring` | #B34A74 | #E8A3BC |
| `--color-running-lip` | #B34A74 | #E8A3BC |
| `--color-running-text` | #7A2246 | #F4BCD0 |
| `--color-won-surface` | #EDF5EF | #1C2B21 |
| `--color-won-surface-lip` | #9CC7A8 | #3F6A4D |
| `--color-won-text` | #22553A | #ADDCBB |
| `--color-pinned-text` | #5B4BB0 | #C9BFEA |
| `--color-complete-surface` | #FAF4E3 | #2D281A |
| `--color-gone-surface` | #F2F1EF | #242321 |
| `--color-gone-border` | #8C8580 | #8C8580 |
| `--color-gone-text` | #5F5955 | #B3ADA8 |
| `--color-offline-surface` | #F2F1EF | #242321 |
| `--color-offline-text` | #5F5955 | #B3ADA8 |
| `--color-skeleton` | #ECEAE7 | #2B2A28 |
| `--color-scrim` | rgba(31, 28, 27, .4) | rgba(0, 0, 0, .6) |
| `--color-drop` | rgba(31, 28, 27, .08) | rgba(0, 0, 0, .35) |
| `--color-drop-strong` | rgba(31, 28, 27, .16) | rgba(0, 0, 0, .55) |
| `--color-highlight` | transparent | transparent |
| `--color-shade` | transparent | transparent |
| `--color-well-shade` | transparent | transparent |
| `--color-rim` | transparent | transparent |
| `--color-keyline` | #1F1C1B | #000000 |
| `--shadow-raised` | 0 0 0 1px var(--color-border), 0 1px 2px var(--color-drop) | 0 0 0 1px var(--color-border) |
| `--shadow-raised-lg` | 0 0 0 1px var(--color-border), 0 2px 6px var(--color-drop) | 0 0 0 1px var(--color-border), 0 2px 8px var(--color-drop) |
| `--shadow-raised-hover` | 0 0 0 1px var(--color-control-lip), 0 2px 6px var(--color-drop) | 0 0 0 1px var(--color-control-lip) |
| `--shadow-well` | inset 0 0 0 1px var(--color-border) | inset 0 0 0 1px var(--color-border) |
| `--shadow-popover` | 0 0 0 1px var(--color-border), 0 16px 36px -10px var(--color-drop-strong) | 0 0 0 1px var(--color-border), 0 16px 36px -10px var(--color-drop-strong) |
| `--shadow-sticker` | 0 1px 2px var(--color-drop) | 0 1px 2px var(--color-drop) |
| `--backdrop-dots` | var(--color-page) | var(--color-page) |
| `--overlay-shadow` | 0 0 0 2px var(--color-keyline), 0 16px 32px rgba(31, 28, 27, .3) | 0 0 0 2px var(--color-keyline), 0 0 0 5px #7A736E, 0 16px 32px rgba(0, 0, 0, .5) |
| `--shadow-raised-shared` | 0 0 0 1px var(--color-border), 0 2px 6px var(--color-drop) | 0 0 0 1px var(--color-border), 0 2px 8px var(--color-drop) |
| `--tooltip-bg` | #1F1C1B | #EEEBE8 |
| `--tooltip-text` | #FFFFFF | #1F1C1B |

Shared by light and dark (type, shape, accents, motion):

| Token | Value |
|---|---|
| `--p-font-minimal` | 'Lexend', 'Winnies Ellipsis', 'M PLUS Rounded 1c', ui-sans-serif, system-ui, sans-serif |
| `--font-display` | var(--p-font-minimal) |
| `--font-body` | var(--p-font-minimal) |
| `--timer-font` | var(--p-font-minimal) |
| `--font-weight-body` | 400 |
| `--font-weight-strong` | 500 |
| `--font-weight-heavy` | 600 |
| `--font-weight-display` | 600 |
| `--leading-tight` | 1.15 |
| `--leading-label` | 1.3 |
| `--leading-body` | 1.5 |
| `--radius-xs` | 6px |
| `--radius-sm` | 8px |
| `--radius-md` | 10px |
| `--radius-lg` | 12px |
| `--radius-xl` | 14px |
| `--radius-2xl` | 16px |
| `--radius-3xl` | 18px |
| `--radius-4xl` | 20px |
| `--radius-mochi` | 50% |
| `--lip-xs` | 0px |
| `--lip-sm` | 0px |
| `--lip-md` | 0px |
| `--lip-lg` | 0px |
| `--lip-xl` | 0px |
| `--border-state` | 2px |
| `--border-keyline` | 2px |
| `--texture-grain` | none |
| `--texture-fingerprint` | none |
| `--texture-fingerprint-mask` | none |
| `--texture-gloss` | none |
| `--texture-shimmer` | none |
| `--texture-stripes-won` | linear-gradient(var(--color-won-lip), var(--color-won-lip)) |
| `--color-on-accent` | #1F1C1B |
| `--color-accent` | #E8A3BC |
| `--color-accent-lip` | #B34A74 |
| `--color-won` | #A8D5B5 |
| `--color-won-lip` | #4F8A61 |
| `--color-pinned` | #C9BFEA |
| `--color-pinned-lip` | #7466B8 |
| `--color-complete` | #EBD9A0 |
| `--color-complete-lip` | #9A8035 |
| `--color-ready` | #B0D0E6 |
| `--color-ready-lip` | #4F7FA2 |
| `--color-snooze` | #EBD9A0 |
| `--color-snooze-lip` | #9A8035 |
| `--color-glum` | #D9D4D0 |
| `--color-glum-lip` | #8C8580 |
| `--color-highlight-gold` | #D9A93C |
| `--color-tape` | #C9BFEA |
| `--color-tape-stripe` | #C9BFEA |
| `--color-tape-ink` | #1F1C1B |
| `--motion-gain` | .6 |
| `--tick-hop` | -2px |
| `--tick-squash` | 0 |
| `--amb-rate` | .5 |
| `--particle-count` | 0 |
| `--ambient-motion` | paused |
| `--squash` | none |
| `--stretch` | none |
| `--hop-total` | -3px |
| `--hop-row` | -2px |
| `--hop-wordmark` | 0px |
| `--lift-hover` | 0px |
| `--tilt-hover` | 0deg |
| `--ease-spring` | cubic-bezier(.2, 0, 0, 1) |
| `--ease-hover` | cubic-bezier(.2, 0, 0, 1) |
| `--spring-snappy` | cubic-bezier(.2, 0, 0, 1) |
| `--spring-bouncy` | cubic-bezier(.2, 0, 0, 1) |
| `--spring-soft` | cubic-bezier(.2, 0, 0, 1) |
| `--dur-hover` | 120ms |
| `--dur-toast` | 200ms |
| `--dur-flick` | 200ms |
| `--dur-modal` | 200ms |
| `--dur-page-x` | 240ms |
| `--dur-tick` | 200ms |
| `--dur-travel` | 280ms |
| `--dur-theme` | 200ms |
| `--dur-land` | 240ms |
| `--dur-jelly` | 200ms |
| `--dur-minute` | 240ms |
| `--dur-hour` | 400ms |
| `--dur-droop` | 240ms |
| `--dur-stamp` | 240ms |
| `--dur-celebrate` | 400ms |
| `--stagger-list` | 20ms |
| `--stagger-digit` | 0ms |
| `--stagger-menu` | 0ms |

The Overlay's Winnies palette in Minimal takes Minimal's own card; the other five palettes and an own accent keep their colours (29d's rule, 7:1 for text, still holds).

| Overlay token (`pal-winnies`) | Light card | Dark card |
|---|---|---|
| `--ov-card` | #FFFFFF | #1E1D1C |
| `--ov-row` | #FFFFFF | #282726 |
| `--ov-well` | #F0EEEB | #121110 |
| `--ov-lip` | #E3E0DC | #000000 |
| `--ov-row-lip` | #E3E0DC | #000000 |
| `--ov-border` | #DAD6D2 | #3A3735 |
| `--ov-ink` | #1F1C1B | #F4F2F0 |
| `--ov-soft` | #4A4542 | #D6D1CD |
| `--ov-ring` | #B34A74 | #E8A3BC |
| `--ov-run` | #FBEFF3 | #36222B |
| `--ov-run-ink` | #6E1E40 | #F8CFDD |
| `--ov-prog` | #A8D5B5 | #A8D5B5 |
| `--ov-prog-ink` | #1F1C1B | #1F1C1B |
| `--ov-dot` | #A9A39F | #8C8580 |
| `--ov-keyline` | #1F1C1B | #000000 |
| `--ov-accent` | #B34A74 | #E8A3BC |
| `--ov-accent-ink` | #FFFFFF | #1F1C1B |
| `--ov-outer` | — | #8C8580 |

