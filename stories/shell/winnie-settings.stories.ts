import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { WinnieSettings } from "../../app/utils/winnie-settings";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import WinnieSettingsModal from "../../app/components/winnie/winnie-settings-modal.vue";
import { defaultWinnieSettings } from "../../app/utils/winnie-settings";
import { finish, parkPointer, settled } from "../support/component-checks";
import { storyDiscord } from "../support/discord-fixtures";
import { withMotionSurface } from "../support/motion-surface";
import { pageWithoutCaret } from "../support/ui-kit";
import { t } from "../support/words";

// The Winnie settings dialog (#618): "Winnie settings…" in the Winnie menu opens it, and each change saves on its own.
// The dialog is the product's (`WinnieSettingsModal`); the save is the stories' own, as the container's is the store's:
// the switch shows the change at once, and the server's answer brings the saved feedback or takes the change back.

/** What the story's modal hands out. */
interface ModalApi { open: () => void; close: () => void }
let current: ModalApi | null = null;

/**
 * The container the stories render: the dialog over settings the story keeps.
 * @param saves whether the server takes a change
 * @returns the component
 */
function harness(saves: boolean) {
  return defineComponent({
    name: "WinnieSettingsHarness",
    setup(_, { expose }) {
      let modal: ModalApi | null = null;
      const settings = ref<WinnieSettings>(defaultWinnieSettings());
      // The Discord notifications (#623) have stories of their own (`discord-notifications.stories.ts`)
      const discord = storyDiscord();
      const taken = ref(0);
      const error = ref<string>();
      expose({
        open: () => {
          taken.value = 0;
          error.value = undefined;
          modal?.open();
        },
      });
      return () => h(WinnieSettingsModal, {
        ref: (instance: unknown) => {
          modal = instance as ModalApi | null;
        },
        settings: settings.value,
        discord,
        saves: taken.value,
        error: error.value,
        onChange: (changes: Partial<WinnieSettings>) => {
          const before = settings.value;
          settings.value = {
            ...before,
            ...changes,
          };
          error.value = undefined;
          if (saves) {
            taken.value++;
            return;
          }
          settings.value = before;
          error.value = t("errors.general");
        },
      });
    },
  });
}

/**
 * A full-screen frame: the page with the menu's entry as a button that opens the dialog.
 * @param title the page's heading
 * @param saves whether the server takes a change
 * @returns the render function
 */
function frame(title: string, saves = true) {
  const Harness = harness(saves);
  return () => () => pageWithoutCaret(
    title,
    h(UiButton, {
      icon: "settings",
      onClick: () => current?.open(),
    }, () => t("workspace.winnieMenu.settings")),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as ModalApi | null;
      },
    }),
  );
}

const meta = {
  title: "Shell/Winnie settings",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function triggerOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("button", {
    name: t("workspace.winnieMenu.settings"),
  });
}

/**
 * Opens the dialog with the page's button and waits for the focus on Track losses, its first stop.
 * @param canvasElement the story's canvas
 * @returns the dialog and its switch
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(triggerOf(canvasElement));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("workspace.winnieSettings.title"),
  });
  const trackLosses = within(dialog).getByRole("switch", {
    name: t("workspace.winnieSettings.trackLosses.title"),
  });
  await waitFor(() => expect(trackLosses).toHaveFocus());
  return { dialog, trackLosses };
}

/**
 * Waits until the dialog is closed and the focus is back on the page's button.
 * @param canvasElement the story's canvas
 */
async function expectClosed(canvasElement: HTMLElement) {
  await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
  expect(triggerOf(canvasElement)).toHaveFocus();
}

export const Default: Story = {
  name: "Winnie settings",
  render: frame("Winnie settings"),
  async play({ canvasElement }) {
    let { dialog, trackLosses } = await open(canvasElement);
    await settled();
    expect(within(dialog).getByText(t("workspace.winnieSettings.lead"))).toBeVisible();
    expect(trackLosses).toHaveAttribute("aria-checked", "false");
    expect(trackLosses).toHaveAccessibleDescription(t("workspace.winnieSettings.trackLosses.description"));
    expect(within(dialog).queryByRole("status")).toBeNull();

    // The dialog holds the focus: Shift+Tab goes from the switch, its first stop, to Close and Done, its last two, and
    // Tab back to the switch.
    await userEvent.tab({ shift: true });
    expect(within(dialog).getByRole("button", {
      name: t("common.close"),
    })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(within(dialog).getByRole("button", {
      name: t("workspace.winnieSettings.done"),
    })).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    expect(trackLosses).toHaveFocus();

    // Space switches it on and saves it, which the dialog says; a second change says so again.
    await userEvent.keyboard(" ");
    expect(trackLosses).toHaveAttribute("aria-checked", "true");
    expect(await within(dialog).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));
    await userEvent.click(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "false");
    expect(within(dialog).getByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));

    // Esc closes it; opened again, nothing is said until the next change.
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    ({ dialog, trackLosses } = await open(canvasElement));
    expect(within(dialog).queryByRole("status")).toBeNull();

    // Done closes it too.
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("workspace.winnieSettings.done"),
    }));
    await expectClosed(canvasElement);

    // The frame: Track losses switched on and saved.
    ({ dialog, trackLosses } = await open(canvasElement));
    await userEvent.click(trackLosses);
    await within(dialog).findByRole("status");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SaveFailed: Story = {
  name: "Winnie settings, save failed",
  render: frame("Winnie settings, save failed", false),
  async play({ canvasElement }) {
    const { dialog, trackLosses } = await open(canvasElement);

    // The change goes back and the dialog says why, where its scrim would cover a toast.
    await userEvent.click(trackLosses);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("errors.general"));
    expect(trackLosses).toHaveAttribute("aria-checked", "false");
    expect(within(dialog).queryByRole("status")).toBeNull();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const DefaultGerman: Story = {
  name: "Winnie settings, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie-Einstellungen"),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Winnie-Einstellungen…" }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: "Winnie-Einstellungen" });
    const trackLosses = within(dialog).getByRole("switch", { name: "Niederlagen zählen" });
    await waitFor(() => expect(trackLosses).toHaveFocus());
    await settled();
    expect(within(dialog).getByText("Nur du siehst das. Änderungen speichern sich von selbst.")).toBeVisible();
    // Track losses' word, beside its switch; the Discord switches below say theirs (#623)
    const row = trackLosses.parentElement!;
    expect(within(row).getByText("Aus")).toBeVisible();
    await userEvent.click(trackLosses);
    expect(await within(dialog).findByRole("status")).toHaveTextContent("Gespeichert.");
    expect(within(row).getByText("An")).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Erledigt" })).toBeVisible();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};
