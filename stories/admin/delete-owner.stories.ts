import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminDeleteOwnerModal from "../../app/components/admin/admin-delete-owner-modal.vue";
import UiButton from "../../app/components/ui/button.vue";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// The admin panel's confirm before deleting an Owner (#586, spec #566 story 49), modelled on the Delete Winnie modal
// (`tests/components/shell/delete-winnie.test.ts`): it names the Owner and how many Winnies go with them, and the delete is
// held. A small harness plays the page, with a delete that fails. Every name here is made up.

/** What the harness hands out: the dialog's `open`, and how many deletes were asked for. */
interface HarnessApi { open: () => void; attempts: () => number }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "DeleteOwnerHarness",
  props: {
    name: { type: String, required: true },
    winnieCount: { type: Number, required: true },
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
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      failed.value = true;
    }

    expose({
      open: () => dialog.value?.open(),
      attempts: () => attempts.value,
    });
    return () => h(AdminDeleteOwnerModal, {
      ref: dialog,
      name: props.name,
      winnieCount: props.winnieCount,
      pending: pending.value,
      failed: failed.value,
      onConfirm: confirm,
    });
  },
});

/**
 * The panel's page behind the modal's scrim, with the button that opens it.
 * @param name the Owner's name
 * @param winnieCount how many Winnies they have
 * @returns the page
 */
function frame(name: string, winnieCount: number) {
  return h("main", { style: "min-height:100vh;display:flex;flex-direction:column;gap:16px;padding:24px" }, [
    h(UiButton, {
      onClick: () => current?.open(),
    }, () => t("admin.deleteOwner.action")),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      name,
      winnieCount,
    }),
  ]);
}

const meta = {
  title: "Admin/Delete Owner",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const LONG_NAME = "an-owner-with-a-name-that-goes-on-and-on-and-on-and-on-and-on-and-on";

/**
 * Opens the modal with the page's button and waits for it.
 * @param canvasElement the story's canvas
 * @param name the Owner's name, in the title
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement, name: string) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("admin.deleteOwner.action"),
  }));
  return within(canvasElement).findByRole("dialog", {
    name: t("admin.deleteOwner.title", { name }),
  });
}

/** The confirm's accessible name: it is held, and says so. */
const held = (label: string) => t("ui.hold.label", { label });

export const Confirm: Story = {
  render: () => () => frame("kittyspeedruns", 7),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement, "kittyspeedruns");
    expect(dialog).toHaveTextContent(t("admin.deleteOwner.body", { count: 7 }, 7));
    // The safe action takes the first focus, as in the Delete Winnie modal.
    await waitFor(() => expect(within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    })).toHaveFocus());
    // A click deletes nothing: the delete is held.
    await userEvent.click(within(dialog).getByRole("button", {
      name: held(t("admin.deleteOwner.action")),
    }));
    expect(current?.attempts()).toBe(0);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNameNoWinnies: Story = {
  render: () => () => frame(LONG_NAME, 0),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement, LONG_NAME);
    expect(dialog).toHaveTextContent(t("admin.deleteOwner.body", { count: 0 }, 0));
    // The title stays inside the card.
    const card = dialog.getBoundingClientRect();
    const title = within(dialog).getByRole("heading").getBoundingClientRect();
    expect(title.right).toBeLessThanOrEqual(card.right);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Failed: Story = {
  render: () => () => frame("kittyspeedruns", 1),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement, "kittyspeedruns");
    await holdButton(within(dialog).getByRole("button", {
      name: held(t("admin.deleteOwner.action")),
    }));

    // The failure is announced, nothing was removed, and the action becomes Try again.
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("admin.deleteOwner.error"));
    expect(within(dialog).getByRole("button", {
      name: held(t("common.tryAgain")),
    })).toBeInTheDocument();
    expect(current?.attempts()).toBe(1);

    await parkPointer();
    await finish(canvasElement);
  },
};
