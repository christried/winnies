import type { Component, VNode } from "vue";
import type { Globals } from "../support/mount";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { cloneVNode, defineComponent, h, nextTick, ref } from "vue";
import ChallengeHeading from "../../../app/components/challenge/challenge-heading.vue";
import PlayerBench from "../../../app/components/player/player-bench.vue";
import WinnieResetNote from "../../../app/components/winnie/reset-note.vue";
import { ENTRANCES_HAD, usePageEntrance } from "../../../app/composables/use-page-entrance";
import { WORKSPACE_ENTRANCE } from "../../../app/utils/motion/entrance";
import { resetNote } from "../../../app/utils/reset";
import { winnieState } from "../../../shared/utils/winnie-state";
import { useState } from "../nuxt/stubs";
import { addRowHarness } from "../support/add-row-harness";
import { MINIMAL_GLOBALS } from "../support/minimal";
import { replayButton } from "../support/motion-kit";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { added, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeRow } from "../support/run-rows";
import { SHARED_SAMPLE } from "../support/shared-fixtures";
import { sharedFrame } from "../support/shared-frame";
import { step } from "../support/step";
import { summaryHarness } from "../support/summary-harness";
import { team } from "../support/team";
import { t } from "../support/words";

// The pages' entrance in both Looks (#729, #821): every part that comes in under Kawaii comes in under Minimal, the
// Workspace's Reset note and add row among them, and under reduced motion every part is there at once. The Workspace's
// parts as `pages/index.vue` and `ChallengeList` lay them out, under its start (`WORKSPACE_ENTRANCE`); the Shared View as
// it is, under the start of `pages/s/[segment]/index.vue`. "Replay after a reload" mounts the page anew as a fresh page
// load would; "Replay after coming back" mounts it anew in the same page load.

/** Tall enough that every part is in view at the start: the Workspace brings in only those (`firstScreen`). */
const TALL = { width: 1440, height: 2400 };

/** How long a part may take to come in, on a busy machine. */
const COMES_IN = 10_000;

/**
 * A page under its entrance, with its replays.
 * @param page the page's name in the entrance's turns
 * @param start how the entrance starts
 * @param parts the page's parts
 * @returns the stage
 */
function entranceStage(page: "workspace" | "shared", start: () => { heroInView?: boolean; firstScreen?: boolean }, parts: () => VNode[]): Component {
  const Page = defineComponent({
    name: "EntrancePage",
    setup() {
      const root = ref<HTMLElement | null>(null);
      usePageEntrance(page, () => root.value, start);
      return () => h("div", { ref: root, class: "flex flex-col gap-2" }, parts());
    },
  });
  return defineComponent({
    name: "EntranceStage",
    setup() {
      const mounted = ref(0);
      const had = useState<Record<string, true>>(ENTRANCES_HAD, () => ({}));
      const reload = () => {
        had.value = {};
        mounted.value++;
      };
      const back = () => {
        mounted.value++;
      };
      // The test starts as a fresh page load.
      had.value = {};
      return () => h("div", { class: "mx-auto box-border flex max-w-270 flex-col gap-3 p-4" }, [
        h("div", { style: "display:flex;gap:8px" }, [
          replayButton({ id: "all", label: "after a reload", onClick: reload }),
          replayButton({ id: "back", label: "after coming back", onClick: back }),
        ]),
        h(Page, { key: mounted.value }),
      ]);
    },
  });
}

/** The Workspace of a Gauntlet just after a Reset: the summary, the Reset's note, the Bench, the add row, the heading and rows. */
const workspace = entranceStage("workspace", () => ({ ...WORKSPACE_ENTRANCE }), () => {
  const Summary = summaryHarness(SAMPLE_WINNIE);
  const AddRow = addRowHarness(added);
  const state = winnieState(SAMPLE_WINNIE);
  return [
    // The page names the summary's entrance and each row's (`pages/index.vue`, `ChallengeList`).
    h("div", { "data-entrance": "rise", "data-part": "summary" }, h(Summary)),
    h(WinnieResetNote, {
      note: resetNote({ endedRun: 1, game: "Elden Ring" }, t),
    }),
    // The Bench (spec #849) sits between the Reset's note and the list, as `pages/index.vue` lays it out
    h(PlayerBench, {
      players: team(["Chris", "Lars", "Mia"]),
    }),
    h(AddRow),
    h(ChallengeHeading),
    h("ul", { class: "flex flex-col gap-(--row-gap)" }, SAMPLE_WINNIE.challenges.slice(0, 3).map(c => h("li", { key: c.id }, [
      cloneVNode(challengeRow(c, state), { "data-entrance": "rise" }),
    ]))),
  ];
});

