# Winnies Design System · read me first

This project holds the Winnies look as it is today and the frames of features designed but not built yet. Nothing else: the explorations, the first prototypes and the 6a/6b proposals were removed on 2026-12-09 (the earlier versions of this project still hold them; the hand-off docs are in the repo's git history).

**Source of truth, in order:** the app on staging, then `00 Design System`, then the frames below. When a frame and the app differ on something already built, the app wins.

## Files every page loads
| File | What it is |
|---|---|
| `support.js` | The page runtime. Load it, never edit it. |
| `phone/winnies-tokens.css` | The app's token file, byte for byte (`app/assets/css/winnies-tokens.css`). Replace it when the app's changes. |
| `kit/winnies-kit.css` | The app's pieces as short classes (`btn`, `ibtn`, `row`, `sheet`, `chip`, `timer`, `frame`, `board` …). Shown on `00 Design System`. |
| `phone/assets/` | Faces, Winniebert, the wordmark, Discord and Twitch marks. |
| `phone/fonts/` | The Nunito subset for the ellipsis. |
| `cursors/` | The nine clay cursors (`Cursors`). |

## Pages
| Page | What | Status |
|---|---|---|
| `00 Design System` | Tokens, type, material, states, faces, every kit piece, a new page's skeleton | Current |
| `Cursors` | The nine cursors | Built; help, not-allowed, progress in #726 |
| `01-phone` … `20e-phone`, `11-de-phone` | Workspace on a phone (Part 1) | 1.7 Pocket |
| `21a-phone` … `21c-phone` | Profile on a phone (Part 2) | 1.7 Pocket |
| `17a-phone` … `17j-phone`, `6a-04-phone`, `6a-09b-phone` | Shared View on a phone (Part 3) | 1.7 Pocket |
| `04c`, `04c-phone` | The change highlight in the Workspace | 1.7 Pocket |
| `23a` … `23f` | Giving up a Winnie | #722–#724 |
| `21d`, `21d-phone` | Profile sort and filter | #725 |
| `20a`, `13a`, `20a-phone`, `13a-phone` | Wider Winnie settings, Create Winnie | #727 |
| `24a` … `24d`, `24a-phone` … `24c-phone` | Catalog suggestions, the combobox | 2.0 Showtime (#679, #680) |
| `28a`, `28b`, `28c-phone` | Focus ring: five candidates, every control on page, card and running row, What’s new with the focused Got it | 1.7.1 (#696, #697) |
| `29a` … `29e`, `29a-phone` | Overlay settings: the page, backgrounds, placements and sizes, fonts and palettes, motion, Players and Winniebert on the Overlay | 2.0 Showtime (#477, #688–#695) |
| `27a` … `27g`, `27a-phone` … `27f-phone` | Surprise me in Create Winnie: closed, open, a list of six, fifty, too little and nothing, German, the new controls' states | 2.2 Unplugged (#710, #714) |
| `30a` … `30g`, `30b-phone` … `30g-phone` | Players: the colours, the Bench, chips on rows, menu, drag, settings, Shared View legend | 2.0 Showtime (#681, #682–#685) |
| `31a` … `31e`, `31a-phone` … `31f-phone` | The Briefing: the Winnie menu's Add / Edit Briefing, the dialog and its phone sheet, the Workspace summary's panel, the Shared View's card open and folded, its change highlight, the Copy dialogs' line | 1.7.1 Briefing (#763, #765, #766) |
| `32a` … `32d` | Giving up gets its moment: Glum, the new Mood, beside Snooze; the moment on the Workspace and the Shared View as storyboards, then at rest; Glum on the Overlay | 1.7.1 Briefing (#763, #767, #721) |

Frame series 26 and 27 are held by the open `Claude Design:` issues (26 Minimal look, 27 Surprise me). Next free frame ID: **33a**. One design request gets one letter series (33a, 33b …, `-phone` for 390 px).

## How to work here (keep it cheap)
- Read only this file, `00 Design System` and the pages the request names. Never list or read the whole project.
- Build a new page from `kit/winnies-kit.css` classes. Inline styles only for what the kit lacks; if a piece will come back, add it to the kit and to `00 Design System` instead.
- Copy markup from the closest current page (e.g. `04c` for the desktop Workspace, `04-phone` for the phone Workspace, `23d` for the Shared View, `23e` for the Overlay, `21d` for the Profile), then cut it down to the kit.
- One page per surface and case, light and dark side by side, 1440 and/or 390 as asked. German only where the request asks for it.
- Write each page once. No screenshots, no reading back.
- When done, add the pages to the page list, to the table above, and send the hand-off as the repo's `docs/design_handoff_winnies/PROMPTING.md` says.
