import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import DeleteChallengeModal from "../../app/components/challenge/delete-challenge-modal.vue";
import { deleteCompletes } from "../../app/utils/delete-challenge";
import { finish, parkPointer, settled } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { PAUSED_WINNIE } from "../support/run-fixtures";
import { challengeList, rowOf } from "../support/run-rows";
import { page } from "../support/ui-kit";

// The Delete Challenge modal of #423: the look of Delete Winnie's frames 14a to 14c with #187's copy, asked from a row's
// menu. It has no frame of its own. The modal is presentational: the Workspace's container (`WorkspaceDeleteChallengeModal`)
// closes it on the confirm, and the list deletes (#524). Here a harness plays that container: it counts the confirms and
// closes the modal; whether the delete completes the Winnie is the app's rule (`deleteCompletes`). The rows are the
// paused sample Winnie's, so no timer runs under the picture.

const WINNIE = PAUSED_WINNIE.name;

/** A paused sample Challenge. */
const paused = (game: string) => PAUSED_WINNIE.challenges.find(c => c.game === game)!;

// Cuphead has a Counter, Celeste none; Hollow Knight and Hades are Won.
const CUPHEAD = paused("Cuphead");
const CELESTE = paused("Celeste");
const HOLLOW_KNIGHT = paused("Hollow Knight");
const HADES = paused("Hades");

/** What the harness hands out: how many deletes were confirmed. */
let attempts = 0;

/**
 * The rows with their menus, and the one modal of the list, as `ChallengeList` and its container have them.
 * @param challenges the rows, in the list's order
 * @returns the render function
 */
function deleting(challenges: FixtureChallenge[]) {
  const Harness = defineComponent({
    name: "DeleteChallengeHarness",
    setup() {
      attempts = 0;
      const asked = ref<FixtureChallenge | null>(null);
      const dialog = ref<{ open: () => void; close: () => void } | null>(null);

      function confirm() {
        attempts++;
        dialog.value?.close();
      }

      return () => page(
        WINNIE,
        h("div", { style: "max-width:1080px;padding-top:12px" }, [
          challengeList(challenges, "paused", {
            onMenu: (id, choice) => {
              if (choice !== "delete")
                return;
              asked.value = challenges.find(c => c.id === id) ?? null;
              dialog.value?.open();
            },
          }),
        ]),
        h(DeleteChallengeModal, {
          ref: dialog,
          game: asked.value?.game ?? "",
          counter: (asked.value?.target ?? 0) > 0,
          completes: asked.value && deleteCompletes(asked.value.id, challenges)
            ? WINNIE
            : undefined,
          onConfirm: confirm,
        }),
      );
    },
  });
  return () => h(Harness);
}

const meta = {
  title: "Run/Delete Challenge",
  decorators: [withMotionSurface],
  parameters: {
    layout: "fullscreen",
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;

/**
 * Picks Delete in a row's menu and waits for the modal.
 * @param canvasElement the story's canvas
 * @param game the row's game
 * @returns the menu's trigger and the modal
 */
async function askDelete(canvasElement: HTMLElement, game: string) {
  const trigger = within(rowOf(canvasElement, game)).getByRole("button", { name: `More options for ${game}` });
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", { name: `More options for ${game}` });
  await settled();
  await userEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
  const dialog = await within(canvasElement).findByRole("dialog", { name: `Delete ${game}?` });
  return { trigger, dialog };
}

/**
 * Stills the page for its picture.
 * @param canvasElement the story's canvas
 */
async function picture(canvasElement: HTMLElement) {
  stillLoops(canvasElement);
  await parkPointer();
  await finish(canvasElement);
}

export const Confirm: Story = {
  render: () => deleting([CUPHEAD, CELESTE, HOLLOW_KNIGHT]),
  async play({ canvasElement }) {
    // Without a Counter, the body leaves it out.
    const celeste = await askDelete(canvasElement, "Celeste");
    expect(celeste.dialog).toHaveTextContent("Its timer goes with it. This cannot be undone.");
    // The safe action takes the first focus; Esc is Cancel, and the focus is back on the menu's trigger.
    await waitFor(() => expect(within(celeste.dialog).getByRole("button", { name: "Cancel" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    await waitFor(() => expect(celeste.trigger).toHaveFocus());

    // With a Counter, the body names it. Cancel changes nothing.
    const cuphead = await askDelete(canvasElement, "Cuphead");
    expect(within(cuphead.dialog).getByRole("heading", { name: "Delete Cuphead?" })).toBeInTheDocument();
    expect(cuphead.dialog).toHaveTextContent("Its timer and Counter go with it. This cannot be undone.");
    expect(within(cuphead.dialog).queryByRole("button", { name: "Delete and complete" })).toBeNull();
    await userEvent.click(within(cuphead.dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(attempts).toBe(0);

    // The picture is of Cuphead's modal.
    const shown = await askDelete(canvasElement, "Cuphead");
    expect(within(shown.dialog).getByRole("button", { name: "Delete Challenge" })).toBeEnabled();
    expect(within(shown.dialog).queryByRole("alert")).toBeNull();
    await picture(canvasElement);
  },
};

export const DeleteAndComplete: Story = {
  render: () => deleting([CELESTE, HOLLOW_KNIGHT, HADES]),
  async play({ canvasElement }) {
    // A Won Challenge's delete does not complete the Winnie: the normal modal.
    const hades = await askDelete(canvasElement, "Hades");
    expect(within(hades.dialog).getByRole("button", { name: "Delete Challenge" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));

    // Celeste is the last Open Challenge and Won ones remain: the variant.
    const { dialog } = await askDelete(canvasElement, "Celeste");
    expect(dialog).toHaveTextContent(
      `It’s the last Challenge left to win, so ${WINNIE} becomes Complete and the Total Timer stops. `
      + "Its timer goes with it. This cannot be undone.",
    );
    expect(within(dialog).getByRole("button", { name: "Delete and complete" })).toBeEnabled();
    expect(within(dialog).queryByRole("button", { name: "Delete Challenge" })).toBeNull();
    await picture(canvasElement);
  },
};

export const Confirmed: Story = {
  render: () => deleting([CUPHEAD, CELESTE, HOLLOW_KNIGHT]),
  async play({ canvasElement }) {
    const { dialog } = await askDelete(canvasElement, "Cuphead");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete Challenge" }));

    // The confirm closes the modal at once: no busy button, and nothing to ask a second time.
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(attempts).toBe(1);

    await picture(canvasElement);
  },
};

// Delete Challenge in German (#543, spec #483): the variant for an Owner who chose Deutsch. The games and the Winnie's
// name stay as typed.
export const DeleteAndCompleteGerman: Story = {
  name: "Delete and complete, auf Deutsch",
  globals: { locale: "de" },
  render: () => deleting([CELESTE, HOLLOW_KNIGHT, HADES]),
  async play({ canvasElement }) {
    const trigger = within(rowOf(canvasElement, "Celeste")).getByRole("button", { name: "Weitere Optionen für Celeste" });
    await userEvent.click(trigger);
    const menu = await within(document.body).findByRole("menu", { name: "Weitere Optionen für Celeste" });
    await settled();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Löschen" }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: "Celeste löschen?" });
    expect(dialog).toHaveTextContent(
      `Das ist die letzte offene Challenge, also wird ${WINNIE} komplett und der Gesamt-Timer stoppt. `
      + "Ihr Timer verschwindet mit. Das lässt sich nicht rückgängig machen.",
    );
    expect(within(dialog).getByRole("button", { name: "Löschen und abschließen" })).toBeEnabled();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Abbrechen" })).toBeVisible());
    await picture(canvasElement);
  },
};
