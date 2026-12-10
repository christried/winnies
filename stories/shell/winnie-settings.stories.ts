import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { DiscordSummaryRow } from "../../app/utils/discord-settings";
import type { WinnieSettings } from "../../app/utils/winnie-settings";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import WinnieSettingsModal from "../../app/components/winnie/winnie-settings-modal.vue";
import { defaultWinnieSettings } from "../../app/utils/winnie-settings";
import { expectDialogClosed, finish, parkPointer, settled } from "../support/component-checks";
import { savedDiscord, storyDiscord } from "../support/discord-fixtures";
import { modalFrame } from "../support/modal-frame";
import { withMotionSurface } from "../support/motion-surface";
import { expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { t } from "../support/words";

// The Winnie settings dialog (#618): "Settings" in the Winnie menu opens it, and each change saves on its own.
// The dialog is the product's (`WinnieSettingsModal`); the save is the stories' own, as the container's is the store's:
// the switch shows the change at once, and the server's answer brings the saved feedback or takes the change back.

/**
 * The container the stories render: the dialog over settings the story keeps.
 * @param saves whether the server takes a change
 * @param webhook the saved webhook when it opens, null for none
 * @returns the component
 */
function harness(saves: boolean, webhook: DiscordSummaryRow | null = null) {
  return defineComponent({
    name: "WinnieSettingsHarness",
    setup(_, { expose }) {
      let modal: ModalApi | null = null;
      const settings = ref<WinnieSettings>(defaultWinnieSettings());
      // The Discord notifications (#623) have stories of their own (`discord-notifications.stories.ts`)
      const discord = storyDiscord({ initial: webhook });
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
 * @param webhook the saved webhook when it opens, null for none
 * @returns the render function
 */
function frame(title: string, saves = true, webhook: DiscordSummaryRow | null = null) {
  return modalFrame(title, {
    label: () => t("workspace.winnieMenu.settings"),
    icon: "settings",
  }, harness(saves, webhook));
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

    // The wide dialog (#727): 800 px, its settings in groups with a heading. Losses holds Track losses, under its line;
    // the Discord notifications follow.
    expect(dialog.querySelector("[data-card]")!.getBoundingClientRect().width).toBe(800);
    const losses = within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.losses.title"),
    });
    expect(losses).toContainElement(trackLosses);
    expect(within(losses).getByText(t("workspace.winnieSettings.losses.description"))).toBeVisible();
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.discord.title"),
    })).toBeVisible();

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

    // The whole row is the switch's: a press on its title switches it too.
    await userEvent.click(within(losses).getByText(t("workspace.winnieSettings.trackLosses.title")));
    expect(trackLosses).toHaveAttribute("aria-checked", "true");
    await userEvent.click(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "false");

    // Esc closes it; opened again, nothing is said until the next change.
    await userEvent.keyboard("{Escape}");
    await expectDialogClosed(canvasElement, triggerOf);
    ({ dialog, trackLosses } = await open(canvasElement));
    expect(within(dialog).queryByRole("status")).toBeNull();

    // Done closes it too.
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("workspace.winnieSettings.done"),
    }));
    await expectDialogClosed(canvasElement, triggerOf);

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
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Einstellungen" }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: "Winnie-Einstellungen" });
    const trackLosses = within(dialog).getByRole("switch", { name: "Niederlagen zählen" });
    await waitFor(() => expect(trackLosses).toHaveFocus());
    await settled();
    expect(within(dialog).getByText("Nur du siehst das. Änderungen speichern sich von selbst.")).toBeVisible();
    // The groups' headings (#727)
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.losses.title"),
    })).toContainElement(trackLosses);
    expect(within(dialog).getByText(t("workspace.winnieSettings.losses.description"))).toBeVisible();
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.discord.title"),
    })).toBeVisible();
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

/**
 * Checks that nothing scrolls sideways: the page, the dialog, or a part of the sheet.
 * @param dialog the open dialog
 */
function expectNoSidewaysScroll(dialog: HTMLElement) {
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  expect(dialog.scrollWidth, "the dialog scrolls sideways").toBeLessThanOrEqual(dialog.clientWidth);
  for (const part of dialog.querySelectorAll<HTMLElement>("[data-sheet] > *"))
    expect(part.scrollWidth, "a part of the sheet scrolls sideways").toBeLessThanOrEqual(part.clientWidth);
}

