# Cursors

One set for light and dark. Hotspots are x, y in the 32 × 32 grid, counted from the top left.

| File | Where | CSS fallback | Hotspot | Point |
|---|---|---|---|---|
| `cursor-arrow` | default, everywhere | `auto` | **3, 2** | tip of the arrow |
| `cursor-pointer` | links and buttons | `pointer` | **13, 2** | top of the fingertip |
| `cursor-text` | text fields | `text` | **16, 16** | middle of the bar |
| `cursor-grab` | drag handle | `grab` | **16, 18** | palm |
| `cursor-grabbing` | while dragging | `grabbing` | **16, 18** | fist, same point so nothing jumps |
| `cursor-pencil` | game name in the Owner’s list (click opens the edit card) | `pointer` | **2, 29** | tip of the pencil |
| `cursor-help` | info icons that open a popover (Advanced settings, “Send a message when…”, the Profile’s Avatar) | `help` | **3, 2** | tip of the arrow |
| `cursor-not-allowed` | controls that are off and say why: a Given up Winnie’s rows, the locked Discord messages, “A Loss is recorded” with Track losses off, a full Winnie’s add row | `not-allowed` | **16, 15** | middle of the ring |
| `cursor-progress` | while something saves and the page still works: Save webhook (Checking…), Send test message (Sending…), Create Winnie (Creating…) | `progress` | **3, 2** | tip of the arrow |

Each comes as `.svg` (32 × 32), `.png` (32 × 32) and `-2x.png` (64 × 64).

## Use

The hotspot stays in 32-grid units for both PNG sizes. Always end with the system keyword.

```css
cursor: url("cursor-arrow.png") 3 2, auto;
cursor: image-set(url("cursor-arrow.png") 1x, url("cursor-arrow-2x.png") 2x) 3 2, auto;
```

- While a Challenge is being dragged, set `cursor-grabbing` on the whole page, not only on the handle: the mouse leaves the handle during the drag.
- Help, progress and the smaller arrow: the arrow is the arrow cursor at 74 % around its tip, so the tip and the hotspot (3, 2) never move between arrow, help and progress. The badge is a 12.8 px disc at its lower right with a 1.5 px lip.
- Progress is still: a cursor image can't turn. Its badge shows a spinner frozen at about three quarters.
- Not allowed is a clay ring with a slash, open in the middle so the control under it shows through. Use it on the off control only, not on its whole row, and only where the control says why it's off (its line or tooltip).
- There is no `wait` cursor: Winnies never blocks the whole page. Leave `wait` to the system if anything ever needs it.

## Colours

| Part | Token | Hex |
|---|---|---|
| Outline, pencil lead | `--p-cocoa-900` | #4A2B3A |
| Arrow, text bar and pencil body / lip | `--p-pink-500` / `--p-pink-600` | #FF6FAE / #D9478A |
| Hands, pencil wood and eraser, progress badge / lip | `--p-pink-50` / `--p-pink-400` | #FFF8FB / #FF9FC8 |
| Help badge / lip | `--p-lilac-300` / `--p-lilac-500` | #CDB8FF / #A68BE8 |
| Not allowed / lip | `--p-cherry-500` / `--p-cherry-700` | #E0245E / #A3123F |
| Progress spinner, help “?” | `--p-pink-600`, `--p-cocoa-900` | #D9478A, #4A2B3A |
