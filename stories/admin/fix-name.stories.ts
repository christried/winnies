import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminFixNameModal from "../../app/components/admin/admin-fix-name-modal.vue";
import UiButton from "../../app/components/ui/button.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// The admin panel's fix of a Game's or a Win Condition's name (spec #654 stories 18, 21, 22 and 34, #704): one field,
// filled with the name shown now. A small harness plays the page: a name whose key another Game already has is refused
// with the advice to merge, and stays in the dialog; any other is saved and the dialog closes. Every name here is made
// up.

/** The Game whose name the harness refuses. */
const OTHER = "Elden Ring";

/** What the harness hands out: the dialog's `open`, and the names saved. */
interface HarnessApi { open: () => void; saved: () => string[] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "FixNameHarness",
  props: {
    name: { type: String, required: true },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const error = ref<string>();
    const saved = ref<string[]>([]);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    async function save(name: string) {
      pending.value = true;
      error.value = undefined;
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      if (name.toLowerCase() === OTHER.toLowerCase()) {
        error.value = t("errors.gameNameTaken", { name: OTHER });
        return;
      }
      saved.value = [...saved.value, name];
      dialog.value?.close();
    }

    expose({
      open: () => dialog.value?.open(),
      saved: () => saved.value,
    });
    return () => h(AdminFixNameModal, {
      ref: dialog,
      name: props.name,
      pending: pending.value,
      error: error.value,
      onSave: save,
    });
  },
});

/**
 * The Game's page behind the modal's scrim, with the button that opens it.
 * @param name the name shown now
 * @returns the page
 */
function frame(name: string) {
  return h("main", { style: "min-height:100vh;display:flex;flex-direction:column;gap:16px;padding:24px" }, [
    h(UiButton, {
      onClick: () => current?.open(),
    }, () => t("admin.catalog.game.fixName")),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      name,
    }),
  ]);
}

const meta = {
  title: "Admin/Fix Name",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens the modal with the page's button and waits for it.
 * @param canvasElement the story's canvas
 * @param name the name shown now, in the title
 * @returns the dialog and its field
 */
async function open(canvasElement: HTMLElement, name: string) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("admin.catalog.game.fixName"),
  }));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("admin.catalog.fixName.title", { name }),
  });
  const field = within(dialog).getByRole("textbox", {
    name: t("admin.catalog.fixName.label"),
  });
  return { dialog, field };
}

export const Fixed: Story = {
  render: () => () => frame("Elden Rign"),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, "Elden Rign");
    // The field opens with the name shown now, and takes the focus.
    expect(field).toHaveValue("Elden Rign");
    await waitFor(() => expect(field).toHaveFocus());
    expect(dialog).toHaveTextContent(t("admin.catalog.fixName.hint"));

    await userEvent.clear(field);
    await userEvent.type(field, "  Elden Ring Nightreign ");
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.fixName.action"),
    }));

    // Saved trimmed, and the dialog closes.
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual(["Elden Ring Nightreign"]);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Refused: Story = {
  render: () => () => frame("Elden Rign"),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, "Elden Rign");
    await userEvent.clear(field);
    await userEvent.type(field, "elden ring");
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.fixName.action"),
    }));

    // The refusal says to merge instead, under the field, and the dialog keeps what was typed.
    expect(await within(dialog).findByText(t("errors.gameNameTaken", { name: OTHER }))).toBeVisible();
    expect(field).toHaveValue("elden ring");
    expect(current?.saved()).toEqual([]);

    await parkPointer();
    await finish(canvasElement);
  },
};
