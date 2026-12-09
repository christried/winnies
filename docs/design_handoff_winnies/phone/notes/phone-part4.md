# Part 4 · The change highlight in the Workspace (desktop and phone)

From now on the Workspace updates live when the same Owner changes their Winnie on another device, and such a change gets the change highlight. The Owner's own changes, made on the screen they look at, never do.

## Additions to `01-screen-index.md`

Under “Workspace”:

| # | Frame | Notes |
|---|---|---|
| 04c | Workspace · A change from another device · light / dark | 1440: the summary highlighted (ring, Total Timer wave, progress flash) and a row with its chip (87 → 88); then every chip on a row: Started, 2 → 3 losses, Won, Paused, Open, Reset, New. |
| 04c-phone | Workspace · A change from another device, on a phone · light / dark | The same at 390 px. |

## Additions to `03-components.md`

### `update-highlight`, Workspace form
B01's ring and chip, adapted to the Workspace's clay look (B01 is drawn for Broadcast, to be read on stream):

- **Ring:** `0 0 0 3px var(--color-highlight-gold), 0 0 18px 4px` gold at 55 %, 7 px outside the row on desktop and 6 px on a phone (Broadcast: 5 px ring, 24 px glow, 12 px out). Thinner, so it sits beside the running row's pink ring without fighting it.
- **Chip:** an upright pill, 30 px, `--color-complete` (Butter) with a 4 px `--color-complete-lip`, Cocoa ink, 13 px / 800, and the `devices` icon, which says the change came from another device (Broadcast: a flat gold sticker tilted 8°). On desktop it sits on the row's top edge left of the Challenge Timer (170 px from the right), on a phone 58 px from the right, clear of ⋮; it never covers the game's name or the toggles. Rows stand 26 px (desktop) / 28 px (phone) apart while a chip shows.
- **Words:** Won, Open, Started, Paused, Reset, New, “{from} → {to} losses” (one loss: “loss”), and the Counter's “{from} → {to}”. German: Gewonnen, Offen, Gestartet, Pausiert, Zurückgesetzt, Neu, „{from} → {to} Niederlagen“. The order when several things change at once is the Shared View's (#454).
- **Summary:** the ring around the summary card (8 px out on desktop, 6 px on a phone), the Total Timer's digits in a wave, the progress bar's flash. No chip.
- **Screen readers:** one sentence through the page's polite live region, e.g. “Changed on another device: Super Mario 64, 88 of 120.”
- **Only for changes that come from elsewhere:** a change the Owner makes on this screen (or one the server only confirms) shows no highlight.

## Additions to `04-motion-and-sound.md`

- **B01 in the Workspace:** the same recipe as on the Shared View (ring opacity 0 → 1 in 10 %, holds, fades out over `--dur-highlight`; scale 1.04 → 1; the chip pops; changed digits hop with T03; counts roll with R23), at the Workspace's gain of 1 (Broadcast 1.25). Reduced motion: the ring and the chip show at once and stay until the next update, as on the Shared View. No sound in the Workspace (`shared.update` stays the Shared View's).
