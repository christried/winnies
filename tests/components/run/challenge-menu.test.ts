import type { Mock } from "vitest";
import type { FixtureChallenge } from "../support/run-fixtures";
import type { MenuChoice } from "../support/run-rows";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { mount } from "../support/mount";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { challengeList, moodOf, pointerOnHeading, rowOf, sample, spokenStates } from "../support/run-rows";
import { step } from "../support/step";
import { page } from "../support/ui-kit";
import { holdStill } from "../support/winniebert-picture";

// The Challenge's overflow menu (#418): frame 08e (`08e-menu-challenge-overflow-*.jpg`), the sample Winnie with Cuphead's
// menu open, and the menu's choices on a few rows. The menu is the app's presentational `ChallengeOverflowMenu`; what a
// choice does to the Challenge is the Workspace's (`WorkspaceChallengeMenu`), so the test stands in for it where a
// picture needs the outcome: Reset timer sets the Challenge Timer to zero, as the store does. The words are the
// handoff's `row.menu` (06-copy.md). The clock stands still at the fixtures' start, and the frame's stops before its picture.

interface Spied { onMenu: Mock<(...args: unknown[]) => void> }
const spied = (args: unknown) => args as Spied;
/**
 * Opens a row's menu with its trigger and waits for its entrance to end.
 * @param canvasElement the part's container
 * @param game the row's game
 * @returns the trigger and the open menu
 */
async function openMenu(canvasElement: HTMLElement, game: string) {
  const trigger = within(rowOf(canvasElement, game)).getByRole("button", { name: `More options for ${game}` });
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", { name: `More options for ${game}` });
  await settled();
  return { trigger, menu };
}
/**
 * The words of a menu's items, in order.
 * @param menu the open menu
 * @returns each item's text
 */
const wordsOf = (menu: HTMLElement) => within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim());
/**
 * Waits for the menu to close and checks the focus is back on its trigger.
 * @param trigger the menu's trigger
 */
async function closedOnTrigger(trigger: HTMLElement) {
  await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
  expect(trigger).toHaveFocus();
}
const ELDEN_RING = sample("Elden Ring");
const CUPHEAD = sample("Cuphead");
const CELESTE = sample("Celeste");
/**
 * The rows of the choices: Elden Ring is Pinned and running, Cuphead has a Counter, Celeste neither. Reset timer stops and
 * zeroes the row's Challenge Timer, as the store does; every choice is heard by the test.
 * @param args the test's props
 * @returns the render function
 */
function choices(args: unknown) {
  const challenges = ref<FixtureChallenge[]>([ELDEN_RING, CUPHEAD, CELESTE].map(c => ({ ...c })));
  const onMenu = (id: string, choice: MenuChoice) => {
    spied(args).onMenu(id, choice);
    if (choice === "resetTimer") {
      challenges.value = challenges.value.map(c => c.id === id
        ? { ...c, accumulatedSeconds: 0, runningSince: null }
        : c);
    }
  };
  return () => page(
    "The Challenge menu's choices",
    h("div", { style: "max-width:1080px;padding-top:12px" }, [
      challengeList(challenges.value, "running", { onMenu }),
    ]),
  );
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Challenge menu", () => {
  it("08e Challenge menu", async () => {
    const args = {
      onMenu: vi.fn(),
    };
    const canvasElement = await mount(workspaceFrame(SAMPLE_WINNIE, { onMenu: spied(args).onMenu }), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE_WINNIE.challenges.length));

    // Cuphead has a Counter and no pin: Remove counter and Pin.
    const { menu } = await openMenu(canvasElement, "Cuphead");
    expect(wordsOf(menu)).toEqual([
      "Edit",
      "Remove counter",
      "Add note",
      "Pin",
      "Reset timer",
      "Duplicate",
      "Delete",
    ]);
    expect(within(menu).getAllByRole("separator")).toHaveLength(1);
    expect(within(menu).getAllByRole("menuitem")[0]).toHaveFocus();
    expect(spied(args).onMenu).not.toHaveBeenCalled();

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("choices", async () => {
    const args = {
      onMenu: vi.fn(),
    };
    const canvasElement = await mount(choices(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(3));

    await step("each pair shows the word that fits the Challenge", async () => {
      for (const [game, words] of [
        [
          "Elden Ring",
          [
            "Edit",
            "Add counter",
            "Add note",
            "Unpin",
            "Reset timer",
            "Duplicate",
            "Delete",
          ],
        ],
        [
          "Cuphead",
          [
            "Edit",
            "Remove counter",
            "Add note",
            "Pin",
            "Reset timer",
            "Duplicate",
            "Delete",
          ],
        ],
        [
          "Celeste",
          [
            "Edit",
            "Add counter",
            "Add note",
            "Pin",
            "Reset timer",
            "Duplicate",
            "Delete",
          ],
        ],
      ] as const) {
        const { trigger, menu } = await openMenu(canvasElement, game);
        expect(wordsOf(menu), game).toEqual(words);
        // Esc closes it, and the focus is back on its trigger.
        await userEvent.keyboard("{Escape}");
        await closedOnTrigger(trigger);
      }
      expect(spied(args).onMenu).not.toHaveBeenCalled();
    });

    await step("a choice asks the Workspace, and the focus goes back to the trigger", async () => {
      for (const [game, id, word, choice] of [
        ["Celeste", CELESTE.id, "Edit", "edit"],
        [
          "Celeste",
          CELESTE.id,
          "Add counter",
          "addCounter",
        ],
        [
          "Cuphead",
          CUPHEAD.id,
          "Remove counter",
          "removeCounter",
        ],
        [
          "Celeste",
          CELESTE.id,
          "Add note",
          "editNote",
        ],
        ["Celeste", CELESTE.id, "Pin", "pin"],
        [
          "Elden Ring",
          ELDEN_RING.id,
          "Unpin",
          "unpin",
        ],
        [
          "Cuphead",
          CUPHEAD.id,
          "Duplicate",
          "duplicate",
        ],
        [
          "Celeste",
          CELESTE.id,
          "Delete",
          "delete",
        ],
      ] as const) {
        const { trigger, menu } = await openMenu(canvasElement, game);
        await userEvent.click(within(menu).getByRole("menuitem", { name: word }));
        expect(spied(args).onMenu).toHaveBeenLastCalledWith(id, choice);
        await closedOnTrigger(trigger);
      }
    });

    await step("Reset timer stops the running Challenge Timer and the row reads as never started", async () => {
      const elden = rowOf(canvasElement, "Elden Ring");
      expect(moodOf(elden)).toBe("grumpy");
      const { trigger, menu } = await openMenu(canvasElement, "Elden Ring");
      await userEvent.click(within(menu).getByRole("menuitem", { name: "Reset timer" }));
      expect(spied(args).onMenu).toHaveBeenLastCalledWith(ELDEN_RING.id, "resetTimer");
      await closedOnTrigger(trigger);

      const row = within(rowOf(canvasElement, "Elden Ring"));
      await waitFor(() => expect(row.getByRole("timer", { name: "Challenge Timer, Elden Ring" })).toHaveTextContent(/^00:00.*, not started$/));
      expect(moodOf(rowOf(canvasElement, "Elden Ring"))).toBe("ready");
      expect(row.getByRole("button", { name: "Start, Elden Ring" })).toBeEnabled();
      expect(row.queryByRole("button", { name: "Pause, Elden Ring" })).toBeNull();
      expect(spokenStates(rowOf(canvasElement, "Elden Ring"))).toBe("Pinned");
    });

    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  });
});
