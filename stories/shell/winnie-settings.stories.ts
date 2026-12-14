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
import { expectFolded, groupOf, unfold, unfoldAll } from "../support/settings-groups";
import { colourOf, ringOf } from "../support/ui-kit";
import { escapeRegExp, t } from "../support/words";

// The Winnie settings dialog (#618): "Settings" in the Winnie menu opens it, and each change saves on its own.
// The dialog is the product's (`WinnieSettingsModal`); the save is the stories' own, as the container's is the store's:
// the switch shows the change at once, and the server's answer brings the saved feedback or takes the change back.

/** A Gauntlet in the middle of a Run (spec #698): its settings, Run and Challenges' Losses in the Run. */
interface GauntletStart {
  name: string;
  settings: Partial<WinnieSettings>;
  runNumber: number;
  run: { id: string; game: string; runLosses: number }[];
  /** How many Players the team has, for the Players group's summary (#797) */
  players?: number;
}

/**
 * The container the stories render: the dialog over settings the story keeps.
 * @param saves whether the server takes a change
 * @param webhook the saved webhook when it opens, null for none
 * @param start a Gauntlet mid-Run to start from, the Winnie's name, Run and Challenges with it; a new Winnie's settings
 *   unless given
 * @returns the component
 */
function harness(saves: boolean, webhook: DiscordSummaryRow | null = null, start?: GauntletStart) {
  return defineComponent({
    name: "WinnieSettingsHarness",
    setup(_, { expose }) {
      let modal: ModalApi | null = null;
      const settings = ref<WinnieSettings>({
        ...defaultWinnieSettings(),
        ...start?.settings,
      });
      const runNumber = ref(start?.runNumber ?? 1);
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
        name: start?.name,
        runNumber: runNumber.value,
        run: start?.run,
        players: start?.players,
        onChange: (changes: Partial<WinnieSettings>) => {
          const before = settings.value;
          // A switch of the Game Mode starts Run 1, as the server's does
          if (changes.gameMode && changes.gameMode !== before.gameMode)
            runNumber.value = 1;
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
 * @param start a Gauntlet mid-Run to start from
 * @returns the render function
 */
function frame(title: string, saves = true, webhook: DiscordSummaryRow | null = null, start?: GauntletStart) {
  return modalFrame(title, {
    label: () => t("workspace.winnieMenu.settings"),
    icon: "settings",
  }, harness(saves, webhook, start));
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
 * Opens the dialog with the page's button and waits for the focus on the Game Mode's head, its first stop: every group
 * opens folded (#797). Unless told not to, it then opens every group.
 * @param canvasElement the story's canvas
 * @param unfolded whether to open every group
 * @returns the dialog, the Game Mode's head, the Game Mode Standard and the Track losses switch (null while folded)
 */
async function open(canvasElement: HTMLElement, unfolded = true) {
  await userEvent.click(triggerOf(canvasElement));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("workspace.winnieSettings.title"),
  });
  const gameModeHead = groupOf(dialog, "workspace.winnieSettings.gameMode.title").head;
  await waitFor(() => expect(gameModeHead).toHaveFocus());
  if (unfolded)
    await unfoldAll(dialog);
  const standard = within(dialog).queryByRole("radio", {
    name: t("workspace.winnieSettings.gameMode.standard.name"),
  });
  const trackLosses = within(dialog).queryByRole("switch", {
    name: t("workspace.winnieSettings.trackLosses.title"),
  });
  return { dialog, gameModeHead, standard: standard!, trackLosses: trackLosses! };
}

export const Default: Story = {
  name: "Winnie settings",
  render: frame("Winnie settings"),
  async play({ canvasElement }) {
    let { dialog, gameModeHead, standard, trackLosses } = await open(canvasElement);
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

    // The dialog holds the focus: Shift+Tab goes from the Game Mode's head, its first stop, to Close and Done, its last
    // two, and Tab back to the Game Mode's head, then on to the Game Mode picked, the Losses' head and Track losses.
    gameModeHead.focus();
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
    expect(gameModeHead).toHaveFocus();
    await userEvent.tab();
    expect(standard).toHaveFocus();
    await userEvent.tab();
    expect(groupOf(dialog, "workspace.winnieSettings.losses.title").head).toHaveFocus();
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
    ({ dialog, gameModeHead, standard, trackLosses } = await open(canvasElement));
    expect(within(dialog).queryByRole("status")).toBeNull();

    // Done closes it too.
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("workspace.winnieSettings.done"),
    }));
    await expectDialogClosed(canvasElement, triggerOf);

    // The frame: Track losses switched on and saved.
    ({ dialog, gameModeHead, standard, trackLosses } = await open(canvasElement));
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
    // The Game Mode's head is the first stop (spec #698, #797); every group is folded and says its state
    await waitFor(() => expect(within(dialog).getByRole("button", { name: /^Spielmodus/ })).toHaveFocus());
    await settled();
    expectFolded(dialog, {
      "workspace.winnieSettings.gameMode.title": "Standard",
      "workspace.winnieSettings.losses.title": "Aus",
      "workspace.winnieSettings.discord.title": "Nicht eingerichtet",
      "workspace.winnieSettings.players.title": "Aus",
    });
    await unfoldAll(dialog);
    const trackLosses = within(dialog).getByRole("switch", { name: "Niederlagen zählen" });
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
    // Its title says it all: no "Off: …" line under it (#796).
    expect(several).not.toHaveAccessibleDescription();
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

// The Game Mode section (spec #698, frame 25b): a Gauntlet in Run 4 with 5 Shared Lives, 3 lost in the Run, 2 of them
// on Elden Ring. Shared's floor is 4, Per Challenge's 3.

/** Frame 25b's Gauntlet. */
const MID_RUN: GauntletStart = {
  name: "Kitty vs. the world",
  settings: { gameMode: "gauntlet", lives: 5, livesPerChallenge: false },
  runNumber: 4,
  run: [
    { id: "elden", game: "Elden Ring", runLosses: 2 },
    { id: "celeste", game: "Celeste", runLosses: 1 },
  ],
};

/**
 * The Game Mode group's controls.
 * @param dialog the open settings dialog
 * @returns the group, its two modes, the Lives field with − and +, and Shared and Per Challenge
 */
function gameModeOf(dialog: HTMLElement) {
  const group = within(dialog).getByRole("region", {
    name: t("workspace.winnieSettings.gameMode.title"),
  });
  const radio = (name: string) => within(group).getByRole("radio", { name });
  return {
    group,
    standard: radio(t("workspace.winnieSettings.gameMode.standard.name")),
    gauntlet: radio(t("workspace.winnieSettings.gameMode.gauntlet.name")),
    lives: () => within(group).getByRole("spinbutton", {
      name: t("workspace.winnieSettings.gameMode.lives.title"),
    }),
    fewer: () => within(group).getByRole("button", {
      name: t("workspace.winnieSettings.gameMode.lives.fewer"),
    }),
    shared: () => radio(t("workspace.winnieSettings.gameMode.livesAre.shared")),
    perChallenge: () => radio(t("workspace.winnieSettings.gameMode.livesAre.perChallenge")),
  };
}

/**
 * Types a number into the Lives field and leaves it with Enter.
 * @param field the Lives field
 * @param lives what to type
 */
async function typeLives(field: HTMLElement, lives: string) {
  await userEvent.clear(field);
  await userEvent.type(field, `${lives}{Enter}`);
}

/**
 * Waits for the dialog before a switch to Standard, over the settings.
 * @returns the dialog
 */
function switchDialog() {
  return within(document.body).findByRole("dialog", {
    name: t("workspace.winnieSettings.switchToStandard.title", { name: MID_RUN.name }),
  });
}

export const GameModeSection: Story = {
  name: "25b Winnie settings, the Game Mode section",
  render: frame("Winnie settings, a Gauntlet mid-Run", true, null, MID_RUN),
  async play({ canvasElement }) {
    const { dialog, trackLosses } = await open(canvasElement);
    const mode = gameModeOf(dialog);
    await settled();
    expect(mode.gauntlet).toHaveAttribute("aria-checked", "true");
    // The picked tile's running ring is its top shadow, drawn all the way round over the lip (#796).
    expect(ringOf(mode.gauntlet)).toMatch(new RegExp(`^${escapeRegExp(colourOf("--color-running-ring"))} 0px 0px 0px 3px, `));
    expect(mode.lives()).toHaveValue("5");
    expect(trackLosses).toBeDisabled();

    // Below the floor: the field says what it takes and nothing saves. − stops at the floor.
    await typeLives(mode.lives(), "3");
    expect(mode.lives()).toHaveAttribute("aria-invalid", "true");
    expect(mode.lives()).toHaveAccessibleDescription(t("errors.fields.livesBelowFloor", { min: 4, lost: 3 }));
    expect(within(dialog).queryByRole("status")).toBeNull();
    await typeLives(mode.lives(), "4");
    expect(mode.lives()).not.toHaveAttribute("aria-invalid");
    expect(await within(dialog).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));
    expect(mode.fewer()).toBeDisabled();

    // Shared and Per Challenge are tiles like the Game Mode's, each with its line (#797); the picked one wears the ring.
    expect(mode.shared()).toHaveAttribute("aria-checked", "true");
    expect(mode.shared()).toHaveAccessibleDescription(t("workspace.winnieSettings.gameMode.livesAre.sharedLine"));
    expect(mode.perChallenge()).toHaveAccessibleDescription(t("workspace.winnieSettings.gameMode.livesAre.perChallengeLine"));
    expect(ringOf(mode.shared())).toMatch(new RegExp(`^${escapeRegExp(colourOf("--color-running-ring"))} 0px 0px 0px 3px, `));

    // Per Challenge has its own floor, by the Challenge with the most Losses in the Run.
    await userEvent.click(mode.perChallenge());
    expect(mode.perChallenge()).toHaveAttribute("aria-checked", "true");
    await typeLives(mode.lives(), "2");
    expect(mode.lives()).toHaveAccessibleDescription(t("errors.fields.livesBelowFloorPerChallenge", { min: 3, lost: 2, challenge: "Elden Ring" }));
    await typeLives(mode.lives(), "3");
    expect(mode.lives()).not.toHaveAttribute("aria-invalid");

    // Back to Shared under its floor: the choice stays and the Lives field says why.
    await userEvent.click(mode.shared());
    expect(mode.perChallenge()).toHaveAttribute("aria-checked", "true");
    expect(mode.lives()).toHaveAccessibleDescription(t("errors.fields.livesBelowFloor", { min: 4, lost: 3 }));
    await typeLives(mode.lives(), "4");

    // Switching to Standard drops the Lives, Per Challenge and three ended Runs: a dialog over the settings asks first.
    // Esc closes only it, and nothing changed.
    await userEvent.click(mode.standard);
    let asking = await switchDialog();
    await settled();
    expect(within(asking).getByText(t("workspace.winnieSettings.switchToStandard.livesPerChallenge", { lives: 4 }, 4))).toBeVisible();
    expect(within(asking).getByText(t("workspace.winnieSettings.switchToStandard.runs", { count: 3 }, 3))).toBeVisible();
    expect(within(asking).getByText(t("workspace.winnieSettings.switchToStandard.staysCounters"))).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog", {
      name: t("workspace.winnieSettings.switchToStandard.title", { name: MID_RUN.name }),
    })).toBeNull());
    expect(dialog).toBeVisible();
    expect(mode.gauntlet).toHaveAttribute("aria-checked", "true");

    // Confirmed, the Winnie plays Standard: no Gauntlet settings, Track losses as the Owner had it.
    await userEvent.click(mode.standard);
    asking = await switchDialog();
    await userEvent.click(within(asking).getByRole("button", {
      name: t("workspace.winnieSettings.switchToStandard.action"),
    }));
    await waitFor(() => expect(mode.standard).toHaveAttribute("aria-checked", "true"));
    expect(within(mode.group).queryByRole("spinbutton")).toBeNull();
    expect(trackLosses).not.toBeDisabled();

    // Back to Gauntlet drops nothing: it happens at once, at Run 1 with one Life; and back to Standard from there too.
    await userEvent.click(mode.gauntlet);
    expect(mode.gauntlet).toHaveAttribute("aria-checked", "true");
    expect(mode.lives()).toHaveValue("1");
    await userEvent.click(mode.standard);
    expect(mode.standard).toHaveAttribute("aria-checked", "true");

    // The frame: the Gauntlet's section mid-Run.
    await userEvent.click(mode.gauntlet);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25b-phone): the section in the sheet, the floor's message under the Lives' text, and the dialog before a
