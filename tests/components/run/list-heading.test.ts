import type { Globals } from "../support/mount";
import type { RowGauntlet } from "../support/run-rows";
import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import ChallengeHeading from "../../../app/components/challenge/challenge-heading.vue";
import { finish, parkPointer } from "../support/component-checks";
import { MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { page } from "../support/ui-kit";
import { t } from "../support/words";

// The list's heading and the chips its first row wears above its top edge (#821, spec #806 stories 12 and 13): In
// order's Up now and the Pinned tape, each with its tilt, stand clear of "Challenges", in both Looks. The heading and
// the rows 8px apart, as the Workspace's page lays them out (`pages/index.vue`, `ChallengeList`).

/** An In order Gauntlet not yet played: its top row is Up now. */
const IN_ORDER: RowGauntlet = {
  gameMode: "gauntlet",
  lives: 5,
  livesPerChallenge: false,
  inOrder: true,
  runNumber: 1,
  runPlayed: false,
  challenges: [
    challenge(60, SAMPLE_WINNIE.id, { game: "Super Mario 64", spec: "All stars" }),
    challenge(61, SAMPLE_WINNIE.id, { game: "Celeste", spec: "Farewell" }),
  ],
};

/** A Winnie whose top row is Pinned. */
const PINNED = [
  challenge(62, SAMPLE_WINNIE.id, { game: "Elden Ring", spec: "Malenia, no summons", pinned: true }),
  challenge(63, SAMPLE_WINNIE.id, { game: "Hades", spec: "Heat 32" }),
];

/**
 * The heading over the rows, as the Workspace lays them out.
 * @param list the rows
 * @returns the part
 */
function headed(list: ReturnType<typeof challengeList>) {
  return h("div", { "class": "flex flex-col gap-2", "data-list": "" }, [
    h(ChallengeHeading),
    list,
  ]);
}

function lists() {
  return () => page(
    "The list's heading",
    h("div", { style: "max-width:1080px;padding-top:12px;display:flex;flex-direction:column;gap:48px" }, [
      headed(challengeList(IN_ORDER.challenges, "paused", { gauntlet: IN_ORDER })),
      headed(challengeList(PINNED, "paused")),
    ]),
  );
}

/**
 * Every chip above a first row stands below its list's heading.
 * @param canvasElement the part's container
 */
function expectChipsClear(canvasElement: HTMLElement) {
  const listsOnPage = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-list]"),
  ];
  const chips = [
    listsOnPage[0]!.querySelector<HTMLElement>("[data-up-now]"),
    listsOnPage[1]!.querySelector<HTMLElement>("[data-tape]"),
  ];
  listsOnPage.forEach((list, i) => {
    const heading = within(list).getByRole("heading", {
      name: t("workspace.heading"),
    });
    const chip = chips[i];
    expect(chip, `the chip of list ${i + 1}`).not.toBeNull();
    // Its drawn box, tilt included.
    expect(chip!.getBoundingClientRect().top, `the chip of list ${i + 1} reaches the heading`).toBeGreaterThanOrEqual(heading.getBoundingClientRect().bottom);
  });
}

/**
 * Mounts both lists and checks their chips.
 * @param globals the Look
 * @param viewport the size
 */
async function check(globals: Partial<Globals>, viewport: "desktop" | "phone") {
  const canvasElement = await mount(lists(), {
    globals,
    motion: { rate: 0.000001 },
    viewport,
  });
  await parkPointer();
  expectChipsClear(canvasElement);
  await finish(canvasElement);
}

describe("Run/List heading", () => {
  it("up now and the Pinned tape clear the heading, Kawaii", () => check({ look: "kawaii" }, "desktop"));

  it("up now and the Pinned tape clear the heading, Kawaii, phone", () => check({ look: "kawaii" }, "phone"));

  it("up now and the Pinned tape clear the heading, Minimal", {
    tags: ["look:minimal"],
  }, () => check(MINIMAL_GLOBALS, "desktop"));

  it("up now and the Pinned tape clear the heading, Minimal, phone", {
    tags: ["look:minimal"],
  }, () => check(MINIMAL_GLOBALS, "phone"));
});
