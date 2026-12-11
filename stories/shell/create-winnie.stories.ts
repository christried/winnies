import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { DiscordDraft } from "../../app/utils/discord-settings";
import type { WinnieSettings } from "../../app/utils/winnie-settings";
import type { CreatedRow } from "../support/create-winnie-fixtures";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h } from "vue";
import { useI18n } from "vue-i18n";
import CreateWinnieModal from "../../app/components/winnie/create-winnie-modal.vue";
import { createWinnieForm } from "../../app/utils/create-winnie-form";
import { expectDialogClosed, finish, openNameDialog, parkPointer, settled } from "../support/component-checks";
import { atQuota, created, FAILURE, hanging, LONG_NAME, NAME, NOW } from "../support/create-winnie-fixtures";
import { WEBHOOK } from "../support/discord-fixtures";
import { modalFrame } from "../support/modal-frame";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { t } from "../support/words";

// Create Winnie, frames 13a to 13e (#398): the modal over the page, each story ending in its frame's state, reached the
// way an Owner reaches it. The form is the product's (`createWinnieForm`); its request is a fixture.

/** The server's answer to Create: the name, the Winnie settings and the Discord notifications kept for it (#623). */
type Create = (name: string, settings: WinnieSettings, discord: DiscordDraft | null) => Promise<CreatedRow>;

/**
 * The container the stories render: the product's form with a fixture for its request, drawn by the modal. It closes
 * on success, as `WorkspaceCreateWinnieModal` does.
 * @param create the server's answer
 * @returns the component
 */
function harness(create: Create) {
  return defineComponent({
    name: "CreateWinnieHarness",
    setup(_, { expose }) {
      let modal: ModalApi | null = null;
      const form = createWinnieForm<CreatedRow>({
        create,
        testWebhook: async () => ({
          delivery: { delivered: true },
        }),
        onCreated: () => modal?.close(),
        now: () => NOW,
        failureMessage: () => FAILURE,
        t: useI18n().t,
      });
      expose({
        open: () => {
          form.reset();
          modal?.open();
        },
        close: () => modal?.close(),
      });
      return () => h(CreateWinnieModal, {
        ref: (instance: unknown) => {
          modal = instance as ModalApi | null;
        },
        form,
      });
    },
  });
}

/**
 * A full-screen frame: the page with the nav's Create Winnie button that opens the modal.
 * @param title the page's heading
 * @param create the server's answer
 * @param trigger the nav button's words, in the story's language
 * @returns the render function
 */
function frame(title: string, create: Create, trigger = "Create Winnie") {
  return modalFrame(title, {
    label: () => trigger,
    icon: "add",
    variant: "pinned",
  }, harness(create));
}

const meta = {
  title: "Shell/Create Winnie",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** What a new Winnie's settings hold of the Game Mode until the Owner picks another (spec #698). */
const STANDARD = {
  gameMode: "standard",
  lives: 1,
  livesPerChallenge: false,
  inOrder: false,
} as const;

const TITLE = "Create Winnie";
const SUBTITLE = "Name it after the challenge you’re taking on. You can rename it any time.";

const triggerOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: TITLE });
const fieldOf = (dialog: HTMLElement) => within(dialog).getByRole("textbox", { name: "Winnie name" });
const scrimOf = () => document.querySelector<HTMLElement>("[data-scrim]")!;

