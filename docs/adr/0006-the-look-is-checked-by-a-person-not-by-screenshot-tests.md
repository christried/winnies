# The look is checked by a person, not by screenshot tests

Superseded in part by ADR 0015: the stories and Storybook are gone; the run stays as the component run (`pnpm test:components`), whose check `components` takes the place of `stories`. No screenshot is taken, as below.

Winnies has no screenshot tests. The maintainer checks the look of built work on staging and calls out what is wrong. This supersedes the comparison half of ADR-0004: no story is compared with a baseline, and no baseline is committed. The stories stay, and so does the run that renders every story, runs its play function and runs axe on it.

After R4 (#432) the comparison cost more than it caught. It made about 2,250 checks and took 21 to 24 minutes per pull request, the repo held about 1,350 baseline pictures, and three rounds of R4 went into pictures that differed for reasons that were not the app's look: a held animation that painted differently from run to run, and one pixel of a tilted CSS pattern that differed between two machines in the same image. The maintainer's other two apps have no screenshot tests and are developed without the look breaking unnoticed.

Rejected: comparing only the full-frame stories with a tolerance of a few pixels (fewer pictures, but baselines still have to be drawn in the pinned image and redrawn on every deliberate change); a per-variant matrix alone (faster, the same upkeep); comparing nightly on `redesign` (a broken look is flagged a day late, and the upkeep stays).

## Consequences

- The story run is the `stories` job. It runs on a pull request into `redesign` or `main` and is a required check there. It does not run on a pushed branch or inside a spec's branch. A ticket runs its own story files locally before it is handed over. (Superseded by ADR 0015: the component run is the `components` job, on a pull request into `staging`, `next` or `main`, and a ticket runs its own component tests locally before it is handed over.)
- A frame story runs in the light and dark of its own Dialect and in the run that emulates the browser's reduced-motion setting. A component story runs in every theme and Dialect, because axe's contrast check depends on both. (Superseded by ADR 0015: the same holds for a frame's and a component's test in the component run.)
- The story run needs no pinned image and runs on a bare machine (ADR 0015: so does the component run). The pinned Playwright image of ADR-0004 stays for the e2e tests and for capturing the Landing's hero clip.
- An implementer still compares its story with the handoff frame by eye and logs a deliberate difference in `docs/design-deviations.md`. No picture is committed. (Superseded by ADR 0015: with no stories, an implementer compares the built part with the handoff frame by eye.)
- A change to the look that no play function and no axe rule notices reaches staging unflagged. That is accepted.
- The closed specs that ask for screenshots (#257 § 9, #432's testing decisions) are not edited; this ADR overrides them.
