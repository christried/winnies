import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import ProfileDeleteAccountPanel from "../../app/components/profile/profile-delete-account-panel.vue";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { withMotionSurface } from "../support/motion-surface";
import { expectHoldLine, expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { t } from "../support/words";

// The Profile's Delete account part (#616, spec #602 stories 73 to 77), as its container hands it the Owner's Winnies:
// the part in the danger colour, its confirm with one and with many Winnies, and an Admin's sentence instead of the
// button. A small harness plays the container, with a delete that fails. The hand-off draws the Profile only on a phone (21a-phone to 21c-phone, #675); on the desktop it is built from
// the kit in the Workspace's look (`docs/design-deviations.md`).

/** What the harness hands out: how many deletes were asked for. */
interface HarnessApi { attempts: () => number }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "DeleteAccountHarness",
  props: {
    winnieCount: { type: Number, required: true },
    admin: { type: Boolean, default: false },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const failed = ref(false);
    const attempts = ref(0);

    async function confirm() {
      attempts.value++;
      pending.value = true;
      failed.value = false;
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      failed.value = true;
    }

    expose({
      attempts: () => attempts.value,
    });
    return () => h(ProfileDeleteAccountPanel, {
      winnieCount: props.winnieCount,
      admin: props.admin,
      pending: pending.value,
      failed: failed.value,
      onConfirm: confirm,
    });
  },
});

/**
 * The part as the Profile shows it: in the page's `main`, under its heading.
 * @param winnieCount the Owner's Winnies
 * @param admin whether the Owner is an Admin
 * @returns the page
 */
function page(winnieCount: number, admin = false) {
  return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
    h("h1", { class: "sr-only" }, t("profile.heading")),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      winnieCount,
      admin,
    }),
  ]);
}

const meta = {
  title: "Profile/Delete account",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The part, named by its heading. */
function part(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: t("profile.deleteAccount.heading"),
  });
}

/**
 * Opens the confirm with the part's button and waits for it.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(part(canvasElement)).getByRole("button", {
    name: t("profile.deleteAccount.action"),
  }));
  return within(canvasElement).findByRole("dialog", {
    name: t("profile.deleteAccount.title"),
  });
}

/** The confirm's accessible name: it is held, and says so. */
const held = (label: string) => t("ui.hold.label", { label });

export const Owner: Story = {
  render: () => page(3),
  async play({ canvasElement }) {
    const shown = part(canvasElement);
    expect(shown).toHaveTextContent(t("profile.deleteAccount.lead"));
    expect(within(shown).getByRole("button", {
      name: t("profile.deleteAccount.action"),
    })).toBeVisible();

    await finish(canvasElement);
  },
};

export const ConfirmOneWinnie: Story = {
  render: () => page(1),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(dialog).toHaveTextContent(t("profile.deleteAccount.body", { count: 1 }, 1));
    // The safe action takes the first focus, as in the Delete Winnie modal.
    await waitFor(() => expect(within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    })).toHaveFocus());
    // A click deletes nothing: the delete is held.
    await userEvent.click(within(dialog).getByRole("button", {
      name: held(t("profile.deleteAccount.action")),
    }));
    expect(current?.attempts()).toBe(0);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const ConfirmManyWinnies: Story = {
  render: () => page(12),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(dialog).toHaveTextContent(t("profile.deleteAccount.body", { count: 12 }, 12));

    await parkPointer();
    await finish(canvasElement);
  },
};

export const EscCancels: Story = {
  render: () => page(2),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await waitFor(() => expect(within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    })).toHaveFocus());

    await userEvent.keyboard("{Escape}");

    // The modal closes, and the focus is back on what opened it.
    await waitFor(() => expect((dialog as HTMLDialogElement).open).toBe(false));
    expect(within(part(canvasElement)).getByRole("button", {
      name: t("profile.deleteAccount.action"),
    })).toHaveFocus();
    expect(current?.attempts()).toBe(0);
    await finish(canvasElement);
  },
};

export const Failed: Story = {
  render: () => page(1),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await holdButton(within(dialog).getByRole("button", {
      name: held(t("profile.deleteAccount.action")),
    }));

    // The failure is announced, nothing was removed, and the action becomes Try again.
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("profile.deleteAccount.error"));
    expect(within(dialog).getByRole("button", {
      name: held(t("common.tryAgain")),
    })).toBeInTheDocument();
    expect(current?.attempts()).toBe(1);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Admin: Story = {
  render: () => page(4, true),
  async play({ canvasElement }) {
    const shown = part(canvasElement);
    expect(shown).toHaveTextContent(t("profile.deleteAccount.admin"));
    expect(within(shown).queryByRole("button")).toBeNull();

    await finish(canvasElement);
  },
};

// On a phone (#675, frame 21c-phone; D36, D44): Delete account runs at the part's width, and its confirm is the sheet,
// Cancel over the held confirm at full width with the hold line under it. A failure keeps the sheet.
export const ConfirmPhone: Story = {
  parameters: PHONE,
  render: () => page(12),
  async play({ canvasElement }) {
    const shown = part(canvasElement);
    const button = within(shown).getByRole("button", {
      name: t("profile.deleteAccount.action"),
    });
    expect(button.getBoundingClientRect().width).toBeGreaterThan(shown.getBoundingClientRect().width - 60);

    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    expect(dialog).toHaveTextContent(t("profile.deleteAccount.body", { count: 12 }, 12));
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    await waitFor(() => expect(cancel).toHaveFocus());
    const confirm = within(dialog).getByRole("button", {
      name: held(t("profile.deleteAccount.action")),
    });
    expectStackedActions(card, [cancel, confirm]);
    expectHoldLine(dialog, confirm);

    await holdButton(confirm);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("profile.deleteAccount.error"));
    await expectSheet(dialog);
    expect(current?.attempts()).toBe(1);
    await parkPointer();
    await finish(canvasElement);
  },
};