/**
 * Opens the modal with the page's button and waits for the focus in the field.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
function open(canvasElement: HTMLElement) {
  return openNameDialog(canvasElement, triggerOf(canvasElement), TITLE, "Winnie name");
}

export const Default: Story = {
  name: "13a Create Winnie",
  render: frame("Create Winnie", created),
  async play({ canvasElement }) {
    // Esc cancels.
    let dialog = await open(canvasElement);
    await userEvent.keyboard("{Escape}");
    await expectDialogClosed(canvasElement, triggerOf);

    // The pointer's Cancel and the scrim do too.
    dialog = await open(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await expectDialogClosed(canvasElement, triggerOf);
    dialog = await open(canvasElement);
    await userEvent.click(scrimOf());
    await expectDialogClosed(canvasElement, triggerOf);

    // Enter submits a name, and the created Winnie closes it.
    dialog = await open(canvasElement);
    await userEvent.type(fieldOf(dialog), `${NAME}{Enter}`);
    await expectDialogClosed(canvasElement, triggerOf);

    // The frame: empty, the placeholder, no counter, no message.
    dialog = await open(canvasElement);
    await settled();
    expect(within(dialog).getByText(SUBTITLE)).toBeVisible();
    expect(fieldOf(dialog)).toHaveValue("");
    expect(fieldOf(dialog)).toHaveAttribute("placeholder", "e.g. Kitty vs. the world");
    expect(fieldOf(dialog)).not.toHaveAttribute("aria-describedby");
    // Advanced settings, collapsed; Cancel and Create Winnie, then Close last in the tab order.
    const names = within(dialog).getAllByRole("button").map(b => b.textContent?.trim() || b.getAttribute("aria-label"));
    expect(names).toEqual([
      "Advanced settings",
      "Cancel",
      "Create Winnie",
      "Close",
    ]);
    await parkPointer();
    await finish(canvasElement);
  },
};

// Advanced settings (#618): a disclosure under the name, collapsed whenever the modal opens. Opened, it shows the Winnie
// settings, and Create sends them with the name.
const ADVANCED = "Advanced settings";
const TRACK_LOSSES = "Track losses";
/**
 * What the collapsed Advanced settings say a new Winnie gets, in the story's language.
 * @returns the summary line
 */
const summaryLine = () => t("workspace.createModal.advancedSummary");

/** What the stories' server was sent last, by the Advanced settings stories. */
let sent: { name: string; settings: WinnieSettings; discord: DiscordDraft | null } | null = null;

/**
 * The server creates the Winnie and the story keeps what it was sent.
 * @param name the name the form sends
 * @param settings the Winnie settings the form sends
 * @param discord the Discord notifications the form sends, null without a webhook
 * @returns the created row
 */
function recorded(name: string, settings: WinnieSettings, discord: DiscordDraft | null): Promise<CreatedRow> {
  sent = { name, settings, discord };
  return created(name);
}

