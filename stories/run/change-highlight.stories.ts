import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SnapshotChip } from "../../app/utils/snapshot-comparison";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect } from "storybook/test";
import { h, ref } from "vue";
import WorkspaceHighlight from "../../app/components/workspace-highlight.vue";
import { chipWords } from "../../app/utils/change-highlight";
import { finish, parkPointer } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { SAMPLE_CHALLENGES, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeRow, rowOf } from "../support/run-rows";
import { summaryHarness } from "../support/summary-harness";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// The change highlight in the Workspace (#671, frames 04c and 04c-phone): a change from another device rings its row in
// gold with an upright Butter chip and the `devices` icon, and a change of the progress rings the summary. Both fade over
// 3 s; under reduced motion they show at once and stay until the next change, which is the picture. The summary is the
// product's `WinnieSummary`, the rows the product's `ChallengeRow`, each with the product's `WorkspaceHighlight` in its
// `highlight` slot, as the Workspace's containers fill it. The clock stands still at the fixtures' start.

const meta = {
  title: "Run/Change highlight",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each chip a row can carry, on a sample row: the Counter's step first, as frame 04c shows it. */
const CHIPS: readonly { game: string; chip: SnapshotChip }[] = [
  {
    game: "Super Mario 64",
    chip: { kind: "count", from: 87, to: 88 },
  },
  {
    game: "Celeste",
    chip: { kind: "started" },
  },
  {
    game: "Dark Souls III",
    chip: { kind: "losses", from: 2, to: 3 },
  },
  {
    game: "Hollow Knight",
    chip: { kind: "won" },
  },
  {
    game: "Elden Ring",
    chip: { kind: "paused" },
  },
  {
    game: "Cuphead",
    chip: { kind: "open" },
  },
  {
    game: "Hades",
    chip: { kind: "reset" },
  },
  {
    game: "Tetris Effect",
    chip: { kind: "new" },
  },
];

/** Which change the highlights came with: a new one remounts them, so they play again. */
const change = ref(0);

/**
 * The summary ringed and every row with its chip, as after a change from another device.
 * @returns the render function
 */
function highlighted() {
  return () => {
    const Summary = summaryHarness(SAMPLE_WINNIE, {
      highlight: () => h(WorkspaceHighlight, { key: change.value, place: "summary" }),
    });
    const rows: FixtureChallenge[] = CHIPS.map(({ game }) => SAMPLE_CHALLENGES.find(c => c.game === game)!);
    return () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col gap-8 px-8 pt-8 pb-6 max-sm:px-3 max-sm:pt-6" }, [
      h(Summary),
      h("ul", { class: "m-0 flex list-none flex-col gap-(--row-gap) p-0" }, rows.map(row => h("li", { key: row.id }, [
        challengeRow(row, "running", {
          highlight: () => () => h(WorkspaceHighlight, {
            key: change.value,
            chip: chipWords(t, CHIPS.find(c => c.game === row.game)!.chip),
          }),
        }),
      ]))),
    ]));
  };
}

/**
 * Checks the highlights the story shows and leaves them as their reduced-motion end state for the picture.
 * @param canvasElement the story's root
 * @param step the story's step
 */
async function playHighlights(canvasElement: HTMLElement, step: (name: string, run: () => Promise<void>) => Promise<void> | void) {
  await step("each ring and chip fades over 3 s with full motion", async () => {
    await withMotion("full", async () => {
      change.value += 1;
      await frames();
      const ring = canvasElement.querySelector("[data-hero] [data-highlight]")!;
      expect(ring.getAnimations()).toHaveLength(1);
      expect(rowOf(canvasElement, "Super Mario 64").querySelector("[data-chip]")!.getAnimations()).toHaveLength(1);
    });
  });

  await step("under reduced motion the summary's ring and every row's ring and chip show at once and stay", async () => {
    await withMotion("reduce", async () => {
      change.value += 1;
      await frames();
      expect(canvasElement.querySelectorAll("[data-hero] [data-highlight]")).toHaveLength(1);
      expect(canvasElement.querySelector("[data-hero] [data-chip]")).toBeNull();
      for (const { game, chip } of CHIPS) {
        const row = rowOf(canvasElement, game);
        expect(row.querySelector("[data-chip]")).toHaveTextContent(chipWords(t, chip));
        expect(row.querySelector("[data-chip] svg")).not.toBeNull();
      }
      expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(CHIPS.length + 1);
      for (const el of canvasElement.querySelectorAll("[data-highlight], [data-chip]"))
        expect(el.getAnimations()).toHaveLength(0);
    });
  });

  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}

export const Desktop: Story = {
  render: highlighted(),
  async play({ canvasElement, step }) {
    await playHighlights(canvasElement, step);
  },
};

// At 390 px (04c-phone): the chip sits 58 px from the row's right, clear of its menu, and inside the page. The summary's and
// the row's own phone layouts are #673's.
export const Phone: Story = {
  parameters: {
    viewport: { defaultViewport: "phone" },
  },
  render: highlighted(),
  async play({ canvasElement, step }) {
    const root = document.documentElement;
    expect(root.clientWidth).toBe(390);
    const chipEl = rowOf(canvasElement, "Super Mario 64").querySelector<HTMLElement>("[data-chip]")!;
    const chip = chipEl.getBoundingClientRect();
    expect(getComputedStyle(chipEl).right).toBe("58px");
    expect(chip.left).toBeGreaterThanOrEqual(0);
    await playHighlights(canvasElement, step);
  },
};
