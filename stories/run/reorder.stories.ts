import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import ChallengeHeading from "../../app/components/challenge/challenge-heading.vue";
import { winnieState } from "../../shared/utils/mood";
import { addRowHarness } from "../support/add-row-harness";
import { expectQuietAfter, finish, parkPointer, settled } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { realPointer } from "../support/real-pointer";
import { carry, gamesIn, gripOf, reorderHarness } from "../support/reorder-harness";
import { added, SAMPLE_WINNIE, SAMPLE_WINNIES } from "../support/run-fixtures";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { page } from "../support/ui-kit";
import { HoldClock, holdStill } from "../support/winniebert-picture";

// Reordering with a pointer (#421): frame 07 of the Workspace (`07-dragging-mid-reorder-*.jpg`) and what a drag does. The
// list is the product's `ChallengeRows` over the handoff's sample Winnie (`stories/support/reorder-harness.ts`): one
// Pinned Challenge, four Open and three Won. A row is only placed inside its Group (#181), with no message; the order is
// saved on drop, and a save that fails puts the saved order back. The pointer is the stories' own (`carry`).
//
// The clock stands still at the fixtures' start, as in the other frames of the run.

const SAMPLE = SAMPLE_WINNIE.challenges;
const GAMES = SAMPLE.map(c => c.game);

/** The ids of the sample's Challenges, in the order of the given games: what the list saves. */
const idsOf = (games: readonly string[]) => games.map(game => SAMPLE.find(c => c.game === game)!.id);

interface Spied { onSave: ReturnType<typeof fn>; onFail: ReturnType<typeof fn> }
const spied = (args: unknown) => args as Spied;