export const AdvancedSettings: Story = {
  name: "13a Create Winnie, Advanced settings open",
  render: frame("Create Winnie, Advanced settings open", recorded),
  async play({ canvasElement }) {
    sent = null;
    let dialog = await open(canvasElement);
    let disclosure = within(dialog).getByRole("button", { name: ADVANCED });

    // Collapsed at first: it says so and what a new Winnie gets, and the settings are not there.
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(within(dialog).getByText(summaryLine())).toBeVisible());
    expect(within(dialog).queryByRole("switch", { name: TRACK_LOSSES })).toBeNull();

    // Opened by keyboard, it says so and shows Track losses, off.
    disclosure.focus();
    await userEvent.keyboard("{Enter}");
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    let trackLosses = within(dialog).getByRole("switch", { name: TRACK_LOSSES });
    expect(document.getElementById(disclosure.getAttribute("aria-controls")!)).toContainElement(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "false");
    expect(trackLosses).toHaveAccessibleDescription(/Every Challenge gets a Loss counter\./);
    // The same groups as the Winnie settings (#727), and the summary gives way to them.
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.losses.title"),
    })).toContainElement(trackLosses);
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.discord.title"),
    })).toBeVisible();
    expect(within(dialog).queryByText(summaryLine())).toBeNull();

    // Switched on, Create sends it with the name.
    await userEvent.click(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "true");
    await userEvent.type(fieldOf(dialog), `${NAME}{Enter}`);
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sent).toEqual({
      name: NAME,
      settings: {
        trackLosses: true,
        playersOn: false,
        severalAtOnce: false,
        ...STANDARD,
      },
      discord: null,
    });

    // Opened again, it is collapsed and the settings are a new Winnie's. Its entrance ends first: until then the card is
    // still fading in, and a line in it is not yet visible.
    dialog = await open(canvasElement);
    await settled();
    disclosure = within(dialog).getByRole("button", { name: ADVANCED });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(disclosure);
    trackLosses = within(dialog).getByRole("switch", { name: TRACK_LOSSES });
    expect(trackLosses).toHaveAttribute("aria-checked", "false");

    // Closed again by a press, it says what a new Winnie gets; once Track losses is on, that is no longer so, and it
    // says nothing. Opened to the frame: Track losses on.
    await userEvent.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    expect(within(dialog).queryByRole("switch", { name: TRACK_LOSSES })).toBeNull();
    expect(within(dialog).getByText(summaryLine())).toBeVisible();
    await userEvent.click(disclosure);
    await userEvent.click(within(dialog).getByRole("switch", { name: TRACK_LOSSES }));
    await userEvent.click(disclosure);
    expect(within(dialog).queryByText(summaryLine())).toBeNull();
    await userEvent.click(disclosure);
    await userEvent.click(within(dialog).getByRole("switch", { name: TRACK_LOSSES }));
    await userEvent.click(disclosure);
    expect(within(dialog).getByText(summaryLine())).toBeVisible();
    await userEvent.click(disclosure);
    await userEvent.click(within(dialog).getByRole("switch", { name: TRACK_LOSSES }));
    fieldOf(dialog).focus();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The Discord notifications under Advanced settings (#623): before the Winnie exists, a webhook is checked and kept,
// its test message sent along, and Create sends it with its switches.
export const Discord: Story = {
  name: "13a Create Winnie, Discord webhook",
  render: frame("Create Winnie, Discord webhook", recorded),
  async play({ canvasElement }) {
    sent = null;
    let dialog = await open(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
    const won = () => within(dialog).getByRole("switch", { name: "A Challenge is Won" });
    expect(won()).toBeDisabled();

    // Enter in the webhook's field saves the webhook, not the Winnie: the dialog stays, the webhook shown masked.
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Webhook URL" }), `${WEBHOOK}{Enter}`);
    expect(await within(dialog).findByText(/••••••Xk3Q$/)).toBeVisible();
    expect(sent).toBeNull();
    await userEvent.click(won());
    expect(won()).toHaveAttribute("aria-checked", "true");

    // Create sends it with its switches.
    await userEvent.type(fieldOf(dialog), `${NAME}{Enter}`);
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sent).toEqual({
      name: NAME,
      settings: {
        trackLosses: false,
        playersOn: false,
        severalAtOnce: false,
        ...STANDARD,
      },
      discord: {
        webhook: WEBHOOK,
        notifyWon: true,
        notifyComplete: false,
        notifyLoss: false,
        notifyGiveUp: false,
        notifyReset: false,
      },
    });

    // Opened again, it is gone; kept again, the test message goes out before the Winnie exists. The frame.
    dialog = await open(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
    expect(within(dialog).queryByText(/••••••Xk3Q$/)).toBeNull();
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Webhook URL" }), `${WEBHOOK}{Enter}`);
    await userEvent.click(await within(dialog).findByRole("button", { name: "Send test message" }));
    expect(await within(dialog).findByRole("status")).toHaveTextContent("Test message sent.");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The Players group under Advanced settings (#682, frame 30f): the same as in the Winnie settings, and Create sends the
// switch with the name, so the Winnie starts with a Bench.
export const PlayersOn: Story = {
  name: "13a Create Winnie, Players on",
  render: frame("Create Winnie, Players on", recorded),
  async play({ canvasElement }) {
    sent = null;
    const dialog = await open(canvasElement);
    await settled();
    await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
    const group = within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.players.title"),
    });
    expect(within(group).getByText(t("workspace.winnieSettings.players.description"))).toBeVisible();
    expect(within(group).getByText(t("workspace.winnieSettings.players.public"))).toBeVisible();
    const players = within(group).getByRole("switch", {
      name: t("workspace.winnieSettings.playersOn.title"),
    });
    expect(players).toHaveAttribute("aria-checked", "false");
    expect(within(group).queryByRole("switch", {
      name: t("workspace.winnieSettings.severalAtOnce.title"),
    })).toBeNull();

    // Switched on, the collapsed disclosure no longer says the defaults are kept, and Create sends it, with the second
    // switch that follows it (#684).
    await userEvent.click(players);
    expect(players).toHaveAttribute("aria-checked", "true");
    const several = within(group).getByRole("switch", {
      name: t("workspace.winnieSettings.severalAtOnce.title"),
    });
    expect(several).toHaveAttribute("aria-checked", "false");
    await userEvent.click(several);
    await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
    expect(within(dialog).queryByText(summaryLine())).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
    await userEvent.type(fieldOf(dialog), `${NAME}{Enter}`);
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sent).toEqual({
      name: NAME,
      settings: {
        trackLosses: false,
        playersOn: true,
        severalAtOnce: true,
        ...STANDARD,
      },
      discord: null,
    });

    // The frame: opened again, Players on.
    const again = await open(canvasElement);
    await userEvent.click(within(again).getByRole("button", { name: ADVANCED }));
    await userEvent.click(within(again).getByRole("switch", {
      name: t("workspace.winnieSettings.playersOn.title"),
    }));
    fieldOf(again).focus();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const NameRequired: Story = {
  name: "13b Create Winnie, name required",
  render: frame("Create Winnie, name required", created),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const field = fieldOf(dialog);

    // By pointer: the message says what to do and is tied to the field.
    await userEvent.click(within(dialog).getByRole("button", { name: "Create Winnie" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Give your Winnie a name.");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Give your Winnie a name.");

    // By keyboard, refused again with the message already there: the field shakes again all the same.
    await withMotion("full", async () => {
      await settled();
      expect(field.getAnimations()).toHaveLength(0);
      field.focus();
      await userEvent.keyboard("{Enter}");
      await frames(2);
      expect(field.getAnimations()).not.toHaveLength(0);
    });
    expect(alert).toHaveTextContent("Give your Winnie a name.");
    expect(dialog).toBeVisible();

    // Spaces only are no name either.
    await userEvent.type(field, "   {Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Give your Winnie a name.");

    // The frame: emptied and refused.
    await userEvent.clear(field);
    await userEvent.click(within(dialog).getByRole("button", { name: "Create Winnie" }));
    await within(dialog).findByRole("alert");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const NameTooLong: Story = {
  name: "13c Create Winnie, name too long",
  render: frame("Create Winnie, name too long", created),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const field = fieldOf(dialog);

    // No counter far from the limit, `n / 30` within 10 of it.
    await userEvent.type(field, "a".repeat(19));
    expect(within(dialog).queryByText(/\/ 30/)).toBeNull();
    await userEvent.type(field, "a");
    expect(within(dialog).getByText("20 / 30")).toBeVisible();

    // The field takes any length; past the limit the counter says so, and Enter is refused with the count.
    await userEvent.clear(field);
    await userEvent.type(field, LONG_NAME);
    expect(field).toHaveValue(LONG_NAME);
    expect(within(dialog).getByText("39 / 30")).toBeVisible();
    expect(within(dialog).getByText("over the limit")).toHaveClass("sr-only");
    expect(within(dialog).queryByRole("alert")).toBeNull();
    await userEvent.keyboard("{Enter}");
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Keep it to 30 characters. This one has 39.");
    expect(dialog).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Quota: Story = {
  name: "13d Create Winnie, Quota reached",
  render: frame("Create Winnie, Quota reached", atQuota),
  async play({ canvasElement }) {
    let dialog = await open(canvasElement);
    await userEvent.type(fieldOf(dialog), `${NAME}{Enter}`);

    // The form is replaced: the notice, worded once, and "Got it" alone, with the focus.
    const status = await within(dialog).findByRole("status");
    expect(status).toHaveTextContent("You can create 10 Winnies per day. Try again in 3 h 12 min.");
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(within(dialog).queryByText(SUBTITLE)).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();
    const gotIt = within(dialog).getByRole("button", { name: "Got it" });
    await waitFor(() => expect(gotIt).toHaveFocus());

    // By keyboard, Got it closes it; opened again it is the form.
    await userEvent.keyboard("{Enter}");
    await expectDialogClosed(canvasElement, triggerOf);
    dialog = await open(canvasElement);

    // By pointer, again to the frame.
    await userEvent.type(fieldOf(dialog), NAME);
    await userEvent.click(within(dialog).getByRole("button", { name: "Create Winnie" }));
    await within(dialog).findByRole("status");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Busy: Story = {
  name: "13e Create Winnie, busy",
  render: frame("Create Winnie, busy", hanging),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const field = fieldOf(dialog);
    await userEvent.type(field, `${NAME}{Enter}`);

    const busy = await within(dialog).findByRole("button", { name: "Creating…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    await waitFor(() => expect(field).toHaveAttribute("readonly"));
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    expect(cancel).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();

    // Typing, Esc twice, the scrim and Cancel do nothing.
    await userEvent.type(field, "!");
    expect(field).toHaveValue(NAME);
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(scrimOf());
    await userEvent.click(cancel);
    // Longer than the leave (R07, 160 ms): a modal that was closing would be gone.
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(dialog).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  },
};

// Create Winnie in German (#543, spec #483): the frames for an Owner who chose Deutsch. What the Owner typed stays as typed.
const DE_TITLE = "Winnie erstellen";
const DE_FIELD = "Name der Winnie";

/**
 * Opens the German modal with the page's button and waits for the focus in the field.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
function openGerman(canvasElement: HTMLElement) {
  return openNameDialog(canvasElement, within(canvasElement).getByRole("button", { name: DE_TITLE }), DE_TITLE, DE_FIELD);
}

export const DefaultGerman: Story = {
  name: "13a Create Winnie, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen", created, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    await settled();
    expect(within(dialog).getByText("Benenn sie nach der Challenge, die du angehst. Du kannst sie jederzeit umbenennen.")).toBeVisible();
    expect(within(dialog).getByRole("textbox", { name: DE_FIELD })).toHaveAttribute("placeholder", "z. B. Kitty vs. the world");
    const names = within(dialog).getAllByRole("button").map(b => b.textContent?.trim() || b.getAttribute("aria-label"));
    expect(names).toEqual([
      "Erweiterte Einstellungen",
      "Abbrechen",
      "Winnie erstellen",
      "Schließen",
    ]);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const AdvancedSettingsGerman: Story = {
  name: "13a Create Winnie, Advanced settings open, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen, Erweiterte Einstellungen offen", created, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    const disclosure = within(dialog).getByRole("button", { name: "Erweiterte Einstellungen" });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(within(dialog).getByText(summaryLine())).toBeVisible());
    await userEvent.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.discord.title"),
    })).toBeVisible();
    const trackLosses = within(dialog).getByRole("switch", { name: "Niederlagen zählen" });
    expect(within(dialog).getByRole("region", {
      name: t("workspace.winnieSettings.losses.title"),
    })).toContainElement(trackLosses);
    expect(trackLosses).toHaveAccessibleDescription(/^Jede Challenge bekommt einen Zähler für Niederlagen\./);
    await userEvent.click(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "true");
    // The switch's own row: the Discord notifications' switches below say "Aus" (#623).
    await waitFor(() => expect(within(trackLosses.parentElement!).getByText("An")).toBeVisible());
    within(dialog).getByRole("textbox", { name: DE_FIELD }).focus();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const NameRefusedGerman: Story = {
  name: "13b/c Create Winnie, name refused, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen, Name abgelehnt", created, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    const field = within(dialog).getByRole("textbox", { name: DE_FIELD });
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Gib deiner Winnie einen Namen.");
    await userEvent.type(field, `${LONG_NAME}{Enter}`);
    await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent("Maximal 30 Zeichen. Dieser hat 39."));
    expect(within(dialog).getByText("über dem Limit")).toHaveClass("sr-only");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const QuotaGerman: Story = {
  name: "13d Create Winnie, Quota reached, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen, Quota erreicht", atQuota, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    await userEvent.type(within(dialog).getByRole("textbox", { name: DE_FIELD }), `${NAME}{Enter}`);
    const status = await within(dialog).findByRole("status");
    expect(status).toHaveTextContent("Du kannst 10 Winnies pro Tag erstellen. Versuch es in 3 Std. 12 Min. nochmal.");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Alles klar" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  },
};

export const BusyGerman: Story = {
  name: "13e Create Winnie, busy, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen, beschäftigt", hanging, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    await userEvent.type(within(dialog).getByRole("textbox", { name: DE_FIELD }), `${NAME}{Enter}`);
    expect(await within(dialog).findByRole("button", { name: "Wird erstellt…" })).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Abbrechen" })).toBeDisabled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (13a-phone, D36; #674): a sheet docked to the bottom edge, Advanced settings open shows the groups stacked
// in its scrolling body, and Create Winnie stays the lowest button, nearest the thumb, Cancel above it.
export const AdvancedSettingsPhone: Story = {
  name: "13a Create Winnie, Advanced settings open, phone",
  parameters: PHONE,
  render: frame("Create Winnie, on a phone", recorded),
  async play({ canvasElement }) {
    sent = null;
    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    const create = within(dialog).getByRole("button", { name: TITLE });
    expectStackedActions(card, [cancel, create]);

    await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
    const trackLosses = within(dialog).getByRole("switch", { name: TRACK_LOSSES });
    const losses = t("workspace.winnieSettings.losses.title");
    const heading = within(within(dialog).getByRole("region", { name: losses })).getByRole("heading", { name: losses });
    expect(heading.getBoundingClientRect().bottom).toBeLessThanOrEqual(trackLosses.getBoundingClientRect().top);
    // The body scrolls inside the sheet; the actions stay at its foot, once it has slid in.
    await settled();
    expect(create.getBoundingClientRect().bottom).toBeLessThanOrEqual(844);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);

    await userEvent.click(trackLosses);
    await userEvent.type(fieldOf(dialog), NAME);
    await userEvent.click(create);
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sent).toEqual({
      name: NAME,
      settings: {
        trackLosses: true,
        playersOn: false,
        severalAtOnce: false,
        ...STANDARD,
      },
      discord: null,
    });

    await open(canvasElement);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The Game Mode (spec #698, frame 25a): the first group under Advanced settings. Standard is picked; Gauntlet opens its
// card under the picker with the Lives and Shared or Per Challenge, and Track losses shows On, out of reach, with why.
// The Lives field refuses what is not 1 to 99 and Create waits until it is fixed; back on Standard, the Gauntlet's
// settings are its defaults again and Track losses shows what the Owner had set.

/**
 * Opens Create Winnie with Advanced settings open.
 * @param canvasElement the story's canvas
 * @returns the dialog and its Game Mode group
 */
async function openGameMode(canvasElement: HTMLElement) {
  const dialog = await open(canvasElement);
  // The focus lands while the dialog's entrance (R06) still plays: a read before it ends can catch the card at opacity 0.
  await settled();
  await userEvent.click(within(dialog).getByRole("button", { name: ADVANCED }));
  const group = within(dialog).getByRole("region", {
    name: t("workspace.winnieSettings.gameMode.title"),
  });
  return { dialog, group };
}

/**
 * The Game Mode's two choices.
 * @param group the Game Mode group
 * @returns Standard and Gauntlet
 */
function modesOf(group: HTMLElement) {
  return {
    standard: within(group).getByRole("radio", {
      name: t("workspace.winnieSettings.gameMode.standard.name"),
    }),
    gauntlet: within(group).getByRole("radio", {
      name: t("workspace.winnieSettings.gameMode.gauntlet.name"),
    }),
  };
}

/**
 * The Gauntlet's Lives controls, once Gauntlet is picked.
 * @param group the Game Mode group
 * @returns the field, − and +
 */
function livesOf(group: HTMLElement) {
  return {
    field: within(group).getByRole("spinbutton", {
      name: t("workspace.winnieSettings.gameMode.lives.title"),
    }),
    fewer: within(group).getByRole("button", {
      name: t("workspace.winnieSettings.gameMode.lives.fewer"),
    }),
    more: within(group).getByRole("button", {
      name: t("workspace.winnieSettings.gameMode.lives.more"),
    }),
  };
}

export const GameMode: Story = {
  name: "25a Create Winnie, the Game Mode",
  render: frame("Create Winnie, the Game Mode", recorded),
  async play({ canvasElement }) {
    sent = null;
    const { dialog, group } = await openGameMode(canvasElement);
    const { standard, gauntlet } = modesOf(group);
    const trackLosses = within(dialog).getByRole("switch", {
      name: t("workspace.winnieSettings.trackLosses.title"),
    });

    // The first group, Standard picked, each mode with its one-line rule; no Gauntlet settings.
    expect(within(dialog).getAllByRole("region")[0]).toBe(group);
    expect(standard).toHaveAttribute("aria-checked", "true");
    expect(gauntlet).toHaveAttribute("aria-checked", "false");
    expect(gauntlet).toHaveAccessibleDescription(t("workspace.winnieSettings.gameMode.gauntlet.rule"));
    expect(within(group).queryByRole("spinbutton")).toBeNull();
    expect(trackLosses).not.toBeDisabled();

    // The arrows pick Gauntlet: its Lives at 1, − out of reach; Shared, with its line; Track losses On and locked.
    standard.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(gauntlet).toHaveAttribute("aria-checked", "true");
    expect(gauntlet).toHaveFocus();
    const lives = livesOf(group);
    expect(lives.field).toHaveValue("1");
    expect(lives.fewer).toBeDisabled();
    expect(within(group).getByRole("radio", {
      name: t("workspace.winnieSettings.gameMode.livesAre.shared"),
    })).toHaveAttribute("aria-checked", "true");
    expect(within(group).getByText(t("workspace.winnieSettings.gameMode.livesAre.sharedLine"))).toBeVisible();
    expect(trackLosses).toHaveAttribute("aria-checked", "true");
    expect(trackLosses).toBeDisabled();
    expect(trackLosses).toHaveAccessibleDescription(t("workspace.winnieSettings.trackLosses.gauntlet"));

    // + and the arrow step; a number out of range is refused where it is typed, and Create waits.
    await userEvent.click(lives.more);
    expect(lives.field).toHaveValue("2");
    lives.field.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(lives.field).toHaveValue("3");
    await userEvent.clear(lives.field);
    await userEvent.type(lives.field, "0{Enter}");
    expect(lives.field).toHaveAttribute("aria-invalid", "true");
    expect(lives.field).toHaveAccessibleDescription(t("errors.fields.livesOutOfRange", { min: 1, max: 99 }));
    await userEvent.type(fieldOf(dialog), `${NAME}{Enter}`);
    expect(sent).toBeNull();
    expect(dialog).toBeVisible();

    // Fixed, and Per Challenge with its line: Create sends the Gauntlet with them.
    await userEvent.clear(lives.field);
    await userEvent.type(lives.field, "5{Enter}");
    expect(lives.field).not.toHaveAttribute("aria-invalid");
    await userEvent.click(within(group).getByRole("radio", {
      name: t("workspace.winnieSettings.gameMode.livesAre.perChallenge"),
    }));
    expect(within(group).getByText(t("workspace.winnieSettings.gameMode.livesAre.perChallengeLine"))).toBeVisible();
    // In order (#739), off by default
    const inOrder = within(group).getByRole("switch", {
      name: t("workspace.winnieSettings.gameMode.inOrder.title"),
    });
    expect(inOrder).toHaveAttribute("aria-checked", "false");
    await userEvent.click(inOrder);
    expect(inOrder).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sent).toEqual({
      name: NAME,
      settings: {
        trackLosses: false,
        playersOn: false,
        severalAtOnce: false,
        gameMode: "gauntlet",
        lives: 5,
        livesPerChallenge: true,
        inOrder: true,
      },
      discord: null,
    });

    // Back on Standard, Track losses is what the Owner had set, and the Gauntlet's settings are its defaults again.
    const again = await openGameMode(canvasElement);
    const modes = modesOf(again.group);
    await userEvent.click(modes.gauntlet);
    await userEvent.click(livesOf(again.group).more);
    await userEvent.click(modes.standard);
    const switched = within(again.dialog).getByRole("switch", {
      name: t("workspace.winnieSettings.trackLosses.title"),
    });
    expect(switched).toHaveAttribute("aria-checked", "false");
    expect(switched).not.toBeDisabled();
    expect(within(again.group).queryByRole("spinbutton")).toBeNull();

    // The frame: Gauntlet picked, at its defaults.
    await userEvent.click(modes.gauntlet);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25a-phone): the modes stacked, the stepper and Shared or Per Challenge under their row's text at the full
// width, every control at least 44px, nothing sideways.
export const GameModePhone: Story = {
  name: "25a Create Winnie, the Game Mode, phone",
  parameters: PHONE,
  render: frame("Create Winnie, the Game Mode, on a phone", recorded),
  async play({ canvasElement }) {
    sent = null;
    const { dialog, group } = await openGameMode(canvasElement);
    await expectSheet(dialog);
    const { standard, gauntlet } = modesOf(group);
    expect(gauntlet.getBoundingClientRect().top).toBeGreaterThanOrEqual(standard.getBoundingClientRect().bottom);

    await userEvent.click(gauntlet);
    const lives = livesOf(group);
    for (const control of [lives.fewer, lives.field, lives.more])
      expect(control.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    const title = within(group).getByText(t("workspace.winnieSettings.gameMode.lives.description"));
    expect(lives.field.getBoundingClientRect().top).toBeGreaterThan(title.getBoundingClientRect().bottom);
    await settled();
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);

    await userEvent.click(lives.more);
    await userEvent.type(fieldOf(dialog), NAME);
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sent).toMatchObject({
      settings: { gameMode: "gauntlet", lives: 2, livesPerChallenge: false },
    });

    await openGameMode(canvasElement);
    await userEvent.click(modesOf(within(document.body).getByRole("region", {
      name: t("workspace.winnieSettings.gameMode.title"),
    })).gauntlet);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};
