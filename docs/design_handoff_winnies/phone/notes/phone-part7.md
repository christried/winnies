# Part 7 · Wider Winnie settings and Create Winnie's Advanced settings (desktop and phone)

Today Winnie settings is a 520 px modal (`UiModal`, 660 px when `wide`) with a raised card for every setting inside a card for each section, so every description wraps into a narrow column. Part 7 widens it to 800 px, gives it groups, adds the fourth Discord message, and gives Create Winnie's Advanced settings the same layout.

## Additions to `01-screen-index.md`

| # | Frame | Notes |
|---|---|---|
| 20a | Workspace · Winnie settings, wider · 1440, light / dark, English and German | Discord not set up; webhook saved with three messages on; Track losses off; with a later Players group as a dashed placeholder. |
| 13a | Workspace · Create Winnie, wider · 1440 | Advanced settings closed (with its one-line summary), open, open and scrolled to the end; English and German. |
| 20a-phone | Workspace · Winnie settings · 390 (replaces Part 1's) | Not set up, webhook saved, Track losses off; top, scrolled, end; German. |
| 13a-phone | Workspace · Create Winnie, Advanced settings open · 390 (replaces Part 1's) | Top, scrolled, end; German. |

## Additions to `03-components.md`

- **`UiModal` size `wide-settings`** (new): 800 px, `max-height: calc(100vh - 80px)`, radius 48. Header (52 px disc, 30 px title, line, ×) and footer stay put, divided from the body by a 2 px `--color-border` line; only the body scrolls. Footer right-aligned: Done (control) for Winnie settings; Cancel (ghost) and Create Winnie (primary) for Create Winnie.
- **`settings-group`** (new): one per subject, stacked, divided by a 2 px line, 24 px above and below.
  - ≥ 640 px: two columns. The left one is 220 px: the heading (22 px display), one line (14 px muted) and an optional status pill. The right one takes the rest (484 px at 800), 32 px apart.
  - < 640 px: the same parts stacked, the settings at full width.
  - Groups today: **Losses** („Niederlagen“, line “Count the tries that didn’t work out.” / „Wie oft ein Versuch nicht geklappt hat.“) and **Discord notifications**. A later **Players** group is added as a third group the same way; no tabs.
- **`setting-list`** (replaces a card per setting): one raised list (`--color-surface-raised`, `--shadow-raised`, radius 26, 14 px side padding) per group. Rows are at least 64 px and divided by 2 px lines:
  - a 40 px disc
  - the title (16 px heavy) with its line (14 px)
  - the word On / Off and the switch; the whole row is the switch's tap area.
- **Discord messages' discs** take their event's colours: Won (won surface, `check_circle`), the finish (complete surface, `emoji_events`), Loss (danger surface, `heart_broken`), give up (Mist, `flag`).
- **New message — When you give up** („Wenn du aufgibst“): line “Once, when you give up this Winnie.” („Einmal, wenn du diese Winnie aufgibst.“). Off by default, like the other three. “Send a message when…” counts it in “{n} on”.
- **Changed — the Loss message with Track losses off**: it stays in the list, dimmed and off, with `info` and “Turn on Track losses to use this.” („Schalte „Niederlagen zählen“ ein, um das zu nutzen.“). Today it is hidden, so an Owner can't find it.
- **Webhook, not set up**, desktop: the label row (“Webhook URL” and “Where do I find this?” ↗), then the field and Save webhook on one line. On a phone the button sits under the field at full width.
- **Webhook, saved**, desktop: the hidden address (sunken pill with `lock`), then Send test message (primary), Replace webhook (control) and Remove (ghost) in one row of 46 px buttons; the row wraps in German. On a phone, Send test message runs full width, with Replace webhook and Remove under it.
- **Create Winnie**: the name field and the daily-quota line, then the Advanced settings toggle (`tune`, chevron, `aria-expanded`). Closed, it says what you get: “Losses off, no Discord. You can change both later in Winnie settings.” („Niederlagen aus, kein Discord. Beides kannst du später in den Winnie-Einstellungen ändern.“). Open, it shows the same groups as Winnie settings (`settings-group` with the first divider).

## Additions to `04-motion-and-sound.md`

- Nothing new: the modal and sheet open with today's motion, switches flip with today's switch motion, and Advanced settings expands with the disclosure's height ease.
