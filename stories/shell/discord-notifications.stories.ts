import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { DiscordSummaryRow } from "../../app/utils/discord-settings";
import type { DiscordDelivery } from "../../server/db/schema/discord";
import type { ResetPostFacts } from "../../shared/utils/discord-posts";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import WinnieSettingsModal from "../../app/components/winnie/winnie-settings-modal.vue";
import { defaultWinnieSettings } from "../../app/utils/winnie-settings";
import { finish, parkPointer, settled } from "../support/component-checks";
import { BROKEN_WEBHOOK, INVITE, OTHER_ADDRESS, pausedDiscord, savedDiscord, storyDiscord, UNKNOWN_WEBHOOK, WEBHOOK } from "../support/discord-fixtures";
import { modalFrame } from "../support/modal-frame";
import { withMotionSurface } from "../support/motion-surface";
import { groupOf, unfoldAll } from "../support/settings-groups";
import { expectInfoPopover } from "../support/tooltip";
import { t } from "../support/words";

// The Discord notifications of the Winnie settings (#623, spec #603), frames 02a to 02e: empty, a refused address, an
// invite link, a saved webhook, the test message sent and failed; and paused after too many failures (#624, 02g's banner);
// the Loss switch, out of reach while the Winnie tracks no Losses, with an ⓘ that says why (spec #629, #727, #796); a
// Gauntlet's Reset switch and its post's preview (spec #698, #738, frame 25j). The dialog and the form are the product's
// (`WinnieSettingsModal`, `discordSettingsForm`); the requests are the stories' own (`stories/support/discord-fixtures.ts`).

/**
 * The container the stories render: the Winnie settings dialog with the Discord notifications over the stories'
 * requests.
 * @param initial the webhook saved when the dialog opens, null for none
 * @param answer what Discord answers the test message
 * @param trackLosses whether the Winnie tracks Losses when the dialog opens; Track losses switches it
 * @param resetPreview for a Gauntlet, what its Reset post would name now; none for a Standard Winnie
 * @returns the component
 */
function harness(initial: DiscordSummaryRow | null, answer?: DiscordDelivery, trackLosses = false, resetPreview?: ResetPostFacts) {
  return defineComponent({
    name: "DiscordNotificationsHarness",
    setup(_, { expose }) {
      let modal: ModalApi | null = null;
      const discord = storyDiscord({ initial, answer });
      const settings = ref({
        ...defaultWinnieSettings(),
        trackLosses,
        ...(resetPreview && { gameMode: "gauntlet" as const }),
      });
      expose({
        open: () => {
          discord.reset(initial);
          settings.value = {
            ...defaultWinnieSettings(),
            trackLosses,
            ...(resetPreview && { gameMode: "gauntlet" as const }),
          };
          modal?.open();
        },
      });
      return () => h(WinnieSettingsModal, {
        ref: (instance: unknown) => {
          modal = instance as ModalApi | null;
        },
        settings: settings.value,
        discord,
        saves: 0,
        resetPreview,
        onChange: (changes: Partial<typeof settings.value>) => {
          settings.value = {
            ...settings.value,
            ...changes,
          };
        },
      });
    },
  });
}

/**
 * A full-screen frame: the page with the menu's entry as a button that opens the dialog.
 * @param title the page's heading
 * @param initial the webhook saved when the dialog opens, null for none
 * @param answer what Discord answers the test message
 * @param trackLosses whether the Winnie tracks Losses when the dialog opens
 * @param resetPreview for a Gauntlet, what its Reset post would name now
 * @returns the render function
 */
function frame(title: string, initial: DiscordSummaryRow | null = null, answer?: DiscordDelivery, trackLosses = false, resetPreview?: ResetPostFacts) {
  return modalFrame(title, {
    label: () => t("workspace.winnieMenu.settings"),
    icon: "settings",
  }, harness(initial, answer, trackLosses, resetPreview));
}

const meta = {
  title: "Shell/Discord notifications",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens the dialog with the page's button, waits for its first stop to take the focus and opens every group.
 * @param canvasElement the story's canvas
 * @returns the dialog and its Discord notifications
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("workspace.winnieMenu.settings"),
  }));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("workspace.winnieSettings.title"),
  });
  // The first stop is the Game Mode's head (spec #698); every group opens folded (#797), and the stories open them all
  await waitFor(() => expect(groupOf(dialog, "workspace.winnieSettings.gameMode.title").head).toHaveFocus());
  await settled();
  await unfoldAll(dialog);
  const section = within(dialog).getByRole("region", {
    name: t("workspace.winnieSettings.discord.title"),
  });
  return { dialog, section };
}

