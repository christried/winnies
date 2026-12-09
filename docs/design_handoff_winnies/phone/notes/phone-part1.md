# Phone layouts · Part 1 · The Workspace

Below 640 px the Workspace takes the phone layout drawn on the `*-phone` pages; from 640 px up nothing changes. Frames are 390 × 844, light and dark; taller frames mark where the first 844 px end.

## Additions to `01-screen-index.md`

New section after “Workspace”:

### Workspace on a phone (below 640 px) · dialect Workspace

| # | Frame | Notes |
|---|---|---|
| 01-phone | Workspace · Loading | The skeleton, only after 200 ms: summary, then rows in their three-line shape. |
| 02-phone | Workspace · Welcome, no Winnies yet | The first sign-in: name the first Winnie right there. |
| 03-phone | Workspace · No Challenges | Start is off until there is a Challenge; the empty card points up to the add row. |
| 04-phone | Workspace · Mid-run | Every row state in one Winnie, scrolled to the end: Pinned and running, Counter, Counter with Losses, Not started with a Note, 80-character game and Win Condition (cut), Won with a Note, Won past its Target. |
| 04b-phone | Workspace · Add row | At rest with the Counter on; with the keyboard open while typing a game. |
| 06a-phone | Workspace · Rename the Winnie in place | The name becomes the field, with Cancel and Save, keyboard open. |
| 06b-phone | Workspace · Edit card | Every field (game, Win Condition, Counter and Target, Note); with the keyboard open, Cancel and Save ride on the keyboard. |
| 07-phone | Workspace · Dragging a row | Held by its grip, carried up, the slot showing where it lands. |
| 08a-phone | Workspace · Menu, Winnie picker | A sheet: the Winnies, Create Winnie under the list. |
| 08b-phone | Workspace · Menu, Share | A sheet: Shared View and Overlay links, Copy and Copied!. |
| 08c-phone | Workspace · Menus, Settings (cog) and Account | Theme, Reduce motion, language; the account. |
| 08d-phone | Workspace · Menu, Winnie | Rename, Duplicate, Settings, Delete. |
| 08e-phone | Workspace · Menu, Challenge | Named after the game; Delete under the divider. |
| 09-phone | Workspace · Full, 50 Challenges | Top, middle and end; the add row locked. |
| 10-phone | Workspace · Complete | Winniebert at Party, Complete area first, Matcha Total Timer. |
| 11-phone | Workspace · Offline banner and toasts | Banner under the nav; full-width toasts at the bottom. |
| 11-de-phone | Workspace · Deutsch on a phone | The tightest frames in German. |
| 13a-phone | Workspace · Create Winnie, Advanced settings | A sheet, top and scrolled to the end. |
| 14a-phone | Workspace · Delete Winnie | A sheet; the confirm held for a second, at rest and half held. |
| 16b-phone | Error page · Something went wrong | Signed in, with the ref, Try again and Report an issue. |
| 20a-phone | Workspace · Winnie settings | Losses and Discord notifications as groups, webhook field, top and scrolled. |
| 20b-phone | Workspace · Duplicate (the Copy dialog) | Name the copy, Comes with you, Starts fresh, held Duplicate. |
| 20c-phone | Workspace · Delete Challenge | A sheet; the confirm now held for a second. |
| 20d-phone | Workspace · Still running? | Pause and Keep running. |
| 20e-phone | Workspace · What’s new | Releases not seen yet, Full changelog, Got it. |

## Additions to `03-components.md`

New component, the one a phone needs:

### `sheet` (phone only)
A bottom sheet: the kit's surface docked to the bottom edge, full width, `30px 30px 0 0` radius, a 40 × 5 grabber, over `--color-scrim`. It holds what a `menu` or a `modal` holds on desktop: below 640 px every menu (picker, share, cog, account, Winnie, Challenge) and every modal opens as a sheet. **Header:** optional 44 px icon disc, title in the display face at 22 px (wraps on whole words, never breaks inside a word), optional subtitle, close 44 px. **Body** scrolls inside the sheet when taller than the screen; the sheet is at most 800 px tall. **Actions** stack full width, the confirm lowest (nearest the thumb), the secondary above it. Esc, the scrim and the close button close it; a swipe down on the grabber closes it too. Focus is trapped as in `modal`. Tokens: `--color-surface`, `--color-scrim`, `--color-border` (grabber), `--color-drop-strong`.

Changes below 640 px:

