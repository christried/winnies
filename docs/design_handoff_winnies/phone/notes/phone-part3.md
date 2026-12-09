# Phone layouts · Part 3 · The Shared View (Broadcast)

Below 640 px the Shared View takes these layouts; from 640 px up nothing changes. Frames are 390 × 844 in the Broadcast dialect, light and dark.

## Additions to `01-screen-index.md`

New section after “Shared View”:

### Shared View on a phone (below 640 px) · dialect Broadcast

| # | Frame | Notes |
|---|---|---|
| 17a-phone | Shared View · Loading | Skeleton summary and rows; “Loading…” in the freshness card. |
| 17b-phone | Shared View · Mid-run | Every row state, read-only, scrolled to the end; game and Win Condition wrap in full (80 characters each). Light, dark, Deutsch. |
| 17c-phone | Shared View · New data arrives (B01) | The summary's highlight (gold ring, Total Timer wave, progress flash) and a row's ring and chip; the chips Started, 31 → 32 losses, Won, Paused. |
| 17e-phone | Shared View · Reconnecting… | The banner above the header, pushing it down; content desaturated. |
| 17h-phone | Shared View · No Challenges | Total 00:00, Ready Face, “Nothing to watch yet”. |
| 17i-phone | Shared View · Complete | Winniebert at Party, gold ring on the summary, the Complete card, Won rows. Light, dark, Deutsch. |
| 17j-phone | Shared View · Gone | “This Winnie doesn't exist (anymore).”, Make your own Winnie. |
| 6a-04-phone | Shared View · Play this myself!, every step | Sign in, name the Copy (back from sign-in), Make my copy held halfway, made. |
| 6a-09b-phone | Shared View · A Note opened | The Note open inside its row, under the row's chips. |

## Additions to `03-components.md`

Below 640 px:

- **Shared View header** — one row, 70 px tall: wordmark at 20 px, “View only” (eye **and** word, 12 px, sunken pill), then Copy link (44 px, Pink), the theme control (44 px), Play this myself! (44 px, Pinned). Fits “Nur zuschauen” with room to spare. A Gone Winnie's header keeps only the wordmark and the theme control.
- **Shared View summary** — Winniebert (80 px) beside the name (display 28 px, up to two lines), the progress line full width, the Total Timer well full width (84 px, digits 50 px). No buttons. `--shadow-raised-shared`.
- **Shared View row** (`challenge-row`, broadcast variant) — two parts: (1) the Face (44 px) beside the game (display 18 px) and the Win Condition (14 px), **each wrapping onto as many lines as it needs, never cut**; (2) a wrapping line of chips (status: Running, Paused or Won, each with its icon; Losses as a read-only pill with the word; the Counter; the Note button, 44 px) with the Challenge Timer (22 px) at the right. Pinned keeps its tape, Won its sticker.
- **Note** — a tap on the Note button opens the note inside the row, under its chips, with a 44 px close; no hover preview on touch.
- **`update-highlight` (B01)** — the row's ring is 4 px gold, 5 px outside the row; the chip sits on the row's top edge at the right, so it never covers the game; rows stand 26 px apart while a chip shows. The summary's highlight: the gold ring 6 px out, the Total Timer's digits in a wave, the progress bar flashing brighter.
- **`reconnect-banner`** — its own place above the header (kept from #446): spinner, “Reconnecting…” over “Last update 0:42 ago”, Retry now (44 px) on the same line.
- **`freshness-line`** — a card under the list on a phone: disc (Matcha live, Butter stale, spinner while loading), the state in the display face, its detail under it.
- **Play this myself! prompt** — a `sheet` (part 1). Sign in with Discord and with Twitch, full width, in their brands' colours; Keep watching under them. The name step shows the “Signed in as …” chip when it comes back from sign-in, then the name field with its count, Comes with you, Starts fresh, Make my copy (held, with the hold line) and Keep watching. Made: “It's yours. Go win.”, Open my Winnie, Keep watching.

## Additions to `04-motion-and-sound.md`

- **C05 on a phone:** the rain is 28 particles, Broadcast's `--particle-count` (desktop rains 2 × 28 = 56). The gold ring, the Total's wave and Winniebert's Party are unchanged.
- **B01** fades over `--dur-highlight` (3 s), as on desktop.
- The Play this myself! sheet enters as every sheet does (part 1); the C01 fountain from Make my copy keeps 28 particles.

## What changed from today's phone builds, and why

1. **Game names and Win Conditions are never cut.** Today a row wraps them to two lines and cuts the rest (#435); a Viewer has no edit card to read the rest, so they wrap in full.
2. **“View only” keeps its word** beside the eye, in English and German; the wordmark is 20 px to make room. The eye alone said little.
3. **The summary fits the phone.** Today it runs 31 px past the screen.
4. **Play this myself! is a sheet** with full-width buttons, one step under the other.
5. **The Reconnecting banner keeps Retry now on its line.**
6. **Rows read the same everywhere**: status chip, Losses, Counter and Note on one wrapping line, the Challenge Timer always at the right.

Kept from today's builds: the one-row header, the banner's place above the header, the 16 px page sides, Copy link in the header, the Complete card under the summary.