const meta = {
  title: "Run/Reorder",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onSave: fn(async () => undefined),
    onFail: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The sample Winnie's rows, which the story reorders.
 * @param args the story's args: the spies for the save and its failure
 * @returns the list
 */
function rowsOf(args: unknown) {
  return reorderHarness(SAMPLE, winnieState(SAMPLE_WINNIE), {
    save: ids => spied(args).onSave(ids) as Promise<unknown>,
    onFail: error => spied(args).onFail(error),
  });
}

/**
 * A page with the rows alone.
 * @param title the page's heading
 * @param args the story's args
 * @returns the render function
 */
function rowsPage(title: string, args: unknown) {
  const Rows = rowsOf(args);
  return () => page(title, h("div", { style: "max-width:1080px;padding-top:12px" }, [
    h(Rows),
  ]));
}

/**
 * How far one row is from the next, in px: the rows' height and the gap.
 * @param canvasElement the story's canvas
 * @returns the pitch
 */
function pitchOf(canvasElement: HTMLElement): number {
  const [first, second] = within(canvasElement).getAllByRole("listitem");
  return second!.getBoundingClientRect().top - first!.getBoundingClientRect().top;
}

/**
 * Each row's top edge by its game, whatever carries it there.
 * @param canvasElement the story's canvas
 * @returns the tops, in px
 */
function topsOf(canvasElement: HTMLElement): Record<string, number> {
  return Object.fromEntries(within(canvasElement).getAllByRole("listitem").map(li => [
    li.querySelector("[data-name]")?.textContent ?? "",
    li.getBoundingClientRect().top,
  ]));
}

/**
 * Checks that nothing of a drag is left on the rows: none is moved or raised, and no slot is open.
 * @param canvasElement the story's canvas
 */
async function expectAtRest(canvasElement: HTMLElement) {
  // The row that was carried stays raised until it has landed.
  await waitFor(() => {
    for (const li of within(canvasElement).getAllByRole("listitem")) {
      expect(li.style.transform).toBe("");
      expect(li.style.zIndex).toBe("");
    }
  });
  expect(canvasElement.querySelector("[data-drop-slot]")).not.toBeVisible();
}

export const Frame07DraggingMidReorder: Story = {
  name: "07 Dragging mid-reorder",
  render: (args) => {
    const Summary = summaryHarness(SAMPLE_WINNIE);
    const AddRow = addRowHarness(added, { empty: false });
    const Rows = rowsOf(args);
    // The Workspace as `app/pages/index.vue` lays it out, as frames 04 and 05 draw it.
    return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
      h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
        h("header", [
          h(AppNav, {
            form: "owner",
            version: VERSION,
            themePreference: "system",
            user: OWNER,
            winnies: SAMPLE_WINNIES,
            currentWinnie: SAMPLE_WINNIE,
            shareUrl: `https://winnies.example/shared/${SAMPLE_WINNIE.shareSlug}`,
          }),
        ]),
        h("main", { class: "flex flex-col gap-2" }, [
          h(Summary),
          h(AddRow),
          h(ChallengeHeading),
          h(Rows),
        ]),
        h(AppFooter, { version: VERSION }),
      ]),
    ]));
  },
  async play({ canvasElement, args }) {
    spied(args).onSave.mockClear();
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE.length));
    await parkPointer();
    await settled();
    const before = topsOf(canvasElement);
    const pitch = pitchOf(canvasElement);

    // The handoff's frame: Super Mario 64, the first Open row, held 1.62 rows further down.
    await carry(canvasElement, "Super Mario 64", pitch * 1.62);
    holdStill(canvasElement);
    await finish(canvasElement);

    const held = topsOf(canvasElement);
    expect(held["Super Mario 64"]).toBeCloseTo(before["Super Mario 64"]! + pitch * 1.62, 0);
    // The two rows it passed have made room; no other row has moved.
    expect(held.Cuphead).toBeCloseTo(before["Super Mario 64"]!, 0);
    expect(held.Celeste).toBeCloseTo(before.Cuphead!, 0);
    for (const game of [
      "Elden Ring",
      "Dark Souls III",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ])
      expect(held[game]).toBeCloseTo(before[game]!, 0);
    // The dashed slot is where the row would land: Celeste's old place.
    const slot = canvasElement.querySelector<HTMLElement>("[data-drop-slot]")!;
    expect(slot).toBeVisible();
    expect(slot.getBoundingClientRect().top).toBeCloseTo(before.Celeste!, 0);
    expect(slot).toHaveAttribute("aria-hidden", "true");
    // The held row's grip is in view; nothing is saved before the drop.
    expect(getComputedStyle(gripOf(canvasElement, "Super Mario 64")).opacity).toBe("1");
    expect(gamesIn(canvasElement)).toEqual(GAMES);
    expect(spied(args).onSave).not.toHaveBeenCalled();
  },
};

