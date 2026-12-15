import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { KEYBOARD_REORDER } from "../../../app/utils/reorder";
import { finish, parkPointer, repaint, settled } from "../support/component-checks";
import { i18n } from "../support/i18n";
import { stillLoops } from "../support/motion-play";
import { mount } from "../support/mount";
import { gamesIn, gripOf, rowsOf } from "../support/reorder-harness";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { pointerOnHeading } from "../support/run-rows";
import { step } from "../support/step";
import { page } from "../support/ui-kit";
import { holdStill } from "../support/winniebert-picture";

// Reordering with the keyboard (#422): 6a's frame 10a (`planned-6a/10a-keyboard-reorder-light.jpg`, which has no dark
// picture) and what the keys do. The list is the product's `ChallengeRows` over the handoff's sample Winnie: one Pinned
// Challenge, four Open and three Won. The grip picks a row up with Space or Enter and drops it the same way, the arrows
// step it through its Group, Escape puts it back, and every step is said in the live region (`onAnnounce`) in the
// prototype's words. The order is saved on the drop.
//
// The clock stands still at the fixtures' start, as in the other frames of the run.

const SAMPLE = SAMPLE_WINNIE.challenges;
const GAMES = SAMPLE.map(c => c.game);
/** The ids of the sample's Challenges, in the order of the given games: what the list saves. */
const idsOf = (games: readonly string[]) => games.map(game => SAMPLE.find(c => c.game === game)!.id);
interface Spied { onSave: Mock<(...args: unknown[]) => void>; onFail: Mock<(...args: unknown[]) => void>; onAnnounce: Mock<(...args: unknown[]) => void> }
const spied = (args: unknown) => args as Spied;
/**
 * Checks what the live region was last asked to say.
 * @param args the test's args
 * @param text the sentence
 */
