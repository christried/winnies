import type { Look } from "../../../shared/constants";
import { waitFor } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import PlayerBench from "../../../app/components/player/player-bench.vue";
import WinnieResetNote from "../../../app/components/winnie/reset-note.vue";
import WinnieCompleteArea from "../../../app/components/winnie/winnie-complete-area.vue";
import { ENTRANCES_HAD, usePageEntrance } from "../../../app/composables/use-page-entrance";
import { resetNote } from "../../../app/utils/reset";
import { useState } from "../nuxt/stubs";
import { addRowHarness } from "../support/add-row-harness";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { added } from "../support/run-fixtures";
import { step } from "../support/step";
import { t } from "../support/words";

// The Workspace's entrance (#729, spec #806 stories 5 and 6, #821): beside the summary and the rows, the parts between
// them come in too, in both Looks, so nothing shows before the rest and the page arrives as one piece: a Gauntlet's
// reset note ("Run 1 is over"), the Complete area, the Bench, the add row (open or locked), the list's heading and the
// empty state. Each part carries its own `data-entrance`; the page starts the entrance as the Workspace does (the first
// screen only, no hero). Under reduced motion every part is there at once.

/** The parts, as the Workspace lays them out: each is the app's own component, with no entrance given to it here. */
const Parts = defineComponent({
  name: "WorkspaceEntranceParts",
  setup() {
    const root = ref<HTMLElement | null>(null);
    usePageEntrance("workspace", () => root.value, () => ({ heroInView: false, firstScreen: true }));
    // The open add row with the list's heading and the empty state under it, as `ChallengeList` draws them.
    const AddRow = addRowHarness(added);
    const LockedAddRow = addRowHarness(added, { givenUp: true, empty: false });
    return () => h("main", { ref: root, class: "mx-auto flex max-w-270 flex-col gap-2 p-4" }, [
      h(WinnieResetNote, {
        note: resetNote({ endedRun: 1, game: "Elden Ring" }, t),
      }),
      h(WinnieCompleteArea, { won: 3, totalSeconds: 3_600 }),
      h(PlayerBench, { players: [] }),
      h(LockedAddRow),
      h(AddRow),
    ]);
  },
});

/** A page load: the Workspace has not had its entrance; each load mounts the parts anew. */
const Stage = defineComponent({
  name: "WorkspaceEntranceStage",
  setup() {
    const load = ref(0);
    const reload = () => {
      useState(ENTRANCES_HAD).value = {};
      load.value++;
    };
    reload();
    return () => h("div", [
      h("button", { type: "button", onClick: reload }, "Reload"),
      h(Parts, { key: load.value }),
    ]);
  },
});

/**
 * The parts the test follows, found by what they are.
 * @param canvasElement the page
 * @returns each part by name
 */
function parts(canvasElement: HTMLElement): Record<string, HTMLElement> {
  const find = (selector: string) => {
    const el = canvasElement.querySelector<HTMLElement>(selector);
    expect(el, selector).not.toBeNull();
    return el!;
  };
  return {
    "the reset note": find("[data-reset-note]"),
    "the Complete area": find("[data-completion]"),
    "the Bench": find("[data-bench]"),
    "the add row": find(`form[aria-label="${t("workspace.add.label")}"]`),
    "the locked add row": find("[data-add-locked]"),
    "the list's heading": find("h2:not([data-bench] h2):not([data-completion] h2)").parentElement!,
    "the empty state": find(`h3`).parentElement!,
  };
}

/** A screen that holds every part, so each is in view at the start and comes in (`firstScreen`). */
const FIRST_SCREEN = { width: 1440, height: 1400 };

/** How long the parts may take to come in, on a busy machine. */
const COMES_IN = 10_000;

describe("Run/Entrance", {
  tags: ["look:minimal"],
}, () => {
  for (const look of ["kawaii", "minimal"] satisfies Look[]) {
    it(`the parts between the summary and the rows take part, ${look}`, async () => {
      const canvasElement = await mount(Stage, {
        globals: { look },
        motion: { rate: 0.000001 },
        viewport: FIRST_SCREEN,
      });
      const reload = () => canvasElement.querySelector<HTMLButtonElement>("button")!.click();

      await step("each part comes in and ends at rest", () => withMotion("full", async () => {
        reload();
        await frames(3);
        for (const [name, part] of Object.entries(parts(canvasElement))) {
          expect(part.getAnimations(), `${name} comes in`).not.toHaveLength(0);
        }
        await waitFor(() => {
          for (const [name, part] of Object.entries(parts(canvasElement))) {
            expect(part, `${name} stands at rest`).toBeVisible();
            expect(part.getAnimations().filter(a => a.playState === "running"), `${name} still moves`).toHaveLength(0);
          }
        }, { timeout: COMES_IN });
      }));

      await step("under reduced motion every part is there at once", () => withMotion("reduce", async () => {
        reload();
        await frames(3);
        for (const [name, part] of Object.entries(parts(canvasElement))) {
          expect(part, `${name} is there`).toBeVisible();
          expect(part.getAnimations(), `${name} moves`).toHaveLength(0);
        }
      }));
    });
  }
});