// switch as a sheet of its own, its actions stacked with the confirm lowest.
export const GameModeSectionPhone: Story = {
  name: "25b Winnie settings, the Game Mode section, phone",
  parameters: PHONE,
  render: frame("Winnie settings, a Gauntlet mid-Run, on a phone", true, null, MID_RUN),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement);
    await expectSheet(dialog);
    const mode = gameModeOf(dialog);
    await settled();
    expectNoSidewaysScroll(dialog);

    await typeLives(mode.lives(), "2");
    expect(mode.lives()).toHaveAccessibleDescription(t("errors.fields.livesBelowFloor", { min: 4, lost: 3 }));
    await typeLives(mode.lives(), "6");

    await userEvent.click(mode.standard);
    const asking = await switchDialog();
    const card = await expectSheet(asking);
    const confirm = within(asking).getByRole("button", {
      name: t("workspace.winnieSettings.switchToStandard.action"),
    });
    expectStackedActions(card, [
      within(asking).getByRole("button", {
        name: t("ui.modal.cancel"),
      }),
      confirm,
    ]);
    await settled();
    expectNoSidewaysScroll(asking);
    await userEvent.click(confirm);
    await waitFor(() => expect(mode.standard).toHaveAttribute("aria-checked", "true"));

    await userEvent.click(mode.gauntlet);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// In order (#739, frames 25a and 25b): a switch in the Gauntlet's card under Shared or Per Challenge, off by default. On,
