# Part 5 · Giving up a Winnie (desktop and phone)

A new Winnie state, **Given up** (German „Aufgegeben“): the Owner ends a Running or Paused Winnie without deleting it. All its timers stop and it stands still: nothing can be started, won, counted, lost, added, edited, moved, pinned or deleted until the Owner picks it up again, which makes it Paused. Rename, Duplicate, Settings and Delete still work. A Not started or Complete Winnie can't be given up. Winniebert and the Faces of a Given up Winnie show Snooze; there is no new Mood and no new asset.

## Additions to `01-screen-index.md`

New section:

### Give up · Workspace, Shared View, Overlay, Profile

| # | Frame | Notes |
|---|---|---|
| 23a | Give up · The Winnie menu · 1440 and 390, light / dark | Rename, Duplicate, Settings, divider, Give up, Delete; on a Given up Winnie, Pick up again in Give up's place (German frames too). |
| 23b | Give up · The dialog · 1440 and 390, light / dark, English and German | The kit's modal (a sheet on a phone), confirm held for a second, not in the danger colour; at rest and held halfway. |
| 23c | Give up · The Workspace of a Given up Winnie · 1440 and 390 | Summary with the Given up pill and Pick up again, rows' controls off, Winniebert and Faces at Snooze, the add row locked. |
| 23d | Give up · The Shared View · 390 and 1440 | The summary with the Given up pill; its highlight with the chip “Given up”, and “Paused” when picked up again. |
| 23e | Give up · The Overlay's Total Timer · 1920 × 1080 | Paused and Complete as today, beside Given up (light and dark). |
| 23f | Give up · The Profile's Winnie card · 1440 and 390 | The Given up card beside today's four states; the five state pills in English and German. |

## Additions to `03-components.md`

- **Given up's look** (everywhere): the word, the `flag` icon and Mist — `--color-gone-surface`, `--color-gone-text`, a 2 px `--color-gone-border` ring, no lip (it stands still). Mist already means “not live” in the kit (gone, offline) and none of the four other Winnie states uses it.
- **`state-pill`** — new variant *given up*: Mist with the 2 px Mist ring, `flag`, “Given up” / „Aufgegeben“.
- **`winnie-overflow`** — Rename, Duplicate, Settings, divider, **Give up** (`flag`, not danger), Delete (danger). On a Given up Winnie **Pick up again** (`play_circle`) stands in Give up's place. On a Not started or Complete Winnie the item is left out (not shown disabled: it could never work there).
- **`give-up-modal`** — the kit's modal (480 px; a `sheet` on a phone), like `delete-winnie-modal`: Mist disc with `flag`, the title, one line, Cancel and the held confirm in the plain control colour with `flag` (not Cherry), with the hold line. Copy:
  - EN — title “Give up {name}?”, line “Every timer stops and the Winnie stands still, just as it is now. You can pick it up again any time.”, button “Give up”, “Cancel”; toast after “Given up. Pick it up again whenever you like.”
  - DE — Titel „{name} aufgeben?“, Zeile „Alle Timer stoppen und die Winnie bleibt genau so stehen, wie sie jetzt ist. Du kannst jederzeit weitermachen.“, Button „Aufgeben“, „Abbrechen“; Toast danach „Aufgegeben. Mach weiter, wann immer du willst.“
- **`winnie-summary`** — Given up: the Given up pill before the progress line (desktop) or above Winniebert's row (phone, with “Everything stands still until you pick it up again.” / „Alles bleibt stehen, bis du weitermachst.“); the primary button reads **Pick up again** („Weitermachen“), `play_arrow`; Winniebert at Snooze. Pick up again makes it Paused (no timer restarts).
- **`challenge-row`** — Given up: start/pause, the Win toggle, the Counter, the Loss button and the grip at 45 % and disabled; Faces at Snooze; ⋮ still opens, with Edit, Pin, Reset timer and Delete disabled.
- **`add-challenge-row`** — Given up: locked, with `lock` and “Given up: pick this Winnie up again to add Challenges.” („Aufgegeben: Mach mit der Winnie weiter, um Challenges hinzuzufügen.“).
- **Shared View summary** — the Given up pill above the Total Timer; rows read Paused. Highlight: B01 on the summary with the chip “Given up” („Aufgegeben“), and “Paused” („Pausiert“) when picked up again; the summary's other changes keep the ring alone.
- **`overlay-card`** — Given up: the Total well's disc is Mist with `flag` and a Mist ring, the digits in `--color-gone-text`; the card's chip slot shows a Mist “Given up” chip (20 px, `flag`), the word on stream. No stamp, banner or particles. Picked up again: the chip goes and the well shows Paused.
- **`winnie-card`** (Profile) — Given up: the card in `--color-gone-surface` with a 2 px Mist ring and no lip, the Given up pill, its frozen Total Timer.

## Additions to `04-motion-and-sound.md`

- **Giving up:** every running timer stops with its usual pause (R25's morph on a running row's toggle); the summary's Winniebert drops to Snooze with T08's stage change; no celebration and no sound.
- **Pick up again:** the button's press, then the state change; nothing else moves.
- **Overlay:** the Given up chip scale-pops in with the offline chip's recipe; nothing else.