/** The group's own words, not the same words in its head's summary, which shows only while it is folded (#797). */
const NOT_THE_SUMMARY = { ignore: "script, style, [data-fold-summary] *" };

function fieldOf(section: HTMLElement) {
  return within(section).getByRole("textbox", {
    name: t("workspace.winnieSettings.discord.label"),
  });
}
function saveOf(section: HTMLElement) {
  return within(section).getByRole("button", {
    name: t("workspace.winnieSettings.discord.save"),
  });
}
function wonSwitch(section: HTMLElement) {
  return within(section).getByRole("switch", {
    name: t("workspace.winnieSettings.discord.events.won.title"),
  });
}
function completeSwitch(section: HTMLElement) {
  return within(section).getByRole("switch", {
    name: t("workspace.winnieSettings.discord.events.complete.title"),
  });
}
function giveUpSwitch(section: HTMLElement) {
  return within(section).getByRole("switch", {
    name: t("workspace.winnieSettings.discord.events.giveUp.title"),
  });
}
function lossSwitch(section: HTMLElement) {
  return within(section).queryByRole("switch", {
    name: t("workspace.winnieSettings.discord.events.loss.title"),
  });
}

/**
 * Leaves the frame as it should be seen: nothing moving, the pointer parked.
 * @param canvasElement the story's canvas
 */
async function end(canvasElement: HTMLElement) {
  await settled();
  await parkPointer();
  await finish(canvasElement);
}

export const Empty: Story = {
  name: "02a Discord notifications, empty",
  render: frame("Discord notifications, empty"),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // No webhook yet: the field with its hint, and both switches off and locked, saying why.
    expect(within(section).getByText(t("workspace.winnieSettings.discord.notSetUp"), NOT_THE_SUMMARY)).toBeVisible();
    expect(fieldOf(section)).toHaveValue("");
    // Where to find it sits in the popover next to the label, not under the field: nothing is left under it.
    expect(await within(section).findByRole("button", {
      name: t("common.aboutField", {
        name: t("workspace.winnieSettings.discord.label"),
      }),
    })).toHaveAccessibleDescription(t("workspace.winnieSettings.discord.info"));
    expect(fieldOf(section)).not.toHaveAccessibleDescription();
    expect(within(section).getByText(t("workspace.winnieSettings.discord.events.locked"))).toBeVisible();
    for (const control of [
      wonSwitch(section),
      completeSwitch(section),
      giveUpSwitch(section),
    ]) {
      expect(control).toBeDisabled();
      expect(control).toHaveAttribute("aria-checked", "false");
    }
    expect(within(section).getByRole("link", {
      name: t("workspace.winnieSettings.discord.help"),
    })).toHaveAttribute("target", "_blank");
    expect(within(section).queryByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    })).toBeNull();
    await end(canvasElement);
  },
};

export const RefusedAddress: Story = {
  name: "02b Discord notifications, not a webhook",
  render: frame("Discord notifications, not a webhook"),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // Saved with nothing pasted, then with another address: each says what is wrong, on the field.
    await userEvent.click(saveOf(section));
    expect(await within(section).findByRole("alert")).toHaveTextContent(t("errors.fields.webhookRequired"));
    await userEvent.type(fieldOf(section), `${OTHER_ADDRESS}{Enter}`);
    await waitFor(() => expect(within(section).getByRole("alert")).toHaveTextContent(t("errors.fields.webhookNotDiscord")));
    expect(fieldOf(section)).toHaveAttribute("aria-invalid", "true");
    expect(within(section).getByText(t("workspace.winnieSettings.discord.notSetUp"), NOT_THE_SUMMARY)).toBeVisible();
    // An edit takes the message away.
    await userEvent.type(fieldOf(section), "/");
    expect(within(section).queryByRole("alert")).toBeNull();
    await userEvent.click(saveOf(section));
    await within(section).findByRole("alert");
    await end(canvasElement);
  },
};

