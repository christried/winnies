# Asking for a design

Design work for Winnies happens in a thread of the Claude project "Winnies", on the artifact **Winnies Design System** (https://claude.ai/artifact/JkFgSA6jnMszA6WnC8Shpo). This file says how to ask for a design, how the design thread works, and what it hands to the build. The aim is a small prompt and a thread that reads little: the design system is already in the artifact, so a prompt never carries it.

## The flow
1. **The ticket.** A `ready-for-human` issue titled `Claude Design: <what>` holds the prompt (template below). It blocks the build tickets of every screen it names.
2. **The thread.** Chris opens a new thread in the project with the issue's link, or its prompt pasted.
3. **The design.** The thread draws the new pages in the artifact, following "In the design thread" below.
4. **The hand-off.** The thread opens one PR into `staging` with the new pages and the doc lines, links the PR in the thread and resolves the thread. CI does not matter for this PR. The PR goes to the implementation agent.
5. **Afterwards.** Once a feature is built and released, its frames are removed from the artifact and from `frames/`, in the release's cleanup: the app is then the reference. Only `00 Design System`, `Cursors` and frames of unbuilt features stay.

## The prompt
Short, and only what the thread can't find itself. The open `Claude Design:` issues (#733, #716, #710, #696, #687, #681) are written this way. Use the glossary's words (`GLOSSARY.md`) for every UI thing. Leave out the design system, the brand, colours, fonts, the material: the thread reads them from the artifact. Aim for 150–400 words.

```md
Design in the artifact "Winnies Design System" (https://claude.ai/artifact/JkFgSA6jnMszA6WnC8Shpo). Read its `project/README.md`, `00 Design System` and only the pages under **Start from**; the UI words are in the repo's `GLOSSARY.md`.

**Goal:** <one sentence: what the Owner or Viewer can do after this>

**Spec / tickets:** #<spec>, #<ticket>, #<ticket>

**Design these cases** (one page each, light and dark):
- 31a · <Surface> · <case> · 1440
- 31a-phone · the same at 390
- 31b · …

**Rules that change the look** (from the spec; nothing else):
- <limit, state, what is locked when, what a Viewer sees …>

**Words:** <new UI strings, English; German where the frames must show it>

**Start from:** <existing pages to copy, e.g. 04c (desktop Workspace), 04-phone, 23d (Shared View), 23e (Overlay), 21d (Profile)>

**Out of scope:** <what not to draw>

**Hand-off:** PR into staging as in docs/design_handoff_winnies/PROMPTING.md.
```

Frame IDs: the issue names its series (open requests hold 25 to 30); a new request takes the next free one from `01-screen-index.md`. One request, one series.

## In the design thread
Keep the reading small; this is where the tokens went before.
- Read the artifact's `project/README.md`, `00 Design System` and only the pages the prompt names under **Start from**. Never list or read the whole artifact.
- Read a big page into a file and search it (`grep`), rather than into the conversation. Pages built from the kit are small; the older ones (01-phone … 24d) are 100–500 KB of inline styles.
- Build every new page from `phone/winnies-tokens.css` and `kit/winnies-kit.css` classes, on the skeleton at the bottom of `00 Design System`. Inline styles only for what the kit lacks. A piece that will come back goes into the kit and gets a specimen on `00 Design System`.
- Draw only the cases the prompt lists. No extra explorations, variants or languages unless asked.
- Write each page once and publish. No screenshots, no reading back, no re-rendering, unless Chris asks.
- Add the new pages to `project/compat.json` (`pages`) and to the artifact's `README.md` table.
- Questions the spec leaves open go into the PR, not into extra frames.

## The hand-off PR
One PR into `staging`, branch from `staging`, docs only:
- `docs/design_handoff_winnies/frames/<id>.dc.html` for every new page, the same bytes as in the artifact. A changed `kit/winnies-kit.css` or `00 Design System.dc.html` too.
- `01-screen-index.md`: one row per new frame, in a section for the feature, and the next free frame ID.
- `03-components.md` / `04-motion-and-sound.md`: only for a new piece or a new moment.
- `08-open-questions.md`: what the design assumed and the spec didn't settle.
- New tokens (a palette, a Look, player colours): a table in `02-tokens.md` with each name and its light and dark value. On the pages they sit in a `<style>` block of their own; the build ticket moves them into `app/assets/css/winnies-tokens.css`.
- New fonts or pictures: their files under `assets/`, with the licence.
- New UI strings: a table in the PR body, English and German (the Owner addressed with "du"); the build puts them into `i18n/locales/`.
- The PR body: what was designed, the frame IDs, `Closes #<the Claude Design issue>`, and every text, rule or entry the design adds or changes against the spec (the spec wins; Chris decides).

`frames/phone/winnies-tokens.css` never changes in a design PR: it follows the app's file, which only a build changes.
