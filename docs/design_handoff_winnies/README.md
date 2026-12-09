# Winnies design hand-off

The look of Winnies as it is today, plus the designs of features not built yet. Nothing older: the style explorations, the first prototypes, the 6a/6b proposals and their screenshots were removed on 2026-12-09 (git history has them).

**Source of truth, in order**
1. The app on staging, for everything already built. Tokens: `app/assets/css/winnies-tokens.css`. Pieces: `app/components/ui/`. Words: `i18n/locales/`.
2. `frames/00 Design System.dc.html` and `frames/kit/winnies-kit.css`: the same look as a page, for designing on.
3. The frames of features not built yet (`01-screen-index.md`).
4. The written rules below.

Where the app differs from an older design on purpose, `../design-deviations.md` says why. That file names prototypes that no longer exist; read its entries as a record of how the app is.

## What is here
| File | What's in it |
|---|---|
| `PROMPTING.md` | How to ask for a new design, and the hand-off from a design thread to a build. **Start here for design work.** |
| `01-screen-index.md` | Every frame that exists, by ID, and where each built surface lives in the code. |
| `02-tokens.md` | Token layers, theme, dialects, reduced motion, Tailwind usage, the quick reference. |
| `03-components.md` | Every component: name, variants, states, tokens. |
| `04-motion-and-sound.md` | Easings, keyframes, the moment table (IDs used across the code), sound cues. |
| `05-assets.md` + `assets/` | Wordmark, favicons, Winniebert, faces, Material Symbols, brand marks, fonts. |
| `07-accessibility.md` | Contrast, non-colour cues, screen readers, focus order. |
| `08-open-questions.md` | Assumptions the app is built on, and the design questions still open. |
| `cursors/` | The nine clay cursors (`cursors.md`; the app's tests read it). |
| `frames/` | The design pages: `00 Design System`, the 1.7 phone and give-up frames, the Catalog frames. Same files as the Claude artifact "Winnies Design System". |

## Core rules (the short version)
- **Material:** matte pastel clay. Raised things sit on a solid lip (unblurred offset shadow in a darker tint) and a soft drop; wells are inset; a press sinks by the lip height. Pills or radii of 30 px and more; nothing sharp.
- **Colour:** Milk page with polka dots, cocoa ink. Bubblegum = running/primary, Matcha = Won, Lilac = Pinned, Butter = Complete and counters, Sky = untouched. Dark is cocoa night; the pastels stay pastel. Never white text on a pastel.
- **Type:** Mochiy Pop One for display, game names, buttons and every digit; M PLUS Rounded 1c for text. Timers use fixed character slots.
- **Dialects:** Workspace (calm), Broadcast (Shared View and Overlay: no hover, keyline, bigger, no Winniebert), Showcase (Landing and Changelog: deeper lips, everything jellies).
- **States** always pair colour, icon and word.
- **Motion** in three tiers (Ambient, Responsive, Celebratory); only transform, opacity and filter; reduced motion turns all of it off and every state still reads.
