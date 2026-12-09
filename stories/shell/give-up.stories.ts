import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import GiveUpModal from "../../app/components/winnie/give-up-modal.vue";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { headingCss } from "../support/html";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE } from "../support/shell-fixtures";
import { colourOf, cutMarkup } from "../support/ui-kit";

// The Give up dialog of spec #165 (frame 23b, `phone-part5.md` `give-up-modal`): the kit's modal, as Delete Winnie's, with
// its confirm held for a second, but on Mist with the flag and in the plain control colour, since nothing is lost. Its
// line says the Winnie can be picked up again. The dialog is presentational: the Workspace's container gives up and
// closes it at once. Here a small harness plays that container and counts the confirms.

/** What the harness hands out: the dialog's `open`, and how many give ups were confirmed. */
interface HarnessApi { open: () => void; confirms: () => number }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "GiveUpHarness",
  setup(_, { expose }) {
    const confirms = ref(0);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    expose({
      open: () => dialog.value?.open(),
      confirms: () => confirms.value,
    });
    return () => h(GiveUpModal, {
      ref: dialog,
      name: CURRENT_WINNIE.name,
      onConfirm: () => {
        confirms.value++;
        dialog.value?.close();
      },
    });
  },
});

const TRIGGER = "Open Give up";

/**
 * The frame: the Workspace's place for the Winnie (its name on a panel, and the button that opens the dialog) behind the
 * dialog's scrim.
 * @returns the page
 */
function frame() {
  return h("main", {
    style: "min-height:100vh;display:flex;flex-direction:column;align-items:stretch;gap:16px;padding:16px",
  }, [
    h("div", {
      style: "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding:24px 28px;"
        + "background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, CURRENT_WINNIE.name),
      h(UiButton, {
        onClick: () => current?.open(),
      }, () => TRIGGER),
    ]),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
    }),
  ]);
}

const meta = {
  title: "Shell/Give up",
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TITLE = `Give up ${CURRENT_WINNIE.name}?`;
const LINE = "Every timer stops and the Winnie stands still, just as it is now. You can pick it up again any time.";
// The confirm is held, not clicked, as Delete Winnie's (#507), and its name says so.
const CONFIRM = "Give up, hold to confirm";
const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;

/**
 * Whether an element's first icon is the flag, in any of its cuts.
 * @param el the element that holds the icon
 * @returns true for the flag
 */
function drawsFlag(el: Element): boolean {
  const svg = el.querySelector("svg")?.innerHTML;
  return ([
    "w500",
    "w500-fill",
    "w600",
    "w700-fill",
  ] as const).some(cut => svg === cutMarkup("flag", cut));
}

/**
 * Opens the dialog with the trigger and waits for its content.
 * @param canvasElement the story's canvas
 * @param title the dialog's name
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement, title = TITLE) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
  return within(canvasElement).findByRole("dialog", { name: title });
}

/**
 * The dialog's look: the flag on a Mist disc with its ring, and a confirm in the plain control colour, never Cherry.
 * @param dialog the open dialog
 * @param confirm its confirm
 */
function expectLook(dialog: HTMLElement, confirm: HTMLElement) {
  const disc = dialog.querySelector<HTMLElement>("[data-modal-disc]")!;
  expect(getComputedStyle(disc).backgroundColor).toBe(colourOf("--color-gone-surface", "backgroundColor"));
  expect(getComputedStyle(disc).boxShadow).toMatch(/ 0px 0px 0px 2px inset$/);
  expect(drawsFlag(disc)).toBe(true);
  expect(getComputedStyle(confirm).backgroundColor).toBe(colourOf("--color-control", "backgroundColor"));
  expect(drawsFlag(confirm)).toBe(true);
}

export const Frame23bConfirm: Story = {
  name: "23b confirm",
  render: () => () => frame(),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(within(dialog).getByRole("heading", { name: TITLE })).toBeInTheDocument();
    expect(dialog).toHaveTextContent(LINE);
    // The safe action takes the first focus, as on Delete Winnie.
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    expectLook(dialog, confirm);

    // A click gives nothing up: it shows the hint.
    await userEvent.click(confirm);
    expect(await within(dialog).findByText("Hold to confirm")).toBeInTheDocument();
    expect(current?.confirms()).toBe(0);

    // Esc takes the hint first, as with any tooltip; the next Esc is Cancel: the dialog closes, the focus back on what
    // opened it, and nothing is given up.
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(within(canvasElement).getByRole("button", { name: TRIGGER })).toHaveFocus();
    expect(current?.confirms()).toBe(0);

    // Held for a second, it gives up once and the container closes it.
    const again = await open(canvasElement);
    await holdButton(within(again).getByRole("button", { name: CONFIRM }));
    expect(current?.confirms()).toBe(1);
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));

    // The picture is of the open dialog.
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// The Give up dialog in German (spec #165 story 94): "du" and "die Winnie".
export const Frame23bConfirmGerman: Story = {
  name: "23b confirm, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => frame(),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement, `${CURRENT_WINNIE.name} aufgeben?`);
    expect(dialog).toHaveTextContent(
      "Alle Timer stoppen und die Winnie bleibt genau so stehen, wie sie jetzt ist. Du kannst jederzeit weitermachen.",
    );
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Abbrechen" })).toHaveFocus());
    const confirm = within(dialog).getByRole("button", { name: "Aufgeben, zum Bestätigen halten" });
    expectLook(dialog, confirm);
    await userEvent.click(confirm);
    expect(await within(canvasElement).findByText("Zum Bestätigen halten")).toBeInTheDocument();
    expect(current?.confirms()).toBe(0);
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (spec #165 story 95): the dialog fits the 390px screen, nothing scrolls sideways, and the hold works there.
export const Frame23bConfirmPhone: Story = {
  name: "23b confirm, phone",
  parameters: {
    viewport: { defaultViewport: "phone" },
  },
  render: () => () => frame(),
  async play({ canvasElement }) {
    const root = document.documentElement;
    expect(root.clientWidth).toBe(390);
    const dialog = await open(canvasElement);
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    await waitFor(() => expect(confirm).toBeVisible());
    const card = dialog.querySelector<HTMLElement>("[data-card]")!.getBoundingClientRect();
    expect(card.left).toBeGreaterThanOrEqual(0);
    expect(card.right).toBeLessThanOrEqual(390);
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    for (const button of [
      confirm,
      within(dialog).getByRole("button", { name: "Cancel" }),
    ]) {
      const box = button.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(card.left);
      expect(box.right).toBeLessThanOrEqual(card.right);
    }

    await holdButton(confirm);
    expect(current?.confirms()).toBe(1);

    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};
