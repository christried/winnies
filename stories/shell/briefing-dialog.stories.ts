import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import BriefingModal from "../../app/components/winnie/briefing-modal.vue";
import { fieldErrorMessage } from "../../app/utils/api-error";
import { briefingSchema } from "../../shared/schemas/winnie";
import { finish, parkPointer, settled } from "../support/component-checks";
import { modalFrame } from "../support/modal-frame";
import { withMotionSurface } from "../support/motion-surface";
import { expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { BRIEFING } from "../support/run-fixtures";
import { colourOf } from "../support/ui-kit";
import { t } from "../support/words";

// The Briefing dialog (#766, spec #763; frames 31b and 31b-phone): Add Briefing on a Winnie without one, Edit Briefing
// on one with it, the field with its count "n / 1000" from the first character, the hint, and on Edit the line that
// emptying it removes the Briefing. Past 1000 characters the text stays, the count turns Cherry and Save is refused
// with "Briefing is too long.". On a phone it is a sheet. The dialog is presentational: a harness plays its container
// (`WorkspaceBriefingModal`) with the same check (`briefingSchema`) and keeps what was saved.

/** What was saved last: the Briefing as the server keeps it, null for none; undefined before any save. */
let saved: string | null | undefined;

/**
 * The container the stories render: the dialog with a Winnie's Briefing, saved at once and closed.
 * @param briefing the Winnie's Briefing when the dialog opens, null for none
 * @returns the component
 */
function harness(briefing: string | null) {
  return defineComponent({
    name: "BriefingHarness",
    setup(_, { expose }) {
      const { t: translate } = useI18n();
      const modal = ref<(ModalApi & { shake: () => void }) | null>(null);
      const text = ref("");
      const error = ref<string>();
      expose({
        open: () => {
          saved = undefined;
          text.value = briefing ?? "";
          error.value = undefined;
          modal.value?.open();
        },
        close: () => modal.value?.close(),
      });
      return () => h(BriefingModal, {
        "ref": modal,
        "modelValue": text.value,
        "onUpdate:modelValue": (value: string) => {
          text.value = value;
          error.value = undefined;
        },
        "editing": briefing !== null,
        "error": error.value,
        "onSave": () => {
          const parsed = briefingSchema.safeParse(text.value);
          if (!parsed.success) {
            error.value = fieldErrorMessage(parsed.error.issues[0]?.message, translate);
            return;
          }
          saved = parsed.data;
          modal.value?.close();
        },
      });
    },
  });
}

/**
 * A full-screen frame: the page with the Winnie menu's entry that opens the dialog.
 * @param briefing the Winnie's Briefing, null for none
 * @returns the render function
 */
function frame(briefing: string | null) {
  return modalFrame("Kitty vs. the world", {
    label: () => briefing === null
      ? t("workspace.winnieMenu.addBriefing")
      : t("workspace.winnieMenu.editBriefing"),
    icon: briefing === null
      ? "assignment_add"
      : "assignment",
  }, harness(briefing));
}

const meta = {
  title: "Shell/Briefing dialog",
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens the dialog with the page's button, and waits for it to stand still with the caret in its field.
 * @param canvasElement the story's canvas
 * @param title the dialog's title
 * @returns the dialog and its field
 */
async function open(canvasElement: HTMLElement, title: string) {
  const trigger = within(canvasElement).getAllByRole("button")[0]!;
  await userEvent.click(trigger);
  const dialog = await within(canvasElement).findByRole("dialog", { name: title });
  const field = within(dialog).getByRole("textbox", {
    name: t("workspace.briefingModal.label"),
  });
  // Its entrance has ended and the caret is in the field: a press while the card still grows could land on the scrim.
  await settled();
  await waitFor(() => expect(field).toHaveFocus());
  return { dialog, field };
}

/**
 * The dialog's Save.
 * @param dialog the open dialog
 * @returns the button
 */
function saveOf(dialog: HTMLElement) {
  return within(dialog).getByRole("button", {
    name: t("workspace.briefingModal.save"),
  });
}

/**
 * The count above the field.
 * @param dialog the open dialog
 * @returns its element
 */
const countOf = (dialog: HTMLElement) => within(dialog).getByText(/^\d+ \/ 1000/);

export const Empty: Story = {
  render: frame(null),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("workspace.briefingModal.addTitle"));
    // The caret is in the field, the Sky disc beside the title, and the line under it says who reads it.
    await waitFor(() => expect(field).toHaveFocus());
    const disc = dialog.querySelector<HTMLElement>("[data-modal-disc]")!;
    expect(getComputedStyle(disc).backgroundColor).toBe(colourOf("--color-ready", "backgroundColor"));
    expect(dialog).toHaveTextContent(t("workspace.briefingModal.lead"));
    expect(dialog).toHaveTextContent(t("workspace.briefingModal.hint"));
    expect(dialog).not.toHaveTextContent(t("workspace.briefingModal.emptyHint"));
    expect(field).toHaveAttribute("placeholder", t("workspace.briefingModal.placeholder"));
    // The count shows from the first character.
    expect(countOf(dialog)).toHaveTextContent("0 / 1000");
    expect(field.offsetHeight).toBeGreaterThanOrEqual(220);

    // Return makes a new line, and Save keeps the line breaks.
    await userEvent.type(field, "Download everything.{Enter}Play the tutorial.");
    expect(countOf(dialog)).toHaveTextContent("39 / 1000");
    await userEvent.click(saveOf(dialog));
    expect(saved).toBe("Download everything.\nPlay the tutorial.");

    await open(canvasElement, t("workspace.briefingModal.addTitle"));
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Filled: Story = {
  render: frame(BRIEFING),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("workspace.briefingModal.editTitle"));
    expect(field).toHaveValue(BRIEFING);
    expect(countOf(dialog)).toHaveTextContent(`${BRIEFING.length} / 1000`);
    expect(dialog).toHaveTextContent(t("workspace.briefingModal.emptyHint"));

    // Saving it empty removes the Briefing.
    await userEvent.clear(field);
    await userEvent.click(saveOf(dialog));
    expect(saved).toBeNull();

    // Cancel leaves it as it was.
    const again = await open(canvasElement, t("workspace.briefingModal.editTitle"));
    await userEvent.type(again.field, " More.");
    await userEvent.click(within(again.dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    }));
    expect(saved).toBeUndefined();

    await open(canvasElement, t("workspace.briefingModal.editTitle"));
    await parkPointer();
    await finish(canvasElement);
  },
};