export const InvalidAddress: Story = {
  name: "02b Discord notifications, invalid webhook",
  render: frame("Discord notifications, invalid webhook"),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // The right start with a broken id: the message calls the address invalid, not the wrong kind.
    await userEvent.type(fieldOf(section), `${BROKEN_WEBHOOK}{Enter}`);
    expect(await within(section).findByRole("alert")).toHaveTextContent(t("errors.fields.webhookInvalid"));
    expect(fieldOf(section)).toHaveAttribute("aria-invalid", "true");
    expect(fieldOf(section)).toHaveAccessibleDescription(t("errors.fields.webhookInvalid"));
    expect(wonSwitch(section)).toBeDisabled();
    await end(canvasElement);
  },
};

export const InviteLink: Story = {
  name: "02b Discord notifications, invite link",
  render: frame("Discord notifications, invite link"),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // An invite link pasted by mistake: the message says where the webhook is.
    await userEvent.type(fieldOf(section), INVITE);
    await userEvent.click(saveOf(section));
    expect(await within(section).findByRole("alert")).toHaveTextContent(t("errors.fields.webhookInvite"));
    expect(fieldOf(section)).toHaveAccessibleDescription(t("errors.fields.webhookInvite"));
    expect(wonSwitch(section)).toBeDisabled();
    await end(canvasElement);
  },
};

export const Saved: Story = {
  name: "02c Discord notifications, saved",
  render: frame("Discord notifications, saved"),
  async play({ canvasElement }) {
    const { dialog, section } = await open(canvasElement);

    // Saved by Enter: shown only masked, by its last four characters, and the switches unlock, both off.
    await userEvent.type(fieldOf(section), `${WEBHOOK}{Enter}`);
    const masked = await within(section).findByText(/••••••Xk3Q$/);
    expect(masked).toBeVisible();
    expect(section).not.toHaveTextContent(WEBHOOK);
    expect(within(section).getByText(t("workspace.winnieSettings.discord.masked"))).toHaveClass("sr-only");
    expect(within(section).getAllByText(t("workspace.winnieSettings.discord.configured"))).not.toHaveLength(0);
    expect(within(section).queryByRole("textbox")).toBeNull();
    expect(wonSwitch(section)).toBeEnabled();
    // The give up switch (spec #165, #724) unlocks with the others, off, and says when it posts.
    expect(giveUpSwitch(section)).toBeEnabled();
    expect(giveUpSwitch(section)).toHaveAttribute("aria-checked", "false");
    expect(giveUpSwitch(section)).toHaveAccessibleDescription(t("workspace.winnieSettings.discord.events.giveUp.description"));
    // The Winnie doesn't track Losses, so the Loss switch stays out of reach (#727).
    expect(lossSwitch(section)).toBeDisabled();
    expect(within(section).getByText(t("workspace.winnieSettings.discord.events.count", { count: 0 }), NOT_THE_SUMMARY)).toBeVisible();
    // What the switches start as is in the popover next to the count.
    expect(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.events.infoLabel"),
    })).toHaveAccessibleDescription(t("workspace.winnieSettings.discord.events.info"));

    // Each switch saves on its own.
    await userEvent.click(wonSwitch(section));
    await waitFor(() => expect(wonSwitch(section)).toHaveAttribute("aria-checked", "true"));
    expect(within(section).getByText(t("workspace.winnieSettings.discord.events.count", { count: 1 }), NOT_THE_SUMMARY)).toBeVisible();
    await userEvent.click(giveUpSwitch(section));
    await waitFor(() => expect(giveUpSwitch(section)).toHaveAttribute("aria-checked", "true"));
    expect(within(section).getByText(t("workspace.winnieSettings.discord.events.count", { count: 2 }), NOT_THE_SUMMARY)).toBeVisible();

    // Replace shows the field for the new one; Esc keeps the current one and the dialog stays open.
    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.replace"),
    }));
    const newField = within(section).getByRole("textbox", {
      name: t("workspace.winnieSettings.discord.labelNew"),
    });
    // What replacing does sits in the popover next to the label, before where to find a webhook (#664): nothing is
    // left under the field.
    expect(newField).not.toHaveAccessibleDescription();
    expect(within(section).getByRole("button", {
      name: t("common.aboutField", {
        name: t("workspace.winnieSettings.discord.labelNew"),
      }),
    })).toHaveAccessibleDescription(t("workspace.winnieSettings.discord.infoReplace"));
    newField.focus();
    await userEvent.keyboard("{Escape}");
    expect(dialog).toBeVisible();
    expect(within(section).queryByRole("textbox")).toBeNull();
    expect(within(section).getByText(/••••••Xk3Q$/)).toBeVisible();

    // Remove asks first; Cancel leaves it and gives the focus back to Remove.
    const remove = within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.remove"),
    });
    await userEvent.click(remove);
    expect(within(section).getByText(t("workspace.winnieSettings.discord.removeQuestion"))).toBeVisible();
    const confirm = within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.removeConfirm"),
    });
    await waitFor(() => expect(confirm).toHaveFocus());
    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.cancel"),
    }));
    await waitFor(() => expect(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.remove"),
    })).toHaveFocus());

    // Confirmed, it is gone and the switches lock again.
    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.remove"),
    }));
    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.removeConfirm"),
    }));
    await waitFor(() => expect(fieldOf(section)).toBeVisible());
    expect(wonSwitch(section)).toBeDisabled();

    // The frame: saved again, both switches off.
    await userEvent.type(fieldOf(section), `${WEBHOOK}{Enter}`);
    await within(section).findByText(/••••••Xk3Q$/);
    await end(canvasElement);
  },
};