- **`site-nav`** — one row, 70 px tall, so the 44 px buttons and their lips sit inside the card with room around them: wordmark at 65 %, the Winnie picker (the current name, cut with an ellipsis; no running icon, the summary shows that), Share (44 px, Pink), the cog (44 px), the Avatar (44 px). Create Winnie is not in the nav on a phone: it sits at the foot of the picker and in the welcome. Every control is 44 px (today 38 px).
- **`winnie-picker`** — a sheet; the list scrolls inside it, Create Winnie (Pinned, full width) stays under the list.
- **`share-menu`**, **settings (cog)**, **`account-menu`**, **`winnie-overflow`**, **`challenge-overflow`** — sheets; items are 52 px tall.
- **`winnie-summary`** — one column inside the card: Winniebert (80 px) beside the name (display 28 px, up to two lines), the progress line full width, the Total Timer well full width (84 px, digits 50 px), then Start/Pause Winnie (56 px, the rest of the row) and the Winnie menu (56 px). Nothing is wider than the phone (today the card ran 35 px past the screen).
- **`inline-edit`** (rename) — on a phone the field gets Cancel and Save buttons under it (44 px), because a phone has no Esc; Done on the keyboard and leaving the field still save.
- **`challenge-row`** — up to three lines, always in the same places: (1) grip, Face (44 px), game and Win Condition (each one line, cut with an ellipsis), the Note button, ⋮; (2) the play bar: the Challenge Timer on the left; on the right, where the thumb is, the Loss button (when the Winnie tracks Losses), start/pause and the Win toggle (48 px each); (3) only when the Challenge has a Counter: the Counter, centred. The grip is always in sight. Radius 30 px.
- **`loss-counter`** — on a phone the button is the broken heart and the count (display 16 px), at least 60 px wide; the word (“losses”, „Niederlagen“) stays in its accessible name. It sits in the play bar, before start/pause.
- **`counter`** — − and + are 44 px.
- **`drag-handle`** — always in sight; 30 × 44 px; `touch-action: none` on the grip only, so a drag starts from the grip and a swipe anywhere else scrolls the page. While a row is held near the top or bottom edge, the list scrolls by itself.
- **`add-challenge-row`** — game and Win Condition one under the other, the Counter switch with its Target on the next line, Add Challenge on its own line, full width. With the keyboard up the page scrolls the add row to the top of what is left; the keyboard's Next goes to the Win Condition, Done adds.
- **Edit card** — fields one under the other; no “Enter saves, Esc cancels” line on a phone. With the keyboard up, Cancel and Save sit on top of the keyboard and the card scrolls behind them.
- **`completion-area`** — comes before the list, under the summary, so Share the win is on the first screen.
- **`toast-stack`** — full width with 12 px sides at the bottom; actions and dismiss 44 px.
- **Hold button** (`UiHoldButton`) — on a phone a line under it always reads “Hold for a second to confirm” (German „Zum Bestätigen eine Sekunde halten“). On desktop that is a bubble after a press too short; on a phone it is information. **Delete Challenge's confirm is now held too.**
- **`welcome`** — heading 28 px; the Owner's name wraps on whole words.

## Additions to `04-motion-and-sound.md`

- **Sheets** enter with R06's timing turned into a slide: `translateY(100%) → 0` over `--dur-modal` with `--spring-soft`, the scrim fading in over `--dur-fast`; they leave with `--ease-in` over `--dur-fast`. Under Reduce motion they appear and go at once. Menus that are sheets use this instead of R04/R05.
- **C02 on a phone:** the rain is 24 particles (desktop: 2 × `--particle-count` = 48) and Winniebert's burst 30 (desktop 50); C01's fountain keeps 24. A 390 px screen is a quarter of the desktop's area, and fewer particles keep the moment readable.
- **Drag on touch:** R19–R21 as on desktop; the list scrolls itself near the edges while a row is held.
- Everything else is the desktop's motion, unchanged.

## What changed from today's phone builds, and why

1. **The nav's buttons are 44 px, not 38 px**, and Create Winnie moved into the picker (and the welcome). Every control must be 44 px to tap; to make room, the one action that already lives in the picker left the nav. The picker now shows the Winnie's name instead of only a caret.
2. **Menus and dialogs are sheets from the bottom.** Today's centred modal left 250 px for its title (“Delete Kitty vs. the world?” broke into four lines, and the dimmed name behind it into single letters); popovers hung from the top, out of thumb reach. Sheets get the full width, their actions sit where the thumb is, and the confirm is lowest.
3. **Every row has the same lines.** Today the controls wrap wherever they fall: Celeste's play bar sits beside its name, Super Mario 64's splits over two lines, the Won rows' over three. Now the play bar (timer, Losses, start/pause, win) is always the second line, its buttons on the right, and the Counter, centred, is the third.
4. **The summary fits the phone.** Today it runs 35 px past a 390 px screen, so the page scrolls sideways. Now the Total Timer and the buttons take the full width, one under the other.
5. **The Loss button is the broken heart and the count**, in the play bar; its word is its accessible name. In German “31 Niederlagen” would not fit beside the other buttons.
6. **Rename has Cancel and Save on a phone**, which has no Esc.
7. **The edit card keeps Cancel and Save above the keyboard**, and drops “Enter saves, Esc cancels”.
8. **Add Challenge is on its own full-width line** in the add row.
9. **Delete Challenge is held for a second**, like Delete Winnie: on a phone the confirm sits where the thumb rests.
10. **Held confirms say “Hold for a second to confirm” under the button**, all the time, on a phone.
11. **The welcome's name no longer breaks inside a word.**
12. **The Complete area comes first**, before the list.

13. **The ellipsis is Nunito's, on the baseline** (#525), as in the app: Mochiy and M PLUS Rounded draw it as raised dots.

Kept as they are: the one-row nav idea, the Copy dialog's content and its held Duplicate, the grip always in sight on touch, the offline banner's place, the page's 16 px sides.