/** The Shared View as its page starts its entrance. */
const shared = entranceStage("shared", () => ({ heroInView: false }), () => {
  return [
    sharedFrame(SHARED_SAMPLE)({})(),
  ];
});

/**
 * The Workspace's parts that come in, by name.
 * @param canvasElement the part's container
 * @returns the summary, the Reset's note, the Bench, the add row and the first row
 */
function workspaceParts(canvasElement: HTMLElement): Record<string, HTMLElement> {
  const canvas = within(canvasElement);
  return {
    "the summary": canvasElement.querySelector<HTMLElement>("[data-part=summary]")!,
    "the Reset's note": canvasElement.querySelector<HTMLElement>("[data-reset-note]")!,
    "the Bench": canvasElement.querySelector<HTMLElement>("[data-bench]")!,
    "the add row": canvas.getByRole("form", {
      name: t("workspace.add.label"),
    }),
    "the first row": canvasElement.querySelector<HTMLElement>("li > [data-entrance]")!,
  };
}

/**
 * The Shared View's parts that come in, by name: every one that names an entrance.
 * @param canvasElement the part's container
 * @returns the parts, by their entrance and place
 */
function sharedParts(canvasElement: HTMLElement): Record<string, HTMLElement> {
  return Object.fromEntries([
    ...canvasElement.querySelectorAll<HTMLElement>("[data-entrance]"),
  ].map((el, i) => [`part ${i + 1} (${el.dataset.entrance})`, el]));
}

/**
 * Plays a page's entrance in a Look and checks it: after a reload each part waits out of sight and comes in; coming back
 * in the same load shows every part at once; under reduced motion a reload shows every part at once and plays nothing.
 * @param stage the page under its entrance
 * @param partsOf its parts that come in
 * @param globals the Look, and the Dialect the page speaks
 */
async function checkEntrance(stage: Component, partsOf: (canvasElement: HTMLElement) => Record<string, HTMLElement>, globals: Partial<Globals>) {
  const canvasElement = await mount(stage, {
    globals,
    motion: { rate: 0.000001 },
    viewport: TALL,
  });
  const canvas = within(canvasElement);
  const reload = () => canvas.getByRole("button", { name: "Replay after a reload" }).click();
  const back = () => canvas.getByRole("button", { name: "Replay after coming back" }).click();

  await step("after a reload each part waits out of sight, then comes in", () => withMotion("full", async () => {
    reload();
    // The page is mounted anew once Vue has flushed: its parts wait from here until the observer first tells where each
    // is, a frame later. Later than that, the first part (delay 0: the hero of a page that starts away from it) is already
    // coming in, and a busy machine may show it a hair visible: the check is of the wait, not of the race with it.
    await nextTick();
    const parts = Object.entries(partsOf(canvasElement));
    expect(parts.length).toBeGreaterThan(0);
    for (const [name, el] of parts)
      expect(el, `${name} waits`).not.toBeVisible();
    for (const [name, el] of parts)
      await waitFor(() => expect(el, `${name} comes in`).toBeVisible(), { timeout: COMES_IN });
    // Each entrance plays out; the loops inside a part never end, so only the part's own.
    await Promise.all(parts.flatMap(([, el]) => el.getAnimations()).map(a => a.finished.catch(() => {})));
  }));

  await step("coming back in the same page load shows every part at once", () => withMotion("full", async () => {
    back();
    await frames(2);
    for (const [name, el] of Object.entries(partsOf(canvasElement)))
      expect(el, `${name} is there`).toBeVisible();
  }));

  await step("under reduced motion a reload shows every part at once and plays nothing", () => withMotion("reduce", async () => {
    reload();
    await frames(2);
    for (const [name, el] of Object.entries(partsOf(canvasElement))) {
      expect(el, `${name} is there`).toBeVisible();
      expect(el.getAnimations(), `${name} moves`).toHaveLength(0);
    }
  }));
}

describe("Motion/Entrance", () => {
  it("the Workspace, Kawaii", async () => {
    await checkEntrance(workspace, workspaceParts, { look: "kawaii" });
  });

  it("the Workspace, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    await checkEntrance(workspace, workspaceParts, MINIMAL_GLOBALS);
  });

  it("the Shared View, Kawaii", async () => {
    await checkEntrance(shared, sharedParts, { look: "kawaii", dialect: "broadcast" });
  });

  it("the Shared View, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    await checkEntrance(shared, sharedParts, { ...MINIMAL_GLOBALS, dialect: "broadcast" });
  });
});
