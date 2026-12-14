# Storybook goes, and component tests run in Vitest's browser mode

Storybook is removed from Winnies (#769): no `.storybook/`, no `stories/`, no `/storybook/` on staging and next, no `pnpm storybook`, no Storybook dependencies. What the story run checked stays: every component and page part that had a story gets a component test that mounts it in a real Chromium through Vitest's browser mode, runs what its play function did, and runs axe on it. The variants stay too: the three Dialects in light and dark, the reduced-motion run, German, and Minimal where a part has a Minimal form. The required check `stories` becomes the component check.

The stories were the catalog of the pieces and the seam of every spec's component tests. The catalog has little purpose left: the design lives in Claude Design, and staging and next show the real thing. The story run itself is already Vitest's browser mode behind Storybook's Vitest plugin, so the tests keep their runner, their browser and axe, and lose the Storybook layer that each change had to keep building: the Nuxt shims for Storybook, the toolbar globals per variant, the dependency-optimization workarounds and the Storybook build in CI.

Rejected: keeping Storybook for the tests alone (its upkeep is the cost, not the catalog); moving the component checks into the e2e tests (slower, and a part's states would need a whole page to reach); dropping the component checks (axe in every Dialect and Theme catches what nobody sees on staging).

## Consequences

- This supersedes ADR-0006's sentence that the stories stay and so does the story run: the run stays as the component check, the stories go. No screenshot is taken, as ADR-0006 says.
- The spec that removes Storybook ports every story's play function to a component test before deleting the story, and the count of checked parts and variants does not drop.
- Specs from then on name the component seam, not the story seam. Specs still open when it lands rewrite their story tests as component tests.
- The test that checked Storybook's tokens goes with Storybook; a check of the tokens in the component run takes its place if the component setup loads them separately.
- ADR-0013's `/storybook/` on next and staging goes.