// a switch to Standard names it among what goes.

/**
 * The In order switch of the Game Mode group.
 * @param dialog the open settings dialog
 * @returns the switch
 */
function inOrderOf(dialog: HTMLElement) {
  return within(dialog).getByRole("switch", {
    name: t("workspace.winnieSettings.gameMode.inOrder.title"),
  });
}

export const InOrder: Story = {
  name: "25b Winnie settings, In order",
  render: frame("Winnie settings, In order", true, null, MID_RUN),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement);
    await settled();
    const inOrder = inOrderOf(dialog);
    expect(inOrder).toHaveAttribute("aria-checked", "false");
    expect(inOrder).toHaveAccessibleDescription(t("workspace.winnieSettings.gameMode.inOrder.description"));

    await userEvent.click(inOrder);
    expect(inOrder).toHaveAttribute("aria-checked", "true");
    expect(await within(dialog).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));

    // On, a switch to Standard names In order among what goes
    await userEvent.click(gameModeOf(dialog).standard);
    const asking = await switchDialog();
    await settled();
    expect(within(asking).getByText(t("workspace.winnieSettings.switchToStandard.inOrder"))).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog", {
      name: t("workspace.winnieSettings.switchToStandard.title", { name: MID_RUN.name }),
    })).toBeNull());
    expect(inOrderOf(dialog)).toHaveAttribute("aria-checked", "true");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const InOrderPhone: Story = {
  name: "25b Winnie settings, In order, phone",
  parameters: PHONE,
  render: frame("Winnie settings, In order, on a phone", true, null, MID_RUN),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement);
    await expectSheet(dialog);
    await settled();
    const inOrder = inOrderOf(dialog);
    inOrder.scrollIntoView({ block: "center" });
    await userEvent.click(inOrder);
    expect(inOrder).toHaveAttribute("aria-checked", "true");
    expectNoSidewaysScroll(dialog);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// Every group folds on its own (#797), folded whenever the dialog opens: its head says the group's state in one line.
