import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminExpectedTimeModal from "../../app/components/admin/admin-expected-time-modal.vue";
import UiButton from "../../app/components/ui/button.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// The admin panel's Expected time of a Win Condition (spec #654 stories 60 to 62, #706): hours and minutes, whole minutes
// from 1 minute to 999 hours. A small harness plays the page: it saves what is in range, a moment later, and closes the
// dialog. A time out of range is refused under the fields before anything is saved. Every name here is made up.

/** What the harness hands out: the dialog's `open`, and the times saved. */
interface HarnessApi { open: () => void; saved: () => number[] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "ExpectedTimeHarness",
  props: {
    seconds: { type: null as unknown as () => number | null, default: null },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const saved = ref<number[]>([]);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    async function save(seconds: number) {
      pending.value = true;
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      saved.value = [...saved.value, seconds];
      dialog.value?.close();
    }

    expose({
      open: () => dialog.value?.open(),
      saved: () => saved.value,
    });
    return () => h(AdminExpectedTimeModal, {
      ref: dialog,
      name: "Elden Ring, Hitless",
      seconds: props.seconds,
      pending: pending.value,
      onSave: save,
    });
  },
});

/**
 * The Game's page behind the modal's scrim, with the button that opens it.
 * @param seconds the Admin's time now, none for null
 * @returns the page
 */
function frame(seconds: number | null) {
  return h("main", { style: "min-height:100vh;display:flex;flex-direction:column;gap:16px;padding:24px" }, [
    h(UiButton, {
      onClick: () => current?.open(),
    }, () => "Open"),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      seconds,
    }),
  ]);
}

const meta = {
  title: "Admin/Expected Time",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens the modal with the page's button and waits for it.
 * @param canvasElement the story's canvas
 * @returns the dialog and its fields
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Open" }));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("admin.catalog.expectedTime.title", { name: "Elden Ring, Hitless" }),
  });
  return {
    dialog,
    hours: within(dialog).getByRole("spinbutton", {
      name: t("admin.catalog.expectedTime.hours"),
    }),
    minutes: within(dialog).getByRole("spinbutton", {
      name: t("admin.catalog.expectedTime.minutes"),
    }),
    save: within(dialog).getByRole("button", {
      name: t("admin.catalog.expectedTime.action"),
    }),
  };
}

// Without an Admin's time the fields are empty; hours and minutes make the seconds.
export const Set: Story = {
  render: () => () => frame(null),
  async play({ canvasElement }) {
    const { dialog, hours, minutes, save } = await open(canvasElement);
    expect(hours).toHaveValue(null);
    expect(minutes).toHaveValue(null);
    await waitFor(() => expect(hours).toHaveFocus());
    expect(dialog).toHaveTextContent(t("admin.catalog.expectedTime.hint"));

    await userEvent.type(hours, "1");
    await userEvent.type(minutes, "30");
    await userEvent.click(save);

    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual([5400]);

    await parkPointer();
    await finish(canvasElement);
  },
};

// With one set, the fields open with it, and minutes alone are a time.
export const Changed: Story = {
  render: () => () => frame(7500),
  async play({ canvasElement }) {
    const { hours, minutes, save } = await open(canvasElement);
    expect(hours).toHaveValue(2);
    expect(minutes).toHaveValue(5);

    await userEvent.clear(hours);
    await userEvent.clear(minutes);
    await userEvent.type(minutes, "1");
    await userEvent.click(save);

    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual([60]);

    await parkPointer();
    await finish(canvasElement);
  },
};

// Nothing, and more than 999 hours, are refused under the fields, and nothing is saved; the bounds are not.
export const OutOfRange: Story = {
  render: () => () => frame(null),
  async play({ canvasElement }) {
    const { dialog, hours, minutes, save } = await open(canvasElement);
    await waitFor(() => expect(hours).toHaveFocus());
    await userEvent.click(save);
    // Visible once the dialog has finished entering
    await waitFor(async () => expect(await within(dialog).findByText(t("errors.fields.expectedTimeOutOfRange"))).toBeVisible());
    expect(hours).toBeInvalid();

    await userEvent.type(hours, "999");
    await userEvent.type(minutes, "1");
    await userEvent.click(save);
    // Visible once the dialog has finished entering
    await waitFor(async () => expect(await within(dialog).findByText(t("errors.fields.expectedTimeOutOfRange"))).toBeVisible());
    expect(current?.saved()).toEqual([]);

    // Typing again takes the refusal away, and the top of the range saves.
    await userEvent.clear(minutes);
    await waitFor(() => expect(within(dialog).queryByText(t("errors.fields.expectedTimeOutOfRange"))).toBeNull());
    await userEvent.click(save);
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual([999 * 3600]);

    await parkPointer();
    await finish(canvasElement);
  },
};
