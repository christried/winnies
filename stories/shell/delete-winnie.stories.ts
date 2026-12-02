import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { DeleteWinnieFixture } from "./delete-winnie.fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import WinnieDeleteWinnieDialog from "../../app/components/winnie/delete-winnie-dialog.vue";
import { finish, parkPointer } from "../support/component-checks";
import { headingCss } from "../support/html";
import { frames } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { SEVERAL_CHALLENGES } from "./delete-winnie.fixtures";

// The Delete Winnie modal of #400, one story per frame of the handoff: 14a asks, 14b is busy, 14c has failed. The dialog
// is presentational: the Workspace's container deletes and tells it `pending` and `failed`. Here a small harness plays
// that container, with a delete that never answers (14b) or that fails (14c).

const ERROR = "Couldn’t delete this Winnie. Nothing was removed. Check your connection and try again.";

/** What the harness hands out: the dialog's `open`, and how many deletes were asked for. */
interface HarnessApi { open: () => void; attempts: () => number }

let current: HarnessApi | null = null;

/** How the harness's delete ends: `hold` never answers, `fail` fails on the next task. */
type Outcome = "hold" | "fail";

const Harness = defineComponent({
  name: "DeleteWinnieHarness",
  props: {
    winnie: { type: Object as () => DeleteWinnieFixture, required: true },
    outcome: { type: String as () => Outcome, required: true },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const failed = ref(false);
    const attempts = ref(0);
    const dialog = ref<{ open: () => void } | null>(null);

    async function confirm() {
      attempts.value++;
      pending.value = true;
      failed.value = false;
      if (props.outcome === "hold")
        return;
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      failed.value = true;
    }

    expose({
      open: () => dialog.value?.open(),
      attempts: () => attempts.value,
    });
    return () => h(WinnieDeleteWinnieDialog, {
      ref: dialog,
      name: props.winnie.name,
      challengeCount: props.winnie.challengeCount,
      pending: pending.value,
      failed: failed.value,
      onConfirm: confirm,
    });
  },
});

const TRIGGER = "Open Delete Winnie";

/**
 * The frame: the Workspace's place for the Winnie (its name on a panel, and the button that opens the modal) behind the
 * modal's scrim.
 * @param winnie the Winnie to delete
 * @param outcome how its delete ends
 * @returns the page
 */
function frame(winnie: DeleteWinnieFixture, outcome: Outcome) {
  return h("main", {
    style: "min-height:100vh;display:flex;flex-direction:column;align-items:stretch;gap:16px;padding:24px",
  }, [
    h("div", {
      style: "display:flex;align-items:center;justify-content:space-between;gap:16px;padding:24px 28px;"
        + "background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, winnie.name),
      h(UiButton, {
        onClick: () => current?.open(),
      }, () => TRIGGER),
    ]),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      winnie,
      outcome,
    }),
  ]);
}

const meta = {
  title: "Shell/Delete Winnie",
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TITLE = `Delete ${SEVERAL_CHALLENGES.name}?`;
const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;

/** Opens the modal with the trigger and waits for its content. */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
  return within(canvasElement).findByRole("dialog", { name: TITLE });
}

export const Frame14aConfirm: Story = {
  name: "14a confirm",
  render: () => () => frame(SEVERAL_CHALLENGES, "hold"),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    // In the document, not "visible": under full motion the card is still fading in.
    expect(within(dialog).getByRole("heading", { name: TITLE })).toBeInTheDocument();
    expect(dialog).toHaveTextContent("This also deletes its 8 Challenges. This cannot be undone.");
    // The safe action takes the first focus (07-accessibility.md, Delete Winnie).
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
    expect(within(dialog).getByRole("button", { name: "Delete Winnie" })).toBeEnabled();
    expect(within(dialog).queryByRole("alert")).toBeNull();

    // Esc is Cancel: the modal closes and the focus is back on what opened it.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(within(canvasElement).getByRole("button", { name: TRIGGER })).toHaveFocus();
    expect(current?.attempts()).toBe(0);

    // The picture is of the open modal.
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Frame14bBusy: Story = {
  name: "14b busy",
  render: () => () => frame(SEVERAL_CHALLENGES, "hold"),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete Winnie" }));

    const busy = await within(dialog).findByRole("button", { name: "Deleting…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();

    // Esc, the scrim and Cancel do nothing while it deletes.
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(document.querySelector<HTMLElement>("[data-scrim]")!);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await frames(3);
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(dialogOf(canvasElement).open).toBe(true);
    // A press on the busy button asks for nothing more.
    await userEvent.click(busy);
    expect(current?.attempts()).toBe(1);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Frame14cError: Story = {
  name: "14c error",
  render: () => () => frame(SEVERAL_CHALLENGES, "fail"),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete Winnie" }));

    // The failure is announced, and the action becomes Try again, with the focus on it.
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent(ERROR);
    const retry = within(dialog).getByRole("button", { name: "Try again" });
    expect(retry).toHaveFocus();
    expect(within(dialog).queryByRole("button", { name: "Delete Winnie" })).toBeNull();
    expect(dialogOf(canvasElement).open).toBe(true);
    // The body still says what would go.
    expect(dialog).toHaveTextContent("This also deletes its 8 Challenges. This cannot be undone.");

    // Try again asks again; this harness fails again, and the modal says so again.
    await userEvent.click(retry);
    expect(current?.attempts()).toBe(2);
    await within(dialog).findByRole("button", { name: "Deleting…" });
    expect(await within(dialog).findByRole("button", { name: "Try again" })).toHaveFocus();
    expect(within(dialog).getByRole("alert")).toHaveTextContent(ERROR);

    await parkPointer();
    await finish(canvasElement);
  },
};