export const OverTheLimit: Story = {
  name: "Over the limit",
  render: frame(BRIEFING),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("workspace.briefingModal.editTitle"));
    // The text may run past 1000: the field takes it, the count turns Cherry.
    await userEvent.paste("x".repeat(1013 - BRIEFING.length));
    expect(field).toHaveValue(`${BRIEFING}${"x".repeat(1013 - BRIEFING.length)}`);
    const count = countOf(dialog);
    expect(count).toHaveTextContent("1013 / 1000");
    expect(getComputedStyle(count).color).toBe(colourOf("--color-danger-text", "color"));

    // Save is refused with the field's error, and nothing is saved.
    await userEvent.click(saveOf(dialog));
    expect(await within(dialog).findByText(t("errors.fields.briefingTooLong"))).toBeVisible();
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(saved).toBeUndefined();
    await parkPointer();
    await finish(canvasElement);
  },
};

// Blanks and line breaks around the text are dropped on Save, so the count leaves them out too: a text over 1000 only by
// them counts 1000, stays muted, and saves.
export const BlanksAround: Story = {
  name: "Blanks around the text",
  render: frame(null),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("workspace.briefingModal.addTitle"));
    await userEvent.paste(`  ${"x".repeat(1000)}\n\n  `);
    expect(field).toHaveValue(`  ${"x".repeat(1000)}\n\n  `);
    const count = countOf(dialog);
    expect(count).toHaveTextContent("1000 / 1000");
    expect(getComputedStyle(count).color).toBe(colourOf("--color-text-muted", "color"));

    await userEvent.click(saveOf(dialog));
    expect(saved).toBe("x".repeat(1000));
    await finish(canvasElement);
  },
};

// On a phone (31b-phone): the dialog is a sheet, Cancel over Save at full width.
export const Phone: Story = {
  parameters: PHONE,
  render: frame(BRIEFING),
  async play({ canvasElement }) {
    const root = document.documentElement;
    expect(root.clientWidth).toBe(390);
    const { dialog, field } = await open(canvasElement, t("workspace.briefingModal.editTitle"));
    const card = await expectSheet(dialog);
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    expectStackedActions(card, [
      within(dialog).getByRole("button", {
        name: t("ui.modal.cancel"),
      }),
      saveOf(dialog),
    ]);
    expect(field.getBoundingClientRect().right).toBeLessThanOrEqual(390);

    await userEvent.paste("x".repeat(1000));
    await userEvent.click(saveOf(dialog));
    expect(await within(dialog).findByText(t("errors.fields.briefingTooLong"))).toBeVisible();
    expect(saved).toBeUndefined();
    await parkPointer();
    await finish(canvasElement);
  },
};
