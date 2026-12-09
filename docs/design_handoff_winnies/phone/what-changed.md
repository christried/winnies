# What changed, and why (December 2026)

Each part started from today's builds (the app's Storybook on 9 December 2026). This lists what the new frames do differently, and why. New features are listed as new.

## Part 1 · The Workspace on a phone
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

## Part 2 · The Profile on a phone
1. **The state pill moved above the name on a Winnie card.** Beside the name it squeezed a 30-character name into three lines.
2. **The Avatar's choices are a list, not a segmented pill.** The pill wraps at 390 px and leaves “Initial” alone on a row.
3. **A linked account's date has its own line.** Beside Unlink it wrapped into two.
4. **Delete account's confirm is a sheet** (part 1's rule for every dialog), still held for a second.
5. **The nav is part 1's**: the wordmark, the cog and the Avatar, 44 px each, in a 70 px card.

Kept: the order of the parts, the Display name's full-width Save, the upload's preview step, the danger look of Delete account.

## Part 3 · The Shared View on a phone (Broadcast)
1. **Game names and Win Conditions are never cut.** Today a row wraps them to two lines and cuts the rest (#435); a Viewer has no edit card to read the rest, so they wrap in full.
2. **“View only” keeps its word** beside the eye, in English and German; the wordmark is 20 px to make room. The eye alone said little.
3. **The summary fits the phone.** Today it runs 31 px past the screen.
4. **Play this myself! is a sheet** with full-width buttons, one step under the other.
5. **The Reconnecting banner keeps Retry now on its line.**
6. **Rows read the same everywhere**: status chip, Losses, Counter and Note on one wrapping line, the Challenge Timer always at the right.

Kept from today's builds: the one-row header, the banner's place above the header, the 16 px page sides, Copy link in the header, the Complete card under the summary.

## Part 4 · The change highlight in the Workspace (desktop and phone) — new
1. **The Workspace now shows a change made on another device** with the Shared View's highlight (B01): the ring, the changed digits' hop and a chip on the row saying what changed (87 → 88, Started, Won, 2 → 3 losses…). Today the Workspace updates silently, so an Owner with two devices can't tell what moved.
2. **The chip is the Workspace's clay**: an upright Butter pill with the `devices` icon, not Broadcast's tilted gold sticker, and it never covers the game's name or the toggles.
3. **Screen readers hear one sentence** per change through the polite live region.

## Part 5 · Giving up a Winnie — new
1. **A fifth Winnie state, Given up** („Aufgegeben“): Mist, the flag, the word. It ends a Running or Paused Winnie without deleting it; Not started and Complete Winnies can't be given up.
2. **The Winnie menu** gains Give up (not a danger item: nothing is lost) and, on a Given up Winnie, Pick up again. Where it can never apply, it is left out, not greyed.
3. **The Give up dialog** is the kit's modal with a held confirm in the plain control colour.
4. **Everything stands still**: rows' controls off at 45 %, the add row locked with its reason, Winniebert and the Faces at Snooze. Pick up again makes the Winnie Paused; nothing restarts by itself.
5. **The Shared View, the Overlay and the Profile** show Given up in words too (chips, the Overlay's chip slot, the Profile card).

## Part 6 · Profile sort and filter — new
1. **Filter chips** in the choice group's look, several at once, with All; a chosen chip differs in shape and icon, not only colour.
2. **A sort button** with four orders; Last played stays the default, so today's order is unchanged until someone picks another.
3. **A count line** (“3 of 6 shown”) in a live region, and a no-match state with Show all.
4. **On a phone the chips wrap** in their well and the sort menu is a sheet; nothing scrolls sideways.

## Part 7 · Wider Winnie settings and Create Winnie
1. **800 px instead of 520**, with groups in two columns (heading and line on the left, settings on the right). Today every description wraps into a narrow column.
2. **One list per group** instead of a raised card for every setting inside a card for each section.
3. **A fourth Discord message, When you give up** — new, off by default.
4. **With Track losses off, the Loss message stays visible**, dimmed, with “Turn on Track losses to use this.”. Today it disappears, so an Owner can't find it.
5. **The header and footer stay put**; only the groups scroll.
6. **Create Winnie's closed Advanced settings says what you get**: “Losses off, no Discord. You can change both later in Winnie settings.”
7. **Room for a later Players group** as one more group, no tabs.
8. **On a phone** the groups stack; the saved webhook's buttons stack too.

## Part 8 · Three more cursors — new
1. **Help, not-allowed and progress** in the same clay as the other six. Today these fall back to the system's.
2. **Help and progress share a smaller arrow** whose tip and hotspot match the arrow cursor, so nothing jumps.
3. **Progress is still**: a cursor image can't turn.
4. **No wait cursor**: Winnies never blocks the whole page.

## Across every part
- **Nini is now Winniebert everywhere** in the hand-off (text, file names, tokens, attributes), as in the app.
