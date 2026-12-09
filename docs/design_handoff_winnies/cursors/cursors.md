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

Each comes as `.svg` (32 × 32), `.png` (32 × 32) and `-2x.png` (64 × 64).

## Use

The hotspot stays in 32-grid units for both PNG sizes. Always end with the system keyword.

```css
cursor: url("cursor-arrow.png") 3 2, auto;
cursor: image-set(url("cursor-arrow.png") 1x, url("cursor-arrow-2x.png") 2x) 3 2, auto;
```

- While a Challenge is being dragged, set `cursor-grabbing` on the whole page, not only on the handle: the mouse leaves the handle during the drag.
- Wait and not-allowed stay the system's (`progress`, `not-allowed`).

## Colours

| Part | Token | Hex |
|---|---|---|
| Outline, pencil lead | `--p-cocoa-900` | #4A2B3A |
| Arrow, text bar and pencil body / lip | `--p-pink-500` / `--p-pink-600` | #FF6FAE / #D9478A |
| Hands, pencil wood and eraser / lip | `--p-pink-50` / `--p-pink-400` | #FFF8FB / #FF9FC8 |