export const Reorders: Story = {
  name: "A drag inside the Group",
  render: args => rowsPage("Reorder", args),
  async play({ canvasElement, args, step }) {
    const save = spied(args).onSave;
    save.mockClear();
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE.length));
    const heading = canvas.getByRole("heading", { level: 1 });
    const pointer = await realPointer();
    await pointer?.hover(heading);
    // The row the pointer left comes down from its hover lift: the quiet check below is about the drag alone.
    await settled();
    const pitch = pitchOf(canvasElement);

    await step("a drag creates no animation when reduced, and a pointer taken away drops nothing", async () => {
      await expectQuietAfter(async () => (await carry(canvasElement, "Cuphead", pitch)).cancel());
      expect(gamesIn(canvasElement)).toEqual(GAMES);
      await expectAtRest(canvasElement);
      expect(save).not.toHaveBeenCalled();
    });

    await step("the grip is out of sight until its row is hovered or holds the focus", async () => {
      const grip = gripOf(canvasElement, "Celeste");
      expect(getComputedStyle(grip).opacity).toBe("0");
      canvas.getByRole("button", { name: "Start, Celeste" }).focus();
      expect(getComputedStyle(grip).opacity).toBe("1");
      (document.activeElement as HTMLElement).blur();
      expect(getComputedStyle(grip).opacity).toBe("0");
      // Storybook's own page has no real pointer: there the hover is not checked.
      // The game's own text, not its tooltip's (#427).
      await pointer?.hover(canvas.getByText("Celeste", { selector: "[data-name]" }));
      expect(getComputedStyle(grip).opacity).toBe(pointer
        ? "1"
        : "0");
      await pointer?.hover(heading);
    });

    const order = [...GAMES];

    await step("a row dropped one row further down lands in that slot, and the order is saved", async () => {
      (await carry(canvasElement, "Super Mario 64", pitch)).drop();
      order.splice(1, 2, "Cuphead", "Super Mario 64");
      await waitFor(() => expect(gamesIn(canvasElement)).toEqual(order));
      await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
      expect(save).toHaveBeenLastCalledWith(idsOf(order));
      await settled();
      await expectAtRest(canvasElement);
    });

    await step("a row carried past its Group's edge lands at that edge", async () => {
      // Celeste, far below the Won rows: it stays the last Open row.
      (await carry(canvasElement, "Celeste", 2000)).drop();
      order.splice(3, 2, "Dark Souls III", "Celeste");
      await waitFor(() => expect(gamesIn(canvasElement)).toEqual(order));
      await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
      await settled();

      // Tetris Effect, far above the list: it is the first Won row, under every Open one.
      (await carry(canvasElement, "Tetris Effect", -2000)).drop();
      order.splice(5, 3, "Tetris Effect", "Hollow Knight", "Hades");
      await waitFor(() => expect(gamesIn(canvasElement)).toEqual(order));
      await waitFor(() => expect(save).toHaveBeenCalledTimes(3));
      expect(save).toHaveBeenLastCalledWith(idsOf(order));
      await settled();
      await expectAtRest(canvasElement);
    });

    await step("a Group of one keeps its grip, and its row has nowhere to go", async () => {
      (await carry(canvasElement, "Elden Ring", pitch * 3)).drop();
      await settled();
      expect(gamesIn(canvasElement)).toEqual(order);
      await expectAtRest(canvasElement);
    });

    await step("a row put back where it was saves nothing", async () => {
      (await carry(canvasElement, "Cuphead", pitch * 0.3)).drop();
      await settled();
      expect(gamesIn(canvasElement)).toEqual(order);
      expect(save).toHaveBeenCalledTimes(3);
    });

    stillLoops(canvasElement);
    await finish(canvasElement);
  },
};

export const SaveFails: Story = {
  name: "A save that fails",
  render: args => rowsPage("Reorder, the save fails", args),
  async play({ canvasElement, args }) {
    const { onSave: save, onFail: failed } = spied(args);
    save.mockClear();
    failed.mockClear();
    // The server's answer is the story's to give.
    let refuse: (error: Error) => void = () => undefined;
    save.mockImplementationOnce(() => new Promise((_, reject) => (refuse = reject)));
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE.length));
    const pointer = await realPointer();
    await pointer?.hover(canvas.getByRole("heading", { level: 1 }));

    // The list shows the new order while the save is on its way.
    (await carry(canvasElement, "Dark Souls III", -pitchOf(canvasElement) * 2)).drop();
    const moved = [
      "Elden Ring",
      "Super Mario 64",
      "Dark Souls III",
      "Cuphead",
      "Celeste",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ];
    await waitFor(() => expect(gamesIn(canvasElement)).toEqual(moved));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(failed).not.toHaveBeenCalled();

    // Nothing is picked up until the server has answered.
    (await carry(canvasElement, "Celeste", -2000)).drop();
    await settled();
    expect(gamesIn(canvasElement)).toEqual(moved);
    expect(save).toHaveBeenCalledTimes(1);

    // Refused: the saved order is back, and the list says so once.
    refuse(new Error("You appear to be offline, that change was not saved."));
    await waitFor(() => expect(gamesIn(canvasElement)).toEqual(GAMES));
    await waitFor(() => expect(failed).toHaveBeenCalledTimes(1));
    await settled();
    await expectAtRest(canvasElement);

    // The list takes a new drag again.
    (await carry(canvasElement, "Celeste", 2000)).drop();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(gamesIn(canvasElement)).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Dark Souls III",
      "Celeste",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ]));
    await settled();

    stillLoops(canvasElement);
    await finish(canvasElement);
  },
};
