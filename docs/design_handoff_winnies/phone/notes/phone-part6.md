# Part 6 · Profile sort and filter (desktop and phone)

Today the Profile lists every Winnie with Last played first (`profileOrder`). Part 6 adds a sort button and a row of filter chips to Your Winnies.

## Additions to `01-screen-index.md`

| # | Frame | Notes |
|---|---|---|
| 21d | Profile · Sort and filter · 1440, light / dark, English and German | Nothing chosen (All); Running and Paused chosen; the sort menu open; nothing matches. |
| 21d-phone | Profile · Sort and filter · 390, light / dark, English and German | The same four states; chips wrap in their well; the sort menu is a sheet. |

## Additions to `03-components.md`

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

## Additions to `04-motion-and-sound.md`

- A chip turning on or off uses the `choice-group` press (the lip and `--dur-fast`); no sound.
- Cards that leave or arrive fade and the rest reflow with the list's standard reorder motion; changing the order uses the same. No particles.
- The sort menu and sheet open with R04/R05 like every menu and sheet.