export const LossSwitch: Story = {
  name: "Discord notifications, tracking Losses",
  render: frame("Discord notifications, tracking Losses", savedDiscord({ notifyWon: true }), undefined, true),
  async play({ canvasElement }) {
    const { dialog, section } = await open(canvasElement);
    const countOf = (count: number) => within(section).getByText(t("workspace.winnieSettings.discord.events.count", { count }), NOT_THE_SUMMARY);

    // The Winnie tracks Losses: a third switch, off, and the count counts all three.
    expect(lossSwitch(section)).toHaveAttribute("aria-checked", "false");
    expect(countOf(1)).toBeVisible();
    await userEvent.click(lossSwitch(section)!);
    await waitFor(() => expect(lossSwitch(section)).toHaveAttribute("aria-checked", "true"));
    expect(countOf(2)).toBeVisible();

    // Tracking off keeps the switch in the list, off and out of reach, and says why (#727); it posts nothing.
    // Tracking on again brings it back as it was.
    const trackLosses = within(dialog).getByRole("switch", {
      name: t("workspace.winnieSettings.trackLosses.title"),
    });
    const needsTracking = t("workspace.winnieSettings.discord.events.loss.needsTracking");
    // Why is the ⓘ beside the switch's title (#796), not a line in the row; it describes the switch too.
    const aboutLoss = () => within(section).queryByRole("button", {
      name: t("common.aboutField", {
        name: t("workspace.winnieSettings.discord.events.loss.title"),
      }),
    });
    expect(aboutLoss()).toBeNull();
    await userEvent.click(trackLosses);
    await waitFor(() => expect(lossSwitch(section)).toBeDisabled());
    expect(lossSwitch(section)).toHaveAttribute("aria-checked", "false");
    expect(lossSwitch(section)).toHaveAccessibleDescription(expect.stringContaining(needsTracking));
    await expectInfoPopover(aboutLoss()!, needsTracking);
    // The ⓘ's press is its own, not the row's.
    expect(lossSwitch(section)).toHaveAttribute("aria-checked", "false");
    expect(countOf(1)).toBeVisible();
    await userEvent.click(trackLosses);
    await waitFor(() => expect(lossSwitch(section)).toHaveAttribute("aria-checked", "true"));
    expect(aboutLoss()).toBeNull();
    expect(countOf(2)).toBeVisible();
    await end(canvasElement);
  },
};

/** Frame 25j's Run as if the Reset happened now: Elden Ring takes the last Life of Run 4, Lars plays it. */
const RUN_4: ResetPostFacts = {
  game: "Elden Ring",
  condition: "",
  winnie: "Kitty vs. the world",
  run: 4,
  runSeconds: 5_500,
  wonInRun: 1,
  total: 4,
  totalSeconds: 52_327,
  totalRunning: true,
  link: "https://winnies.example/s/kitty-vs-the-world-x7k2qp",
  playedBy: ["Lars"],
};

