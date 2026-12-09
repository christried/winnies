# Phone layouts · Part 2 · The Profile

The Profile has no frame in the hand-off yet (#612–#616 are own builds). These are its first frames, at 390 px; the desktop Profile stays as built until part 6 adds the filter row on both widths.

## Additions to `01-screen-index.md`

New section:

### Profile (`/profile`) · dialect Workspace

| # | Frame | Notes |
|---|---|---|
| 21a-phone | Profile | The whole page at 390 px, top to bottom: Your Winnies (one card per Winnie, every state), Display name with its field and the saved line, Avatar (sign-in picture chosen; the initial in the German frame), Linked accounts (Discord and Twitch), Delete account. Light, dark, Deutsch. |
| 21b-phone | Profile · Avatar, upload | The preview of an uploaded picture with Save picture and Cancel; then the uploaded picture chosen, with Remove picture. |
| 21c-phone | Profile · Delete account | The confirm as a sheet, held for a second; at rest and half held. |

## Additions to `03-components.md`

New entries (the Profile's parts as built, with their phone layout):

### `winnie-card` (Profile)
One link into the Workspace for each of the Owner's Winnies. **Phone:** one column; the card's top line holds the state pill (word and icon) and a chevron; the Winnie's name follows in full (display 20 px, wraps, breaks a word only if it must); then the progress bar with “n / m won”; then the dates (“Created …”, “Last played …” or “Never played”) at the left and the Total Timer (22 px) at the right. **States:** Running (Pink, `timer`), Paused (sunken, `pause`), Not started (sunken, muted, `radio_button_unchecked`), Complete (Butter, `emoji_events`); part 5 adds Given up.

### `profile-section`
The Profile's card: heading (display 24 px), a muted lead, then the part's controls. Delete account's heading is in `--color-danger-text`.

### Avatar choice (`choice-group`, phone form)
Below 640 px the Avatar's choices (Sign-in picture, Uploaded picture, Initial) are a list of 52 px rows, each with a radio dot, inside a well, instead of the segmented pill, which wraps on a phone and leaves “Initial” alone on a second row. The chosen row is the raised control with the focus-coloured dot.

### Linked account row
Brand mark (40 px, the brand's official mark), the service's name and Unlink (or Link) on one line; “Linked since …” on its own line under them, so it never wraps beside the button (German “Verknüpft seit …” too).

Delete account's confirm is the `sheet` form of the Delete Winnie modal, held for a second, with the hold line under it (part 1).

## Additions to `04-motion-and-sound.md`

Nothing moves differently on the Profile.

## What changed from today's phone builds, and why

1. **The state pill moved above the name on a Winnie card.** Beside the name it squeezed a 30-character name into three lines.
2. **The Avatar's choices are a list, not a segmented pill.** The pill wraps at 390 px and leaves “Initial” alone on a row.
3. **A linked account's date has its own line.** Beside Unlink it wrapped into two.
4. **Delete account's confirm is a sheet** (part 1's rule for every dialog), still held for a second.
5. **The nav is part 1's**: the wordmark, the cog and the Avatar, 44 px each, in a 70 px card.

Kept: the order of the parts, the Display name's full-width Save, the upload's preview step, the danger look of Delete account.
