# Phone layouts and the December 2026 additions

- `frames/` — the design pages (`*.dc.html`). Open one in a browser with `support.js` and `phone/` beside it, as they are here; it needs a connection: the fonts come from Google Fonts and `support.js` loads React from unpkg. The drawings themselves are plain HTML, so they still show offline, in fallback fonts. `-phone` pages are 390 × 844 (light, dark, often German); the others are 1440 desktop and, for the Overlay, 1920 × 1080.
- `screenshots/` — a capture of each page, at most 1800 px wide, named like the page.
- `notes/phone-part1.md` … `phone-part7.md` — each part's notes as delivered. Their additions are merged into `01-screen-index.md`, `03-components.md` and `04-motion-and-sound.md` under “December 2026”.
- `what-changed.md` — what each part does differently from today's builds, and why.
- `frames/phone/` — the files the pages load: `winnies-tokens.css` (the app's), Faces, Winniebert, the wordmark, brand marks, and the Nunito subset for the ellipsis (#525, with its OFL licence).

| Part | Pages |
|---|---|
| 1 · Workspace on a phone | 01-phone, 02-phone, 03-phone, 04-phone, 04b-phone, 06a-phone, 06b-phone, 07-phone, 08a–08e-phone, 09-phone, 10-phone, 11-phone, 11-de-phone, 14a-phone, 16b-phone, 20b–20e-phone |
| 2 · Profile on a phone | 21a-phone, 21b-phone, 21c-phone |
| 3 · Shared View on a phone | 17a, 17b, 17c, 17e, 17h, 17i, 17j, 6a-04, 6a-09b (all -phone) |
| 4 · Change highlight | 04c, 04c-phone |
| 5 · Giving up | 23a–23f |
| 6 · Profile sort and filter | 21d, 21d-phone |
| 7 · Wider settings | 20a, 13a, 20a-phone, 13a-phone (the last two replace Part 1's) |
| 8 · Cursors | `../cursors/` (nine cursors, `cursors.md`, `cursor-board.png`) |
