# 05 · Assets

Everything under `assets/`. All SVGs are hand-checked to render in a browser `<img>`; none depend on web fonts (the wordmark is outlined).

## Wordmark — `assets/wordmark/`
| File | Use |
|---|---|
| `winnies-wordmark.svg` | Primary. Seven letters outlined from Mochiy Pop One, each with its fixed fill, 3-step lip (5/10/15 % of the size) and tilt (−5, +3, −2, +5, −3, +2, −4°), plus the soft drop shadow. Same file on Milk and on Night. |
| `winnies-wordmark-noshadow.svg` | Same without the blurred shadow: small sizes (< 40px), og:image, email. |
| `winnies-app-icon.svg` | App icon / PWA / social avatar: the Bubblegum “w” with its lip on a Surface tile with a pink lip. Export 512/192/180 PNGs from it. |

In the UI, prefer the live-text wordmark (spans in Mochiy, so the nav/hero letters can wave — A08/S03); use the SVG where fonts can’t load (og:image, emails, favicons, README). Rules: only on Milk or Night, never on an accent fill or over gameplay, min 24px tall, clear space = height of the “n”, never redraw or recolour.

## Favicons — `assets/favicon/`
32 × 32 SVGs (T09). The running favicon is drawn at runtime on a 32px canvas: Surface disc, pink track ring (#FFD2E5) with a #D9478A arc that fills with the seconds (60 steps), Bubblegum “w”. The static files show each state.
| File | When |
|---|---|
| `favicon-idle.svg` | No Winnie running |
| `favicon-running.svg` | Running (arc shown at :45) |
| `favicon-paused.svg` | Paused (empty track) |
| `favicon-reduced-running.svg` | Running with reduced motion: static pink dot, no ticking arc |
| `favicon-complete.svg` | Winnie Complete (crown) |

## Mascot — `assets/mascot/`
Winniebert as static compositions (body + lip + face + accessory), 248 × 252 viewBox, body 200 × 172 at (0,0): `winniebert-snooze`, `winniebert-run-0` (Fired up) … `winniebert-run-5` (Fuming), `winniebert-cheer`, `winniebert-party` (crown), `winniebert-glum` (Given up, 32a). Running moods wear the Bubblegum headband (slips at run-3). Body tints: run-3 greyer, run-4/5 redder, party buttery, glum a cool lilac grey (#FFFFFF → #EFE8F5 → #CFC0DE, lip #DCC3DA). In the app, build Winniebert in HTML/CSS (body div with `--radius-mochi` + gradient + lip shadow, face SVG on top, accessories as separate layers) so the beats can animate layers independently; the reference implementation is `reference/prototype/ClayFace.dc.html` (`mochi` + `mascot` props).

## Faces — `assets/faces/`
14 transparent face-feature layers, viewBox 0 0 100 100, Cocoa features. They sit on a coloured `face-disc` (rows, Overlay) or on Winniebert (placed at left 19 %, top 30 %, width 62 % of the body).
`ready` (untouched) · `snooze` (idle) · `run-0-fired-up` · `run-1-locked-in` · `run-2-sweating` · `run-3-fumes` · `run-4-grumpy` · `run-5-fuming` · `won-too-easy` (< 1 h) · `won` (1–3 h) · `won-finally` (≥ 3 h) · `cheer` · `party` · `glum` (Given up, 32a; its tear is an accent with class `tear`).
Accent layers (zzz, sweat drops, veins, steam, sparkles, Glum's tear) animate per A04; in the static SVGs they are part of the face. The prototype (`ClayFace.dc.html`) draws them as separate paths if you need to animate them individually.

## Brand marks — `assets/brand/`
Discord and Twitch from Simple Icons (CC0 icon data; the marks are trademarks of their owners — follow their brand guidelines). `*-official.svg` = brand colour, `*-cocoa.svg` = #4A2B3A. Never redraw them.

## Icons — `assets/icons/`
Material Symbols Rounded, 125 icons, each in 4 cuts, `viewBox="0 -960 960 960"`, `fill="currentColor"`:
- `w500/` — default (weight 500, outline): `.w-ico`
- `w500-fill/` — active/primary states (FILL 1)
- `w600/` — icon buttons (weight 600, outline)
- `w700-fill/` — inside text buttons (weight 700, FILL 1)
Sizes used: 18 / 22 / 28 / 30px. No custom icons, no emoji. Alternative: load the variable font (Google Fonts CDN or self-host) and use ligatures; then the SVGs are the fallback/reference. Source: fonts.gstatic.com Material Symbols SVG endpoint, downloaded 2026-10-15. Licence: Apache 2.0 (`assets/fonts/licences/MaterialSymbols-Apache-2.0.txt`).

| Icon | Meaning in Winnies |
|---|---|
| `add` | Add / Create |
| `alarm` |  |
| `archive` | Archive |
| `arrow_back` |  |
| `arrow_forward` |  |
| `arrow_upward` |  |
| `auto_awesome` |  |
| `bedtime` |  |
| `block` | Timeboxed: lost |
| `bolt` |  |
| `bug_report` | Report an issue |
| `calendar_today` |  |
| `campaign` |  |
| `cancel` | Loss / Failed |
| `casino` | Randomizer / Generate |
| `cast` |  |
| `celebration` |  |
| `check` | Won toggle (outline), copied |
| `check_circle` | Won marker / pill |
| `close` | Close / dismiss |
| `cloud` |  |
| `cloud_done` |  |
| `cloud_off` | Offline / reconnecting |
| `content_copy` | Copy link |
| `contrast` | Theme: Match system |
| `control_point_duplicate` | Duplicate |
| `cyclone` |  |
| `dark_mode` | Theme: Dark |
| `delete` | Delete |
| `done` |  |
| `donut_large` | Wheel |
| `drag_indicator` | Drag handle |
| `edit` | Edit |
| `edit_note` |  |
| `emoji_events` | Complete / trophy |
| `error` | Error |
| `expand_less` | Caret (menu open) |
| `expand_more` | Caret (menu closed) |
| `explore` |  |
| `exposure_neg_1` | Counter −1 |
| `exposure_plus_1` | Counter +1 |
| `exposure_zero` |  |
| `fact_check` |  |
| `flag` | Standard mode (settings) |
| `format_list_bulleted` |  |
| `format_list_numbered` |  |
| `group` | Players |
| `group_off` |  |
| `heart_broken` | Loss counter |
| `help` | Confirmation prompt |
| `history` |  |
| `home` |  |
| `hourglass_bottom` | Timeboxed / fastest-slowest |
| `hourglass_top` | Timeboxed mode |
| `info` | Info toast |
| `insights` | Statistics placeholder |
| `inventory_2` |  |
| `light_mode` | Theme: Light |
| `link` | Link |
| `link_off` | Gone |
| `local_fire_department` |  |
| `lock` | Locked / private |
| `logout` | Sign out |
| `manage_accounts` |  |
| `menu_book` |  |
| `more_horiz` | Card overflow |
| `more_vert` | Row overflow |
| `movie` |  |
| `new_releases` |  |
| `notifications` | Discord notifications |
| `open_in_new` | Open in a new tab |
| `pan_tool` |  |
| `pause` | Pause; Paused pill |
| `pause_circle` | Video pause |
| `person` | Avatar fallback |
| `person_add` |  |
| `person_pin` |  |
| `person_remove` |  |
| `play_arrow` | Start (Challenge / Winnie) |
| `play_circle` | Video play |
| `playlist_add` |  |
| `priority_high` |  |
| `progress_activity` | Loading spinner |
| `push_pin` | Pinned |
| `radio_button_unchecked` | Not won |
| `refresh` | Try again |
| `remove` | Decrease |
| `replay` |  |
| `restart_alt` | Reset timer / Run it back |
| `restore_from_trash` | Restore |
| `rocket_launch` | Latest release tag |
| `schedule` | Stale / created date |
| `science` | Closed alpha tag |
| `search` |  |
| `sell` |  |
| `send` |  |
| `sensors` | Back live |
| `sentiment_satisfied` |  |
| `settings` | Settings |
| `share` | Share |
| `shield` | Gauntlet attempts |
| `skull` | Cursed mode |
| `south` |  |
| `spa` | Calm preset |
| `sports_esports` | Standard mode / game |
| `stadia_controller` | Game / Play this myself! |
| `star` | Won sticker |
| `sticky_note_2` | Challenge note |
| `swap_horiz` |  |
| `swap_vert` |  |
| `swords` | Gauntlet mode |
| `sync_problem` |  |
| `timer` | Running |
| `today` |  |
| `touch_app` |  |
| `translate` | Language |
| `trending_up` |  |
| `verified` | Confirmation mode |
| `videocam` |  |
| `view_carousel` |  |
| `visibility` | View only |
| `volume_off` | Video muted |
| `volume_up` | Video sound |
| `warning` | Warning |
| `weekend` |  |

## Fonts — `assets/fonts/`
| Family | Weights | Role | Source | Licence |
|---|---|---|---|---|
| **Mochiy Pop One** | 400 | Display: headings, game names, buttons, wordmark, **every digit** (timers, counters, percentages) | Google Fonts · github.com/google/fonts (ofl/mochiypopone) · by FONTDASU | SIL Open Font License 1.1 (`licences/MochiyPopOne-OFL.txt`) |
| **M PLUS Rounded 1c** | 500, 700, 800 | Body text, labels, menus, toasts | Google Fonts · github.com/coz-m/MPLUS_FONTS · by M+ Fonts Project | SIL Open Font License 1.1 (`licences/MPLUSRounded1c-OFL.txt`) |
| **Material Symbols Rounded** | variable (wght 400–700, FILL 0–1, opsz 20–48) | Icons | Google Fonts · github.com/google/material-design-icons | Apache License 2.0 (`licences/MaterialSymbols-Apache-2.0.txt`) |
| **Lexend** | variable 400–700 (`Lexend-400-700-latin(-ext).woff2`); 600 static for the Overlay font choice | The Minimal Look: all text and every digit (26a–26j, #716). Kawaii doesn't use it | Google Fonts · github.com/googlefonts/lexend · by Bonnie Shaver-Troup, Thomas Jockin et al. | SIL Open Font License 1.1 (`licences/Lexend-OFL.txt`) |

Self-hosted files: Latin + Latin Extended `woff2` subsets for the two text fonts (covers English and German incl. ä ö ü ß), with `fonts.css` (`font-display: swap`). Japanese subsets are not included. Preload `MochiyPopOne-400-latin.woff2` and `MPLUSRounded1c-700-latin.woff2`. Timers need Mochiy before first paint of digits to avoid slot jumps: the fixed slots (`0.7em`) keep layout stable even with the fallback font. Material Symbols: use the SVGs, or self-host the variable woff2 from Google Fonts (≈ 3–4 MB full; subset with `&icon_names=` to the 125 names above).

## Imagery
None. Character comes from faces, Winniebert and the wordmark. Two image slots are placeholders for real material: the Landing hero video poster and the gameplay stand-in behind Overlay previews (`Gameplay.dc.html`).