// A Gauntlet mid-Run with 5 Shared Lives, Losses counted, a webhook posting two messages and a team of four.

/** Frame 25b's Gauntlet with a team of four. */
const FOLDED: GauntletStart = {
  ...MID_RUN,
  settings: { ...MID_RUN.settings, playersOn: true },
  players: 4,
};

/**
 * Checks the folded dialog of `FOLDED`: each group's summary.
 * @param dialog the open dialog
 */
function expectFoldedGauntlet(dialog: HTMLElement) {
  expectFolded(dialog, {
    "workspace.winnieSettings.gameMode.title": t("workspace.winnieSettings.summary.gauntlet", { lives: 5 }, 5),
    "workspace.winnieSettings.losses.title": t("workspace.winnieSettings.on"),
    "workspace.winnieSettings.discord.title": t("workspace.winnieSettings.summary.discord", { count: 2 }, 2),
    "workspace.winnieSettings.players.title": t("workspace.winnieSettings.summary.players", { count: 4 }, 4),
  });
}

export const Folded: Story = {
  name: "Winnie settings, folded groups",
  render: frame("Winnie settings, folded", true, savedDiscord({ notifyWon: true, notifyComplete: true }), FOLDED),
  async play({ canvasElement }) {
    const { dialog, gameModeHead } = await open(canvasElement, false);
    await settled();
    expectFoldedGauntlet(dialog);

    // A press opens one group alone: its line and its settings show, its summary goes, the others stay folded.
    const losses = await unfold(dialog, "workspace.winnieSettings.losses.title");
    expect(within(losses).getByText(t("workspace.winnieSettings.losses.description"))).toBeVisible();
    expect(within(losses).getByRole("switch", { name: t("workspace.winnieSettings.trackLosses.title") })).toBeVisible();
    expect(within(losses).queryByText(t("workspace.winnieSettings.on"), { selector: "[data-fold-summary]" })).not.toBeVisible();
    expect(gameModeHead).toHaveAttribute("aria-expanded", "false");

    // The keyboard folds it again: Enter on its head.
    const lossesHead = groupOf(dialog, "workspace.winnieSettings.losses.title").head;
    lossesHead.focus();
    await userEvent.keyboard("{Enter}");
    expect(lossesHead).toHaveAttribute("aria-expanded", "false");
    expect(within(losses).queryByRole("switch")).toBeNull();

    // A change shows in the summary once folded: Players off says Off.
    const players = await unfold(dialog, "workspace.winnieSettings.players.title");
    await userEvent.click(within(players).getByRole("switch", { name: t("workspace.winnieSettings.playersOn.title") }));
    expect(await within(dialog).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.saved"));
    const playersHead = groupOf(dialog, "workspace.winnieSettings.players.title").head;
    await userEvent.click(playersHead);
    expect(within(playersHead).getByText(t("workspace.winnieSettings.off"))).toBeVisible();

    // Closed and opened again, every group is folded once more.
    await userEvent.keyboard("{Escape}");
    await expectDialogClosed(canvasElement, triggerOf);
    const again = await open(canvasElement, false);
    await settled();
    expect(within(groupOf(again.dialog, "workspace.winnieSettings.players.title").head).getByText(t("workspace.winnieSettings.off"))).toBeVisible();
    expect(groupOf(again.dialog, "workspace.winnieSettings.losses.title").head).toHaveAttribute("aria-expanded", "false");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const FoldedPhone: Story = {
  name: "Winnie settings, folded groups, phone",
  parameters: PHONE,
  render: frame("Winnie settings, folded, on a phone", true, savedDiscord({ notifyWon: true, notifyComplete: true }), FOLDED),
  async play({ canvasElement }) {
    const { dialog } = await open(canvasElement, false);
    await expectSheet(dialog);
    await settled();
    await document.fonts.ready;
    expectFoldedGauntlet(dialog);
    expectNoSidewaysScroll(dialog);
    // Each head is a tap target of at least 44px
    for (const head of within(dialog).getAllByRole("button", { expanded: false }))
      expect(head.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    const gameMode = await unfold(dialog, "workspace.winnieSettings.gameMode.title");
    expect(within(gameMode).getByRole("radio", { name: t("workspace.winnieSettings.gameMode.livesAre.shared") })).toBeVisible();
    expectNoSidewaysScroll(dialog);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};