// On a phone (20a-phone, D33, D36; #674): a sheet docked to the bottom edge, its body scrolling inside it, the groups
// stacked (heading and line over the settings at full width), and Done at full width at the foot.
export const Phone: Story = {
  name: "20a Winnie settings, phone",
  parameters: PHONE,
  render: frame("Winnie settings, on a phone"),
  async play({ canvasElement }) {
    const { dialog, trackLosses } = await open(canvasElement);
    const card = await expectSheet(dialog);
    await settled();
    await document.fonts.ready;
    expectNoSidewaysScroll(dialog);
    expect(dialog.querySelector("[data-modal-disc]")!.className).toContain("bg-surface-sunken");
    const losses = within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.losses.title"),
    });
    const heading = within(losses).getByRole("heading", {
      name: t("workspace.winnieSettings.losses.title"),
    });
    expect(heading.getBoundingClientRect().bottom).toBeLessThanOrEqual(trackLosses.getBoundingClientRect().top);
    const done = within(dialog).getByRole("button", {
      name: t("workspace.winnieSettings.done"),
    });
    expectStackedActions(card, [done]);
    await userEvent.click(trackLosses);
    expect(await within(dialog).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));
    await userEvent.click(done);
    await expectDialogClosed(canvasElement, triggerOf);
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// The saved webhook on a phone (20a-phone, D33): Send test message runs full width, Replace webhook and Remove under it.
export const PhoneWebhookSaved: Story = {
  name: "20a Winnie settings, webhook saved, phone",
  parameters: PHONE,
  render: frame("Winnie settings, webhook saved, on a phone", true, savedDiscord({ notifyWon: true })),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement);
    await expectSheet(dialog);
    await settled();
    await document.fonts.ready;
    expectNoSidewaysScroll(dialog);
    const discord = within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.discord.title"),
    });
    const test = within(discord).getByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    }).getBoundingClientRect();
    const replace = within(discord).getByRole("button", {
      name: t("workspace.winnieSettings.discord.replace"),
    }).getBoundingClientRect();
    const remove = within(discord).getByRole("button", {
      name: t("workspace.winnieSettings.discord.remove"),
    }).getBoundingClientRect();
    const row = discord.querySelector("[data-webhook-masked]")!.getBoundingClientRect();
    expect(test.width).toBeCloseTo(row.width, 0);
    expect(replace.top).toBeGreaterThanOrEqual(test.bottom);
    expect(remove.top).toBe(replace.top);
    expect(remove.left).toBeGreaterThan(replace.right);
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * The Players group (#682, frame 30f): its heading and line, the Players switch, off by default, and the sentence that
 * Viewers see the names under it.
 * @param dialog the open dialog
 * @returns the group and its switch
 */
function playersGroup(dialog: HTMLElement) {
  const group = within(dialog).getByRole("region", {
    name: t("workspace.winnieSettings.players.title"),
  });
  expect(within(group).getByText(t("workspace.winnieSettings.players.description"))).toBeVisible();
  expect(within(group).getByText(t("workspace.winnieSettings.players.public"))).toBeVisible();
  const players = within(group).getByRole("switch", {
    name: t("workspace.winnieSettings.playersOn.title"),
  });
  expect(players).toHaveAccessibleDescription(t("workspace.winnieSettings.playersOn.description"));
  return { group, players };
}

/**
 * The second switch of the Players group (#684, frame 30f), shown only while Players is on.
 * @param group the Players group
 * @returns the switch, or null while Players is off
 */
function severalSwitch(group: HTMLElement) {
  return within(group).queryByRole("switch", {
    name: t("workspace.winnieSettings.severalAtOnce.title"),
  });
}

// The Players group (#682, frame 30f): the last group, after the Discord notifications. Players switches on and off and
// saves each change, as Track losses does; the sentence that Viewers see the names stays under it either way.
export const Players: Story = {
  name: "30f Winnie settings, Players",
  render: frame("Winnie settings, Players"),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement);
    await settled();
    const { group, players } = playersGroup(dialog);
    const discord = within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.discord.title"),
    });
    expect(discord.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(players).toHaveAttribute("aria-checked", "false");
    // Off, the second switch is gone, not greyed
    expect(severalSwitch(group)).toBeNull();

    await userEvent.click(players);
    expect(players).toHaveAttribute("aria-checked", "true");
    expect(await within(dialog).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));
    expect(within(group).getByText(t("workspace.winnieSettings.players.public"))).toBeVisible();

    // On, "A Player can be on several Challenges at once" follows it, off, and saves on its own (#684)
    const several = severalSwitch(group)!;
    expect(several).toHaveAttribute("aria-checked", "false");
    expect(several).toHaveAccessibleDescription(t("workspace.winnieSettings.severalAtOnce.description"));
    expect(players.compareDocumentPosition(several) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(several);
    expect(several).toHaveAttribute("aria-checked", "true");
    // Players off hides it; on again, it kept its setting
    await userEvent.click(players);
    expect(severalSwitch(group)).toBeNull();
    await userEvent.click(players);
    expect(severalSwitch(group)).toHaveAttribute("aria-checked", "true");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const PlayersPhone: Story = {
  name: "30f Winnie settings, Players, phone",
  parameters: PHONE,
  render: frame("Winnie settings, Players, on a phone"),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement);
    await expectSheet(dialog);
    await settled();
    await document.fonts.ready;
    expectNoSidewaysScroll(dialog);
    const { group, players } = playersGroup(dialog);
    group.scrollIntoView({ block: "center" });
    await userEvent.click(players);
    expect(players).toHaveAttribute("aria-checked", "true");
    // The second switch follows it (#684)
    const several = severalSwitch(group)!;
    several.scrollIntoView({ block: "center" });
    await userEvent.click(several);
    expect(several).toHaveAttribute("aria-checked", "true");
    expectNoSidewaysScroll(dialog);
    await parkPointer();
    await finish(canvasElement);
  },
};