async function expectSaid(args: unknown, text: string) {
  await waitFor(() => expect(spied(args).onAnnounce).toHaveBeenLastCalledWith(text));
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Keyboard reorder", () => {
  it("10a Keyboard reorder", async () => {
    const args = {
      onSave: vi.fn(async () => undefined),
      onFail: vi.fn(),
      onAnnounce: vi.fn(),
    };
    const canvasElement = await mount(workspaceFrame(SAMPLE_WINNIE, {}, {
      rows: rowsOf(args),
    }), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE.length));
    await parkPointer();
    await settled();

    // The handoff's frame: Super Mario 64, the first Open row, picked up with Space.
    gripOf(canvasElement, "Super Mario 64").focus();
    await userEvent.keyboard(" ");
    await expectSaid(args, "Super Mario 64 picked up. Position 1 of 4 in Open. Arrow keys move it, Space drops it, Escape cancels.");
    // One place down, under Cuphead, as the handoff's picture has it.
    await userEvent.keyboard("{ArrowDown}");
    await expectSaid(args, "Super Mario 64, position 2 of 4.");
    const chip = canvasElement.querySelector("[data-pick-chip]")!;
    expect(chip).toHaveTextContent("Picked up · 2 / 4· ↑ ↓ move · Space drops · Esc cancels");
    expect(chip).toHaveAttribute("aria-hidden", "true");
    expect(gamesIn(canvasElement)).toEqual([
      "Elden Ring",
      "Cuphead",
      "Super Mario 64",
      ...GAMES.slice(3),
    ]);
    await settled();

    holdStill(canvasElement);
    // The row stays picked up only while its grip holds the focus: the canvas is painted anew around it.
    await settled();
    await repaint(canvasElement);
    expect(gripOf(canvasElement, "Super Mario 64")).toHaveFocus();
  });

  it("a reorder with the keys", async () => {
    const args = {
      onSave: vi.fn(async () => undefined),
      onFail: vi.fn(),
      onAnnounce: vi.fn(),
    };
    const canvasElement = await mount(() => page("Keyboard reorder", h("div", { style: "max-width:1080px;padding-top:12px" }, [
      h(rowsOf(args)),
    ])), { motion: MOTION });
    const { onSave: save, onAnnounce: said } = spied(args);
    save.mockClear();
    said.mockClear();
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE.length));
    const grip = gripOf(canvasElement, "Cuphead");
    const order = [...GAMES];

    await step("every grip is a Tab stop, shown on focus, that says how the keys reorder", async () => {
      expect(getComputedStyle(grip).opacity).toBe("0");
      // From the last control of the row above.
      canvas.getByRole("button", { name: "More options for Super Mario 64" }).focus();
      await userEvent.tab();
      expect(gripOf(canvasElement, "Cuphead")).toHaveFocus();
      expect(getComputedStyle(grip).opacity).toBe("1");
      expect(grip).toHaveAccessibleDescription(i18n.global.t(KEYBOARD_REORDER));
      expect(grip).toHaveAttribute("aria-roledescription", "sortable");
      expect(grip).toHaveAttribute("aria-pressed", "false");
    });

    await step("Space picks the row up", async () => {
      await userEvent.keyboard(" ");
      await expectSaid(args, "Cuphead picked up. Position 2 of 4 in Open. Arrow keys move it, Space drops it, Escape cancels.");
      expect(grip).toHaveAttribute("aria-pressed", "true");
      expect(grip).toHaveFocus();
    });

    await step("an arrow moves it one place, the focus staying on its grip", async () => {
      await userEvent.keyboard("{ArrowUp}");
      await expectSaid(args, "Cuphead, position 1 of 4.");
      order.splice(1, 2, "Cuphead", "Super Mario 64");
      expect(gamesIn(canvasElement)).toEqual(order);
      expect(grip).toHaveFocus();
      expect(canvasElement.querySelector("[data-pick-chip]")).toHaveTextContent("Picked up · 1 / 4");
    });

    await step("at the Group's edge it stays and the edge is said", async () => {
      await userEvent.keyboard("{ArrowUp}");
      await expectSaid(args, "Top of Open. It can’t go higher.");
      expect(gamesIn(canvasElement)).toEqual(order);
    });

    await step("no other key does anything", async () => {
      said.mockClear();
      await userEvent.keyboard("{ArrowLeft}a");
      await settled();
      expect(said).not.toHaveBeenCalled();
      expect(gamesIn(canvasElement)).toEqual(order);
      expect(grip).toHaveAttribute("aria-pressed", "true");
    });

    await step("Escape puts the row back where it started, and saves nothing", async () => {
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      await expectSaid(args, "Cuphead, position 3 of 4.");
      await userEvent.keyboard("{Escape}");
      await expectSaid(args, "Reorder cancelled. Cuphead is back at position 2.");
      expect(gamesIn(canvasElement)).toEqual(GAMES);
      expect(grip).toHaveAttribute("aria-pressed", "false");
      expect(grip).toHaveFocus();
      expect(save).not.toHaveBeenCalled();
    });

    await step("Enter drops it and the order is saved, the focus staying on the grip", async () => {
      await userEvent.keyboard("{Enter}");
      await expectSaid(args, "Cuphead picked up. Position 2 of 4 in Open. Arrow keys move it, Space drops it, Escape cancels.");
      await userEvent.keyboard("{ArrowDown}");
      await expectSaid(args, "Cuphead, position 3 of 4.");
      await userEvent.keyboard("{Enter}");
      await expectSaid(args, "Cuphead dropped at position 3 of 4.");
      order.splice(0, order.length, ...GAMES);
      order.splice(2, 2, "Celeste", "Cuphead");
      expect(gamesIn(canvasElement)).toEqual(order);
      await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
      expect(save).toHaveBeenLastCalledWith(idsOf(order));
      expect(grip).toHaveAttribute("aria-pressed", "false");
      expect(grip).toHaveFocus();
      await settled();
    });

    await step("a row dropped where it was saves nothing", async () => {
      await userEvent.keyboard(" ");
      await expectSaid(args, "Cuphead picked up. Position 3 of 4 in Open. Arrow keys move it, Space drops it, Escape cancels.");
      await userEvent.keyboard(" ");
      await expectSaid(args, "Cuphead dropped at position 3 of 4.");
      expect(save).toHaveBeenCalledTimes(1);
    });

    await step("Tab drops it on the way out", async () => {
      await userEvent.keyboard(" ");
      await userEvent.keyboard("{ArrowDown}");
      await expectSaid(args, "Cuphead, position 4 of 4.");
      await userEvent.tab();
      await expectSaid(args, "Cuphead dropped at position 4 of 4.");
      order.splice(3, 2, "Dark Souls III", "Cuphead");
      expect(gamesIn(canvasElement)).toEqual(order);
      await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
      expect(save).toHaveBeenLastCalledWith(idsOf(order));
      expect(grip).not.toHaveFocus();
      await settled();
    });

    await step("a press elsewhere puts the row back where it started, and saves nothing", async () => {
      grip.focus();
      await userEvent.keyboard(" ");
      await userEvent.keyboard("{ArrowUp}");
      await expectSaid(args, "Cuphead, position 3 of 4.");
      await userEvent.click(canvas.getAllByRole("heading")[0]!);
      await expectSaid(args, "Reorder cancelled. Cuphead is back at position 4.");
      expect(gamesIn(canvasElement)).toEqual(order);
      expect(grip).toHaveAttribute("aria-pressed", "false");
      expect(grip).not.toHaveFocus();
      expect(save).toHaveBeenCalledTimes(2);
      await settled();
    });

    await step("a Group of one keeps its grip, and both its edges are said", async () => {
      gripOf(canvasElement, "Elden Ring").focus();
      await userEvent.keyboard(" ");
      await expectSaid(args, "Elden Ring picked up. Position 1 of 1 in Pinned. Arrow keys move it, Space drops it, Escape cancels.");
      await userEvent.keyboard("{ArrowDown}");
      await expectSaid(args, "Bottom of Pinned. It can’t go lower.");
      await userEvent.keyboard("{ArrowUp}");
      await expectSaid(args, "Top of Pinned. It can’t go higher.");
      await userEvent.keyboard("{Escape}");
      await expectSaid(args, "Reorder cancelled. Elden Ring is back at position 1.");
      expect(gamesIn(canvasElement)).toEqual(order);
      expect(save).toHaveBeenCalledTimes(2);
    });

    // The pointer is wherever the story before left it: on the heading, no row is lifted by its hover.
    await pointerOnHeading(canvasElement);
    await settled();
    stillLoops(canvasElement);
    await finish(canvasElement);
  });
});
