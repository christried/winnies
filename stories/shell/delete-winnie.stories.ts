import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { DeleteWinnieFixture } from "../support/shell-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import DeleteWinnieModal from "../../app/components/winnie/delete-winnie-modal.vue";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { headingCss } from "../support/html";
import { frames } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectHoldLine, expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { SEVERAL_CHALLENGES } from "../support/shell-fixtures";
import { t } from "../support/words";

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
    return () => h(DeleteWinnieModal, {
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
// The confirm is held, not clicked (#507), and its name says so.
const CONFIRM = "Delete Winnie, hold to confirm";
const RETRY = "Try again, hold to confirm";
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
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    await waitFor(() => expect(cancel).toHaveFocus());
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    expect(confirm).toBeEnabled();
    // A click deletes nothing: it shows the hint.
    await userEvent.click(confirm);
    expect(await within(dialog).findByText("Hold to confirm")).toBeInTheDocument();
    expect(current?.attempts()).toBe(0);
    expect(within(dialog).queryByRole("alert")).toBeNull();

    // Esc takes the hint first, as with any tooltip; the next Esc is Cancel: the modal closes and the focus is back on
    // what opened it.
    await userEvent.keyboard("{Escape}");
    expect(dialogOf(canvasElement).open).toBe(true);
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
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));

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
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));

    // The failure is announced, and the action becomes Try again, with the focus on it.
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent(ERROR);
    const retry = within(dialog).getByRole("button", { name: RETRY });
    expect(retry).toHaveFocus();
    expect(within(dialog).queryByRole("button", { name: /Delete Winnie/ })).toBeNull();
    expect(dialogOf(canvasElement).open).toBe(true);
    // The body still says what would go.
    expect(dialog).toHaveTextContent("This also deletes its 8 Challenges. This cannot be undone.");

    // Try again is held too, and asks again; this harness fails again, and the modal says so again.
    await userEvent.click(retry);
    expect(current?.attempts()).toBe(1);
    await holdButton(retry);
    expect(current?.attempts()).toBe(2);
    expect(await within(dialog).findByRole("button", { name: RETRY })).toHaveFocus();
    expect(within(dialog).getByRole("alert")).toHaveTextContent(ERROR);

    await parkPointer();
    await finish(canvasElement);
  },
};

// Delete Winnie in German (#543, spec #483): the frames for an Owner who chose Deutsch, the count in number and case. The
// trigger is the story's own fixture.
const DE_TITLE = `${SEVERAL_CHALLENGES.name} löschen?`;
const DE_BODY = "Damit werden auch ihre 8 Challenges gelöscht. Das lässt sich nicht rückgängig machen.";

export const Frame14aConfirmGerman: Story = {
  name: "14a confirm, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => frame(SEVERAL_CHALLENGES, "hold"),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: DE_TITLE });
    expect(dialog).toHaveTextContent(DE_BODY);
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Abbrechen" })).toBeVisible());
    const confirm = within(dialog).getByRole("button", { name: "Winnie löschen, zum Bestätigen halten" });
    await userEvent.click(confirm);
    expect(await within(canvasElement).findByText("Zum Bestätigen halten")).toBeInTheDocument();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Frame14bBusyGerman: Story = {
  name: "14b busy, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => frame(SEVERAL_CHALLENGES, "hold"),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: DE_TITLE });
    await holdButton(within(dialog).getByRole("button", { name: "Winnie löschen, zum Bestätigen halten" }));
    expect(await within(dialog).findByRole("button", { name: "Wird gelöscht…" })).toHaveAttribute("aria-busy", "true");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Frame14cErrorGerman: Story = {
  name: "14c error, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => frame(SEVERAL_CHALLENGES, "fail"),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: DE_TITLE });
    await holdButton(within(dialog).getByRole("button", { name: "Winnie löschen, zum Bestätigen halten" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Die Winnie ließ sich nicht löschen. Es wurde nichts entfernt. Prüf deine Verbindung und versuch es nochmal.",
    );
    expect(within(dialog).getByRole("button", { name: "Nochmal versuchen, zum Bestätigen halten" })).toHaveFocus();
    expect(dialog).toHaveTextContent(DE_BODY);
    await parkPointer();
    await finish(canvasElement);
  },
};

// Delete Winnie on a phone (14a-phone, D36, D44; #674): a sheet docked to the bottom edge, Cancel over the held confirm
// at full width, the hold line under it; a 30-character name wraps on whole words. A failure keeps the sheet.
export const Frame14aConfirmPhone: Story = {
  name: "14a confirm, phone",
  parameters: PHONE,
  render: () => () => frame(SEVERAL_CHALLENGES, "fail"),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    expectStackedActions(card, [cancel, confirm]);
    expectHoldLine(dialog, confirm);

    await holdButton(confirm);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(ERROR);
    await expectSheet(dialog);
    expect(within(dialog).getByRole("button", { name: RETRY })).toHaveFocus();
    await parkPointer();
    await finish(canvasElement);
  },
};
