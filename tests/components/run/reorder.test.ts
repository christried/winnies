import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { TOOLTIP_DELAY_MS } from "../../../app/utils/tooltip";
import { expectQuietAfter, finish, parkPointer, settled } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { mount } from "../support/mount";
import { realPointer } from "../support/real-pointer";
import { carry, gamesIn, gripOf, rowsOf } from "../support/reorder-harness";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { step } from "../support/step";
import { page } from "../support/ui-kit";
import { holdStill } from "../support/winniebert-picture";

// Reordering with a pointer (#421): frame 07 of the Workspace (`07-dragging-mid-reorder-*.jpg`) and what a drag does. The
// list is the product's `ChallengeRows` over the handoff's sample Winnie (`../support/reorder-harness.ts`): one
// Pinned Challenge, four Open and three Won. A row is only placed inside its Group (#181), with no message; the order is
// saved on drop, and a save that fails puts the saved order back. The pointer is the tests' own (`carry`).
//
// The clock stands still at the fixtures' start, as in the other frames of the run.

const SAMPLE = SAMPLE_WINNIE.challenges;
const GAMES = SAMPLE.map(c => c.game);
/** The ids of the sample's Challenges, in the order of the given games: what the list saves. */
const idsOf = (games: readonly string[]) => games.map(game => SAMPLE.find(c => c.game === game)!.id);
interface Spied { onSave: Mock<(...args: unknown[]) => void>; onFail: Mock<(...args: unknown[]) => void> }
const spied = (args: unknown) => args as Spied;
/**
 * A page with the rows alone.
 * @param title the page's heading
 * @param args the test's props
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
 * @param canvasElement the part's container
 * @returns the pitch
 */
function pitchOf(canvasElement: HTMLElement): number {
  const [first, second] = within(canvasElement).getAllByRole("listitem");
  return second!.getBoundingClientRect().top - first!.getBoundingClientRect().top;
}
/**
 * Each row's top edge by its game, whatever carries it there.
 * @param canvasElement the part's container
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
 * @param canvasElement the part's container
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
/**
 * Rests a mouse on a control longer than the tooltip's delay.
 * @param trigger the control
 * @returns whether a tooltip is up then
 */
async function tipAfterRest(trigger: HTMLElement): Promise<boolean> {
  await userEvent.hover(trigger);
  await new Promise(resolve => setTimeout(resolve, TOOLTIP_DELAY_MS + 150));
  const shown = !!document.querySelector("[role=tooltip]:popover-open");
  await userEvent.unhover(trigger);
  return shown;
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Reorder", () => {
  it("07 Dragging mid-reorder", async () => {
    const args = {
      onSave: vi.fn(async () => undefined),
      onFail: vi.fn(),
    };
    const canvasElement = await mount(workspaceFrame(SAMPLE_WINNIE, {}, {
      rows: rowsOf(args),
    }), { motion: MOTION });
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
    // The pointer has left the grip: the closed clay hand is on the whole page while the row is held (#630).
    expect(getComputedStyle(canvas.getByRole("heading", { level: 1 })).cursor).toMatch(/cursor-grabbing\.png.* grabbing$/);
    expect(gamesIn(canvasElement)).toEqual(GAMES);
    expect(spied(args).onSave).not.toHaveBeenCalled();
  });

  it("a drag inside the Group", async () => {
    const args = {
      onSave: vi.fn(async () => undefined),
      onFail: vi.fn(),
    };
    const canvasElement = await mount(rowsPage("Reorder", args), { motion: MOTION });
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
      // Without a real pointer (outside the browser runner) the hover is not checked.
      // The game's own text, not its tooltip's (#427).
      await pointer?.hover(canvas.getByText("Celeste", { selector: "[data-name]" }));
      expect(getComputedStyle(grip).opacity).toBe(pointer
        ? "1"
        : "0");
      await pointer?.hover(heading);
    });

    const order = [...GAMES];

    await step("a row dropped one row further down lands in that slot, and the order is saved", async () => {
      const held = await carry(canvasElement, "Super Mario 64", pitch);
      await waitFor(() => expect(getComputedStyle(heading).cursor).toMatch(/cursor-grabbing\.png.* grabbing$/));
      held.drop();
      // Dropped, the page has its arrow back (#630).
      await waitFor(() => expect(getComputedStyle(heading).cursor).toMatch(/cursor-arrow\.png.* auto$/));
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
  });

  it("no tooltip while a row is held", async () => {
    const args = {
      onSave: vi.fn(async () => undefined),
      onFail: vi.fn(),
    };
    const canvasElement = await mount(rowsPage("Reorder, no tooltip in the way", args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE.length));
    // Story 48: no row's tooltip shows under the pointer while a row is dragged or picked up. Under Broadcast none ever
    // shows, so there only the first half is seen.
    const tips = document.body.getAttribute("data-dialect") !== "broadcast";
    const others = () => [
      gripOf(canvasElement, "Celeste"),
      canvas.getByRole("button", { name: "Start, Celeste" }),
    ];

    await step("a row carried by the pointer", async () => {
      const held = await carry(canvasElement, "Cuphead", pitchOf(canvasElement) * 0.3);
      for (const trigger of others())
        expect(await tipAfterRest(trigger)).toBe(false);
      held.drop();
      await settled();
      expect(await tipAfterRest(gripOf(canvasElement, "Celeste"))).toBe(tips);
    });

    await step("a row picked up with the keyboard", async () => {
      gripOf(canvasElement, "Cuphead").focus();
      await userEvent.keyboard(" ");
      await waitFor(() => expect(gripOf(canvasElement, "Cuphead")).toHaveAttribute("aria-pressed", "true"));
      for (const trigger of others())
        expect(await tipAfterRest(trigger)).toBe(false);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(gripOf(canvasElement, "Cuphead")).toHaveAttribute("aria-pressed", "false"));
      (document.activeElement as HTMLElement).blur();
      expect(await tipAfterRest(canvas.getByRole("button", { name: "Start, Celeste" }))).toBe(tips);
    });

    await finish(canvasElement);
  });

  it("a save that fails", async () => {
    const args = {
      onSave: vi.fn(async () => undefined),
      onFail: vi.fn(),
    };
    const canvasElement = await mount(rowsPage("Reorder, the save fails", args), { motion: MOTION });
    const { onSave: save, onFail: failed } = spied(args);
    save.mockClear();
    failed.mockClear();
    // The server's answer is the test's to give.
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
  });
});
