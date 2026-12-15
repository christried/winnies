import type { Look } from "../../../shared/constants";
import type { FixtureChallenge } from "../support/run-fixtures";
import type { RowGauntlet } from "../support/run-rows";
import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import ChallengeHeading from "../../../app/components/challenge/challenge-heading.vue";
import { parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { t } from "../support/words";

// The heading above the Challenge list (spec #806 stories 12 and 13, #821): the chips that stick out above a row, In
// order's "Up now" and the Pinned tape, tilted as they are, never reach "Challenges" when they sit on the first row, in
// either Look. The heading and the list stand in the Workspace's column as `app/pages/index.vue` lays it out (`gap-2`).

/** An In order Gauntlet whose first row is Up now. */
const IN_ORDER: RowGauntlet = {
  gameMode: "gauntlet",
  lives: 5,
  livesPerChallenge: false,
  inOrder: true,
  runNumber: 1,
  runPlayed: false,
  challenges: [
    challenge(70, SAMPLE_WINNIE.id, { game: "Super Mario 64", spec: "All stars" }),
    challenge(71, SAMPLE_WINNIE.id, { game: "Celeste", spec: "Farewell, golden strawberry" }),
  ],
};

/** A list whose first row is Pinned. */
const PINNED: readonly FixtureChallenge[] = [
  challenge(72, SAMPLE_WINNIE.id, { game: "Elden Ring", spec: "Malenia, no summons", pinned: true }),
  challenge(73, SAMPLE_WINNIE.id, { game: "Hades", spec: "Heat 32" }),
];

/** The cases: a chip on the first row, in each Look. */
const CASES: { name: string; chip: string; look: Look; list: () => ReturnType<typeof challengeList> }[] = (["kawaii", "minimal"] as const).flatMap(look => [
  {
    name: `Up now, ${look}`,
    chip: "[data-up-now]",
    look,
    list: () => challengeList(IN_ORDER.challenges, "paused", { gauntlet: IN_ORDER }),
  },
  {
    name: `the Pinned tape, ${look}`,
    chip: "[data-tape]",
    look,
    list: () => challengeList(PINNED, "paused"),
  },
]);

describe("Run/List heading", {
  tags: ["look:minimal"],
}, () => {
  for (const { name, chip, look, list } of CASES) {
    it(`${name}: the first row's chip stays clear of the heading`, async () => {
      const canvasElement = await mount(() => h("main", { class: "mx-auto flex max-w-270 flex-col gap-2 p-4" }, [
        h(ChallengeHeading),
        list(),
      ]), {
        globals: { look },
        motion: { rate: 0.000001 },
      });
      await parkPointer();
      const heading = within(canvasElement).getByRole("heading", {
        name: t("workspace.heading"),
      });
      const sticker = canvasElement.querySelector<HTMLElement>(chip);
      expect(sticker, `the first row shows ${chip}`).not.toBeNull();
      // The heading's whole line, and the chip's box with its tilt (a rotated element's box holds its corners).
      const headingBottom = heading.parentElement!.getBoundingClientRect().bottom;
      const chipTop = sticker!.getBoundingClientRect().top;
      expect(chipTop, "the chip reaches into the heading").toBeGreaterThanOrEqual(headingBottom);
    });
  }
});