export const ResetSwitch: Story = {
  name: "25j Discord notifications, a Gauntlet's Reset switch",
  render: frame("Discord notifications, a Gauntlet", savedDiscord({ notifyWon: true, notifyComplete: true, notifyLoss: true }), undefined, true, RUN_4),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);
    const resetSwitch = within(section).getByRole("switch", {
      name: t("workspace.winnieSettings.discord.events.reset.title"),
    });
    const preview = t("workspace.winnieSettings.discord.events.reset.preview");

    // A Gauntlet: the Celebration comes once per Run, and a fifth switch, Reset, is off with no preview.
    expect(completeSwitch(section)).toHaveAccessibleDescription(t("workspace.winnieSettings.discord.events.complete.gauntlet"));
    expect(resetSwitch).toHaveAttribute("aria-checked", "false");
    expect(resetSwitch).toHaveAccessibleDescription(t("workspace.winnieSettings.discord.events.reset.description"));
    // The Gauntlet chip after the title sits centred on its line, as much space above it as below (#796).
    const row = resetSwitch.closest<HTMLElement>("[data-setting-row]")!;
    const middle = (el: Element) => {
      const box = el.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    const titleOf = within(row).getByText(t("workspace.winnieSettings.discord.events.reset.title"));
    const chip = within(row).getByText(t("workspace.summary.gauntlet.chip"));
    expect(Math.abs(middle(chip) - middle(titleOf))).toBeLessThanOrEqual(0.5);
    expect(within(section).getByText(t("workspace.winnieSettings.discord.events.count", { count: 3 }), NOT_THE_SUMMARY)).toBeVisible();
    expect(within(section).queryByRole("group", { name: preview })).toBeNull();

    // On, it counts, and the post the channel would get shows under the list: its Run, its Challenge and its Player.
    await userEvent.click(resetSwitch);
    await waitFor(() => expect(resetSwitch).toHaveAttribute("aria-checked", "true"));
    expect(within(section).getByText(t("workspace.winnieSettings.discord.events.count", { count: 4 }), NOT_THE_SUMMARY)).toBeVisible();
    const post = await within(section).findByRole("group", { name: preview });
    expect(within(post).getByText(t("discord.reset.title", { run: 4 }))).toBeVisible();
    expect(within(post).getByText(t("discord.reset.lastLife", { game: "Elden Ring", winnie: "Kitty vs. the world", next: 5 }))).toBeVisible();
    expect(within(post).getByText(t("discord.played.by", { players: "Lars" }))).toBeVisible();
    await end(canvasElement);
  },
};

export const TestSent: Story = {
  name: "02d Discord notifications, test sent",
  render: frame("Discord notifications, test sent", savedDiscord({ notifyWon: true, notifyComplete: true })),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);
    expect(wonSwitch(section)).toHaveAttribute("aria-checked", "true");
    expect(completeSwitch(section)).toHaveAttribute("aria-checked", "true");

    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    }));

    expect(await within(section).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.discord.testSent"));
    await end(canvasElement);
  },
};

export const TestFailed: Story = {
  name: "02e Discord notifications, test failed",
  render: frame("Discord notifications, test failed", savedDiscord({ notifyWon: true }), UNKNOWN_WEBHOOK),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // Discord's answer, and what it probably means.
    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    }));
    const alert = await within(section).findByRole("alert");
    expect(alert).toHaveTextContent(t("workspace.winnieSettings.discord.testFailed.title"));
    expect(alert).toHaveTextContent(t("workspace.winnieSettings.discord.testFailed.notFound", { answer: "Unknown Webhook" }));

    // Dismissed, it goes; sent again, it says so again.
    await userEvent.click(within(alert).getByRole("button", {
      name: t("workspace.winnieSettings.discord.testFailed.dismiss"),
    }));
    expect(within(section).queryByRole("alert")).toBeNull();
    await userEvent.click(within(section).getByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    }));
    await within(section).findByRole("alert");
    await end(canvasElement);
  },
};

export const Paused: Story = {
  name: "02g Discord notifications, paused",
  render: frame("Discord notifications, paused", pausedDiscord()),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // The status says Failing; the banner says since when, and what Discord last answered.
    expect(within(section).getByText(t("workspace.winnieSettings.discord.failing"), NOT_THE_SUMMARY)).toBeVisible();
    const banner = within(section).getByRole("alert");
    expect(banner).toHaveTextContent(t("workspace.winnieSettings.discord.paused.title"));
    expect(banner).toHaveTextContent(t("workspace.winnieSettings.discord.testFailed.notFound", { answer: "Unknown Webhook" }));
    expect(banner).toHaveTextContent(t("workspace.winnieSettings.discord.paused.resume"));
    expect(within(banner).getByRole("button", {
      name: t("workspace.winnieSettings.discord.replace"),
    })).toBeEnabled();
    expect(within(banner).getByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    })).toBeEnabled();
    await end(canvasElement);
  },
};

export const PausedLiftedByTest: Story = {
  name: "02g Discord notifications, paused, lifted by a test Discord takes",
  render: frame("Discord notifications, paused and lifted", pausedDiscord()),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);
    const banner = within(section).getByRole("alert");

    await userEvent.click(within(banner).getByRole("button", {
      name: t("workspace.winnieSettings.discord.test"),
    }));

    expect(await within(section).findByRole("status")).toHaveTextContent(t("workspace.winnieSettings.discord.testSent"));
    expect(within(section).queryByRole("alert")).toBeNull();
    expect(within(section).queryByText(t("workspace.winnieSettings.discord.failing"), NOT_THE_SUMMARY)).toBeNull();
    expect(within(section).getAllByText(t("workspace.winnieSettings.discord.configured"))).not.toHaveLength(0);
    await end(canvasElement);
  },
};

export const PausedReplace: Story = {
  name: "02g Discord notifications, paused, Replace from the banner",
  render: frame("Discord notifications, paused, replacing", pausedDiscord()),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);

    // Replace opens the field for the new webhook; once saved, the pause is gone with the old one.
    await userEvent.click(within(within(section).getByRole("alert")).getByRole("button", {
      name: t("workspace.winnieSettings.discord.replace"),
    }));
    const field = within(section).getByRole("textbox", {
      name: t("workspace.winnieSettings.discord.labelNew"),
    });
    await userEvent.type(field, `${WEBHOOK}{Enter}`);
    await waitFor(() => expect(within(section).queryByRole("alert")).toBeNull());
    expect(within(section).queryByText(t("workspace.winnieSettings.discord.failing"), NOT_THE_SUMMARY)).toBeNull();
    await end(canvasElement);
  },
};

export const InviteLinkGerman: Story = {
  name: "02b Discord notifications, invite link, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Discord-Benachrichtigungen, Einladungslink"),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);
    expect(within(section).getByText("Nicht eingerichtet", NOT_THE_SUMMARY)).toBeVisible();
    expect(within(section).getByText("Speichere zuerst einen Webhook und wähl dann, was gepostet wird.")).toBeVisible();
    await userEvent.type(within(section).getByRole("textbox", { name: "Webhook-URL" }), INVITE);
    await userEvent.click(within(section).getByRole("button", { name: "Webhook speichern" }));
    expect(await within(section).findByRole("alert"))
      .toHaveTextContent("Das ist ein Einladungslink, kein Webhook. In Discord: Kanal bearbeiten → Integrationen → Webhooks → Webhook-URL kopieren.");
    await end(canvasElement);
  },
};

export const TestFailedGerman: Story = {
  name: "02e Discord notifications, saved and test failed, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Discord-Benachrichtigungen, Test fehlgeschlagen", savedDiscord({ notifyWon: true }), UNKNOWN_WEBHOOK),
  async play({ canvasElement }) {
    const { section } = await open(canvasElement);
    expect(within(section).getAllByText("Eingerichtet")).not.toHaveLength(0);
    expect(within(section).getByText("1 an", NOT_THE_SUMMARY)).toBeVisible();
    expect(within(section).getByRole("switch", { name: "Eine Challenge gewonnen ist" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(section).getByRole("button", { name: "Testnachricht senden" }));
    const alert = await within(section).findByRole("alert");
    expect(alert).toHaveTextContent("Discord hat die Testnachricht nicht angenommen.");
    expect(alert).toHaveTextContent("Die Antwort war 404 (Unknown Webhook), der Webhook wurde wohl in Discord gelöscht. Ersetz ihn durch einen neuen.");
    await end(canvasElement);
  },
};
