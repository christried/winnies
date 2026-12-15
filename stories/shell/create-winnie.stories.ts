import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { DiscordDraft } from "../../app/utils/discord-settings";
import type { SurpriseChoice, SurpriseFormDeps } from "../../app/utils/surprise-form";
import type { WinnieSettings } from "../../app/utils/winnie-settings";
import type { CreatedRow } from "../support/create-winnie-fixtures";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h } from "vue";
import { useI18n } from "vue-i18n";
import CreateWinnieModal from "../../app/components/winnie/create-winnie-modal.vue";
import { createWinnieForm } from "../../app/utils/create-winnie-form";
import { surpriseForm } from "../../app/utils/surprise-form";
import { expectDialogClosed, finish, openNameDialog, parkPointer, settled } from "../support/component-checks";
import { atQuota, created, FAILURE, hanging, LONG_NAME, NAME, NOW } from "../support/create-winnie-fixtures";
import { WEBHOOK } from "../support/discord-fixtures";
import { modalFrame } from "../support/modal-frame";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { expectFolded, groupOf, unfold, unfoldAll } from "../support/settings-groups";
import { CUPHEAD, draws, FIFTY, HADES, heldReroll, rerolls, SIX } from "../support/surprise-fixtures";
import { cutMarkup } from "../support/ui-kit";
import { t } from "../support/words";

// Create Winnie, frames 13a to 13e (#398): the modal over the page, each story ending in its frame's state, reached the
// way an Owner reaches it. The form is the product's (`createWinnieForm`); its request is a fixture.

/**
 * The server's answer to Create: the name, the Winnie settings, the Discord notifications kept for it (#623) and the
 * Surprise's list (#714).
 */
type Create = (name: string, settings: WinnieSettings, discord: DiscordDraft | null, surprise: SurpriseChoice | null) => Promise<CreatedRow>;

/** What the Surprise's draw and reroll answer, unless a story says otherwise: six, and Hades for a reroll (27c). */
type SurpriseAnswers = Pick<SurpriseFormDeps, "draw" | "reroll">;

/** How often the modal said it had closed: `WorkspaceCreateWinnieModal` hands the open's outcome back on it (#793). */
let closings = 0;

/**
 * The container the stories render: the product's form with a fixture for its request, drawn by the modal. It closes
 * on success, as `WorkspaceCreateWinnieModal` does.
 * @param create the server's answer
 * @param answers the Surprise's draw and reroll
 * @returns the component
 */
function harness(create: Create, answers: Partial<SurpriseAnswers>) {
  return defineComponent({
    name: "CreateWinnieHarness",
    setup(_, { expose }) {
      let modal: ModalApi | null = null;
      const { t: translate } = useI18n();
      const surprise = surpriseForm({
        draw: answers.draw ?? draws(SIX),
        reroll: answers.reroll ?? rerolls(HADES),
        failureMessage: () => FAILURE,
        t: translate,
      });
      const form = createWinnieForm<CreatedRow>({
        create,
        surprise,
        testWebhook: async () => ({
          delivery: { delivered: true },
        }),
        onCreated: () => modal?.close(),
        now: () => NOW,
        failureMessage: () => FAILURE,
        t: translate,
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
        onClosed: () => {
          closings += 1;
        },
      });
    },
  });
}

/**
 * A full-screen frame: the page with the nav's Create Winnie button that opens the modal.
 * @param title the page's heading
 * @param create the server's answer
 * @param trigger the nav button's words, in the story's language
 * @param answers the Surprise's draw and reroll, where the story's are not the six and Hades
 * @returns the render function
 */
function frame(title: string, create: Create, trigger = "Create Winnie", answers: Partial<SurpriseAnswers> = {}) {
  return modalFrame(title, {
    label: () => trigger,
    icon: "add",
    variant: "pinned",
  }, harness(create, answers));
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
    // The settings groups, each folded with its summary (#797); Cancel and Create Winnie, then Close last in the tab order.
    const names = within(dialog).getAllByRole("button").map(b => b.textContent?.trim() || b.getAttribute("aria-label"));
    expect(names).toEqual([
      "Or let Winnies surprise you",
      "Game Mode, Standard",
      "Losses, Off",
      "Discord notifications, Not set up",
      "Players, Off",
      "Cancel",
      "Create Winnie",
      "Close",
    ]);
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * Cancels the open dialog and opens it again while its leave plays, as the nav's Create Winnie may while the welcome's
 * dialog is going, then lets every animation end.
 * @param trigger the page's button that opened it
 * @param dialog the open dialog
 */
async function reopenDuringLeave(trigger: HTMLElement, dialog: HTMLElement) {
  closings = 0;
  await userEvent.click(within(dialog).getByRole("button", {
    name: t("ui.modal.cancel"),
  }));
  // Its leave is playing: the dialog is still up, its content going.
  expect(dialog.closest("dialog") ?? dialog).toHaveAttribute("open");
  // The page under the leaving dialog is inert to the pointer: the open comes as the button's own click.
  trigger.click();
  await settled();
}

// Opened again while its leave plays, the dialog stays open and says nothing of having closed: the container would
// otherwise hand the new open's name back while it is still open (#793).
export const ReopenedDuringLeave: Story = {
  name: "13a Create Winnie, opened again while it closes",
  render: frame("Create Winnie", created),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    const dialog = await open(canvasElement);
    await userEvent.type(fieldOf(dialog), NAME);
    // Without a leave (reduced motion) the dialog closes at once and there is nothing to open again.
    await withMotion("full", async () => {
      await reopenDuringLeave(trigger, dialog);

      expect(within(canvasElement).getByRole("dialog", { name: TITLE })).toBeVisible();
      expect(closings).toBe(0);

      await userEvent.keyboard("{Escape}");
      await expectDialogClosed(canvasElement, triggerOf);
      expect(closings).toBe(1);
    });
  },
};

export const ReopenedDuringLeavePhone: Story = {
  name: "13a Create Winnie, opened again while it closes, phone",
  parameters: PHONE,
  render: frame("Create Winnie, on a phone", created),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    const dialog = await open(canvasElement);
    await expectSheet(dialog);
    // Without a leave (reduced motion) the dialog closes at once and there is nothing to open again.
    await withMotion("full", async () => {
      await reopenDuringLeave(trigger, dialog);

      expect(within(canvasElement).getByRole("dialog", { name: TITLE })).toBeVisible();
      expect(closings).toBe(0);
    });
  },
};

// The settings groups (#797): the Winnie settings' groups under the name and Surprise me, in the wide dialog of the
// Winnie settings (#727), each folded whenever the modal opens and saying in one line what a new Winnie gets. Create
// sends them with the name; a group left untouched gives the defaults.
const TRACK_LOSSES = "Track losses";

/** What each folded group says of a new Winnie, in the story's language. */
function NEW_WINNIE() {
  return {
    "workspace.winnieSettings.gameMode.title": t("workspace.winnieSettings.gameMode.standard.name"),
    "workspace.winnieSettings.losses.title": t("workspace.winnieSettings.off"),
    "workspace.winnieSettings.discord.title": t("workspace.winnieSettings.discord.notSetUp"),
    "workspace.winnieSettings.players.title": t("workspace.winnieSettings.off"),
  };
}

/** What the stories' server was sent last, by the settings groups' stories. */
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

export const SettingsGroups: Story = {
  name: "13a Create Winnie, the settings groups",
  render: frame("Create Winnie, the settings groups", recorded),
  async play({ canvasElement }) {
    sent = null;
    let dialog = await open(canvasElement);
    // Its entrance ends first: until then the card is still fading in, and a line in it is not yet visible.
    await settled();

    // The wide dialog of the Winnie settings (#727), every group folded with what a new Winnie gets.
    expect(dialog.querySelector("[data-card]")!.getBoundingClientRect().width).toBe(800);
    expectFolded(dialog, NEW_WINNIE());

    // Untouched, Create sends a new Winnie's defaults.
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
      discord: null,
    });

    // Opened by keyboard, Losses shows Track losses, off; the other groups stay folded.
    dialog = await open(canvasElement);
    await settled();
    const { region: losses, head } = groupOf(dialog, "workspace.winnieSettings.losses.title");
    head.focus();
    await userEvent.keyboard("{Enter}");
    expect(head).toHaveAttribute("aria-expanded", "true");
    let trackLosses = within(losses).getByRole("switch", { name: TRACK_LOSSES });
    expect(document.getElementById(head.getAttribute("aria-controls")!)).toContainElement(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "false");
    expect(trackLosses).toHaveAccessibleDescription(/Every Challenge gets a Loss counter\./);
    expect(groupOf(dialog, "workspace.winnieSettings.discord.title").head).toHaveAttribute("aria-expanded", "false");

    // Switched on and folded, its head says so; Create sends it with the name.
    await userEvent.click(trackLosses);
    expect(trackLosses).toHaveAttribute("aria-checked", "true");
    await userEvent.click(head);
    expect(within(head).getByText(t("workspace.winnieSettings.on"))).toBeVisible();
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

    // Opened again, every group is folded and the settings are a new Winnie's. The frame: Losses open, Track losses on.
    dialog = await open(canvasElement);
    await settled();
    expectFolded(dialog, NEW_WINNIE());
    trackLosses = within(await unfold(dialog, "workspace.winnieSettings.losses.title")).getByRole("switch", { name: TRACK_LOSSES });
    expect(trackLosses).toHaveAttribute("aria-checked", "false");
    await userEvent.click(trackLosses);
    fieldOf(dialog).focus();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The Discord notifications in Create Winnie (#623): before the Winnie exists, a webhook is checked and kept,
// its test message sent along, and Create sends it with its switches.
export const Discord: Story = {
  name: "13a Create Winnie, Discord webhook",
  render: frame("Create Winnie, Discord webhook", recorded),
  async play({ canvasElement }) {
    sent = null;
    let dialog = await open(canvasElement);
    await settled();
    await unfold(dialog, "workspace.winnieSettings.discord.title");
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
    await settled();
    await unfold(dialog, "workspace.winnieSettings.discord.title");
    expect(within(dialog).queryByText(/••••••Xk3Q$/)).toBeNull();
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Webhook URL" }), `${WEBHOOK}{Enter}`);
    await userEvent.click(await within(dialog).findByRole("button", { name: "Send test message" }));
    expect(await within(dialog).findByRole("status")).toHaveTextContent("Test message sent.");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The Players group in Create Winnie (#682, frame 30f): the same as in the Winnie settings, and Create sends the
// switch with the name, so the Winnie starts with a Bench.
export const PlayersOn: Story = {
  name: "13a Create Winnie, Players on",
  render: frame("Create Winnie, Players on", recorded),
  async play({ canvasElement }) {
    sent = null;
    const dialog = await open(canvasElement);
    await settled();
    const group = await unfold(dialog, "workspace.winnieSettings.players.title");
    expect(within(group).getByText(t("workspace.winnieSettings.players.description"))).toBeVisible();
    expect(within(group).getByText(t("workspace.winnieSettings.players.public"))).toBeVisible();
    const players = within(group).getByRole("switch", {
      name: t("workspace.winnieSettings.playersOn.title"),
    });
    expect(players).toHaveAttribute("aria-checked", "false");
    expect(within(group).queryByRole("switch", {
      name: t("workspace.winnieSettings.severalAtOnce.title"),
    })).toBeNull();

    // Switched on, the folded group says so (#797), and Create sends it, with the second switch that follows it (#684).
    await userEvent.click(players);
    expect(players).toHaveAttribute("aria-checked", "true");
    const several = within(group).getByRole("switch", {
      name: t("workspace.winnieSettings.severalAtOnce.title"),
    });
    expect(several).toHaveAttribute("aria-checked", "false");
    await userEvent.click(several);
    const head = groupOf(dialog, "workspace.winnieSettings.players.title").head;
    await userEvent.click(head);
    expect(within(head).getByText(t("workspace.winnieSettings.on"))).toBeVisible();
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
    await settled();
    await unfold(again, "workspace.winnieSettings.players.title");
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
      "Oder lass dich von Winnies überraschen",
      "Spielmodus, Standard",
      "Niederlagen, Aus",
      "Discord-Benachrichtigungen, Nicht eingerichtet",
      "Spieler, Aus",
      "Abbrechen",
      "Winnie erstellen",
      "Schließen",
    ]);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SettingsGroupsGerman: Story = {
  name: "13a Create Winnie, the settings groups, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen, die Einstellungsgruppen", created, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    await settled();
    expectFolded(dialog, {
      "workspace.winnieSettings.gameMode.title": "Standard",
      "workspace.winnieSettings.losses.title": "Aus",
      "workspace.winnieSettings.discord.title": "Nicht eingerichtet",
      "workspace.winnieSettings.players.title": "Aus",
    });
    await unfoldAll(dialog);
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

// On a phone (13a-phone, D36; #674): a sheet docked to the bottom edge, the groups folded and, opened, stacked in its
// scrolling body, and Create Winnie stays the lowest button, nearest the thumb, Cancel above it.
export const SettingsGroupsPhone: Story = {
  name: "13a Create Winnie, the settings groups, phone",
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

    await settled();
    expectFolded(dialog, NEW_WINNIE());
    for (const head of dialog.querySelectorAll("[data-fold-head]"))
      expect(head.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await unfold(dialog, "workspace.winnieSettings.losses.title");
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

// The Game Mode (spec #698, frame 25a): the first group under the name and the Surprise. Standard is picked; Gauntlet opens its
// card under the picker with the Lives and Shared or Per Challenge, and Track losses shows On, out of reach, with why.
// The Lives field refuses what is not 1 to 99 and Create waits until it is fixed; back on Standard, the Gauntlet's
// settings are its defaults again and Track losses shows what the Owner had set.

/**
 * Opens Create Winnie with every settings group open.
 * @param canvasElement the story's canvas
 * @returns the dialog and its Game Mode group
 */
async function openGameMode(canvasElement: HTMLElement) {
  const dialog = await open(canvasElement);
  // The focus lands while the dialog's entrance (R06) still plays: a read before it ends can catch the card at opacity 0.
  await settled();
  await unfoldAll(dialog);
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

    // The arrows pick Gauntlet: its Lives at 1, − out of reach; Shared, a tile with its line (#797); Track losses On and
    // locked.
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
    expect(within(group).getByRole("radio", {
      name: t("workspace.winnieSettings.gameMode.livesAre.shared"),
    })).toHaveAccessibleDescription(t("workspace.winnieSettings.gameMode.livesAre.sharedLine"));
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
    expect(within(group).getByRole("radio", {
      name: t("workspace.winnieSettings.gameMode.livesAre.perChallenge"),
    })).toHaveAccessibleDescription(t("workspace.winnieSettings.gameMode.livesAre.perChallengeLine"));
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

// Surprise me (spec #655, #714; frames 27a–27g): under the name, "Or let Winnies surprise you" opens the hours, the
// quick picks and the Genres; Surprise me draws, and the list's rows reroll and remove; Create sends the list. The
// draw and the reroll are fixtures (`stories/support/surprise-fixtures.ts`).

/** What the stories' server was sent last, with the Surprise's list. */
let sentSurprise: { name: string; surprise: SurpriseChoice | null } | null = null;

/**
 * The server creates the Winnie and the story keeps the name and the Surprise it was sent.
 * @param name the name the form sends
 * @param _settings the Winnie settings, not looked at here
 * @param _discord the Discord notifications, not looked at here
 * @param surprise the Surprise's list
 * @returns the created row
 */
function recordedSurprise(name: string, _settings: WinnieSettings, _discord: DiscordDraft | null, surprise: SurpriseChoice | null): Promise<CreatedRow> {
  sentSurprise = { name, surprise };
  return created(name);
}

/** The Surprise's words, in the story's language. */
const sx = {
  toggle: () => t("workspace.createModal.surprise.toggle"),
  go: () => t("workspace.createModal.surprise.go"),
  rerollAll: () => t("workspace.createModal.surprise.rerollAll"),
  hours: () => t("workspace.createModal.surprise.hoursName"),
  genres: () => t("workspace.createModal.surprise.genres"),
  pick: (key: "halfDay" | "day" | "marathon", hours: number) => `${t(`workspace.createModal.surprise.pick.${key}`)} ${t("workspace.createModal.surprise.unit", { hours })}`,
  reroll: (challenge: string) => t("workspace.createModal.surprise.reroll", { challenge }),
  remove: (challenge: string) => t("workspace.createModal.surprise.remove", { challenge }),
};

/**
 * Opens Create Winnie and its Surprise.
 * @param canvasElement the story's canvas
 * @returns the dialog and the Surprise's panel
 */
async function openSurprise(canvasElement: HTMLElement) {
  const dialog = await open(canvasElement);
  await settled();
  await userEvent.click(within(dialog).getByRole("button", {
    name: sx.toggle(),
  }));
  const panel = within(dialog).getByRole("region", {
    name: sx.toggle(),
  });
  return { dialog, panel };
}

/**
 * The Genres' fold, its header.
 * @param panel the Surprise's panel
 * @returns the header's button
 */
function genresHeader(panel: HTMLElement) {
  return within(panel).getByRole("button", {
    name: new RegExp(`^${sx.genres()} · `),
  });
}

/**
 * Opens the Genres' fold, if it is closed.
 * @param panel the Surprise's panel
 */
async function openGenres(panel: HTMLElement) {
  const header = genresHeader(panel);
  if (header.getAttribute("aria-expanded") !== "true")
    await userEvent.click(header);
}

/**
 * Draws with Surprise me and waits for the list or the notice.
 * @param panel the Surprise's panel
 */
async function surpriseMe(panel: HTMLElement) {
  await userEvent.click(within(panel).getByRole("button", {
    name: sx.go(),
  }));
  await waitFor(() => expect(panel.querySelector("[data-surprise-said]")).not.toBeEmptyDOMElement());
  // The list has risen in.
  await settled();
}

/**
 * What the Surprise's own region says.
 * @param panel the Surprise's panel
 * @returns its text
 */
function said(panel: HTMLElement) {
  return panel.querySelector("[data-surprise-said]")!.textContent!.trim();
}

/**
 * The drawn list's games, in order.
 * @param panel the Surprise's panel
 * @returns the games
 */
function gamesOf(panel: HTMLElement) {
  return within(within(panel).getByRole("list")).getAllByRole("listitem").map(item => item.querySelector("[title]")!.textContent);
}

export const SurpriseClosed: Story = {
  name: "27a Create Winnie, Surprise closed",
  render: frame("Create Winnie, Surprise closed", created),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const disclosure = within(dialog).getByRole("button", {
      name: sx.toggle(),
    });
    // Between the name and the settings groups, closed, with its one line.
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(within(dialog).getByText(t("workspace.createModal.surprise.toggleHelp"))).toBeVisible());
    expect(within(dialog).queryByRole("region", {
      name: sx.toggle(),
    })).toBeNull();
    expect(fieldOf(dialog).compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Opened and closed again by keyboard.
    disclosure.focus();
    await userEvent.keyboard("{Enter}");
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(disclosure.getAttribute("aria-controls")!)).toBeVisible();
    await userEvent.keyboard("{Enter}");
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseOpen: Story = {
  name: "27b Create Winnie, Surprise open, a quick pick and Genres",
  render: frame("Create Winnie, Surprise open", recordedSurprise),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    const field = within(panel).getByRole("spinbutton", {
      name: sx.hours(),
    });
    const fewer = within(panel).getByRole("button", {
      name: t("workspace.createModal.surprise.fewer"),
    });
    const more = within(panel).getByRole("button", {
      name: t("workspace.createModal.surprise.more"),
    });
    const halfDay = within(panel).getByRole("radio", {
      name: sx.pick("halfDay", 6),
    });
    const day = within(panel).getByRole("radio", {
      name: sx.pick("day", 12),
    });

    // It opens at Half a day's 6 h, three quick picks, the gift beside the toggle, the Genres folded on the mix.
    expect(field).toHaveValue("6");
    expect(field).toHaveAttribute("aria-valuetext", t("workspace.createModal.surprise.unit", { hours: 6 }));
    expect(halfDay).toHaveAttribute("aria-checked", "true");
    expect(within(panel).getAllByRole("radio")).toHaveLength(3);
    const gift = ([
      "w500",
      "w500-fill",
      "w600",
      "w700-fill",
    ] as const).map(cut => cutMarkup("redeem", cut));
    expect(gift).toContain(within(dialog).getByRole("button", {
      name: sx.toggle(),
    }).querySelector("svg")!.innerHTML);
    const genres = genresHeader(panel);
    expect(genres).toHaveAttribute("aria-expanded", "false");
    expect(genres).toHaveAccessibleName(`${sx.genres()} · ${t("workspace.createModal.surprise.optional")}`);
    expect(genres).toHaveAccessibleDescription(t("workspace.createModal.surprise.genresMix"));
    expect(within(panel).getByText(t("workspace.createModal.surprise.genresMix"))).toBeVisible();
    expect(within(panel).queryByRole("button", {
      name: t("common.genres.rpg"),
    })).toBeNull();

    // The three picks over one row.
    const [first, second, third] = within(panel).getAllByRole("radio");
    expect(second!.getBoundingClientRect().top).toBe(first!.getBoundingClientRect().top);
    expect(third!.getBoundingClientRect().top).toBe(first!.getBoundingClientRect().top);

    // A quick pick sets the hours; the stepper's buttons, arrows and pages step them, within 6 to 99.
    await userEvent.click(day);
    expect(field).toHaveValue("12");
    await userEvent.click(more);
    expect(field).toHaveValue("13");
    expect(within(panel).getAllByRole("radio").filter(radio => radio.getAttribute("aria-checked") === "true")).toHaveLength(0);
    // With none on, the first pick takes the Tab.
    expect(halfDay).toHaveAttribute("tabindex", "0");
    field.focus();
    await userEvent.keyboard("{PageDown}{PageDown}");
    expect(field).toHaveValue("6");
    expect(fewer).toBeDisabled();
    expect(halfDay).toHaveAttribute("aria-checked", "true");
    // A typed number counts once it is left; one below the bound comes back as the bound.
    await userEvent.clear(field);
    await userEvent.type(field, "0{Enter}");
    expect(field).toHaveValue("6");
    await userEvent.clear(field);
    await userEvent.type(field, "5");
    await userEvent.tab();
    expect(field).toHaveValue("6");
    // Digits only, two at most: a letter or a third digit never lands, typed or pasted.
    await userEvent.clear(field);
    await userEvent.type(field, "a2x4b9");
    expect(field).toHaveValue("24");
    await userEvent.keyboard("{Enter}");
    expect(within(panel).getByRole("radio", {
      name: sx.pick("marathon", 24),
    })).toHaveAttribute("aria-checked", "true");
    await userEvent.clear(field);
    await userEvent.paste("12h");
    expect(field).toHaveValue("");
    await userEvent.paste("123");
    expect(field).toHaveValue("");
    await userEvent.paste("99");
    expect(field).toHaveValue("99");
    await userEvent.paste("9");
    expect(field).toHaveValue("99");
    await userEvent.keyboard("{Enter}");
    expect(more).toBeDisabled();
    await userEvent.keyboard("{ArrowDown}");
    expect(field).toHaveValue("98");
    // A single digit sits in the middle of its well, its unit after it.
    await userEvent.clear(field);
    await userEvent.type(field, "7{Enter}");
    expect(field).toHaveValue("7");
    const well = field.parentElement!.getBoundingClientRect();
    const number = field.getBoundingClientRect();
    const unit = field.nextElementSibling!.getBoundingClientRect();
    expect(Math.abs((number.left - well.left) - (well.right - unit.right))).toBeLessThanOrEqual(1);

    // The Genres open in place, toggle, and their header says how many apply, open or folded.
    await userEvent.click(genres);
    expect(genres).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(genres.getAttribute("aria-controls")!)).toBeVisible();
    for (const genre of ["platformer", "roguelike", "rpg"] as const) {
      await userEvent.click(within(panel).getByRole("button", {
        name: t(`common.genres.${genre}`),
      }));
    }
    expect(within(panel).getByRole("button", {
      name: t("common.genres.rpg"),
    })).toHaveAttribute("aria-pressed", "true");
    expect(within(panel).getByRole("button", {
      name: t("common.genres.action"),
    })).toHaveAttribute("aria-pressed", "false");
    expect(genres).toHaveAccessibleDescription(t("workspace.createModal.surprise.genresChosen", { n: 3 }));
    genres.focus();
    await userEvent.keyboard("{Enter}");
    expect(genres).toHaveAttribute("aria-expanded", "false");
    expect(within(panel).queryByRole("button", {
      name: t("common.genres.rpg"),
    })).toBeNull();
    expect(within(panel).getByText(t("workspace.createModal.surprise.genresChosen", { n: 3 }))).toBeVisible();

    // Before a draw, Create Winnie creates as ever: a name, no Surprise.
    await userEvent.type(fieldOf(dialog), NAME);
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sentSurprise).toEqual({ name: NAME, surprise: null });

    // The frame: A day and three Genres.
    const again = await openSurprise(canvasElement);
    await userEvent.click(within(again.panel).getByRole("radio", {
      name: sx.pick("day", 12),
    }));
    await openGenres(again.panel);
    for (const genre of ["platformer", "roguelike", "rpg"] as const) {
      await userEvent.click(within(again.panel).getByRole("button", {
        name: t(`common.genres.${genre}`),
      }));
    }
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseSix: Story = {
  name: "27c Create Winnie, a Surprise of six, a reroll and a removal",
  render: frame("Create Winnie, a Surprise of six", recordedSurprise, TITLE, {
    reroll: rerolls(HADES, null),
  }),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    await userEvent.click(within(panel).getByRole("radio", {
      name: sx.pick("day", 12),
    }));
    await surpriseMe(panel);

    // The list, headed by what it was drawn for, names each Challenge on its buttons; the name's placeholder is the default.
    const head = within(panel).getByRole("heading", {
      name: t("workspace.createModal.surprise.head", { hours: 12 }),
    });
    expect(within(panel).getByRole("list")).toHaveAccessibleName(head.textContent!.trim());
    expect(gamesOf(panel)).toEqual(SIX.map(entry => entry.game));
    expect(said(panel)).toBe(t("workspace.createModal.surprise.announce.drawn", { hours: 12 }));
    expect(fieldOf(dialog)).toHaveAttribute("placeholder", t("workspace.createModal.surprise.defaultName", { hours: 12 }));
    expect(within(panel).getByRole("button", {
      name: sx.reroll("Tetris Effect: Connected"),
    })).toBeVisible();
    for (const button of within(panel).getAllByRole("button", { name: /^Reroll, |^Remove, |^Neu würfeln, |^Entfernen, / }))
      expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);

    // Changing the hours keeps the list and its heading until Surprise me draws anew.
    await userEvent.click(within(panel).getByRole("radio", {
      name: sx.pick("halfDay", 6),
    }));
    expect(head).toBeVisible();
    expect(gamesOf(panel)).toHaveLength(6);

    // A reroll swaps the Challenge in its place and says so; with nothing else to swap, the row stays and that is said.
    await userEvent.click(within(panel).getByRole("button", {
      name: sx.reroll("Celeste, Every B-side"),
    }));
    await waitFor(() => expect(gamesOf(panel)[2]).toBe("Hades"));
    await waitFor(() => expect(said(panel)).toBe(t("workspace.createModal.surprise.announce.replaced", { challenge: "Hades, 32 Heat" })));
    await userEvent.click(within(panel).getByRole("button", {
      name: sx.reroll("Elden Ring, No hits"),
    }));
    await waitFor(() => expect(said(panel)).toBe(t("workspace.createModal.surprise.announce.nothingToSwap", { challenge: "Elden Ring, No hits" })));
    expect(gamesOf(panel)[0]).toBe("Elden Ring");

    // A removal takes the row out, says so, and the focus goes to the next row's reroll.
    await userEvent.click(within(panel).getByRole("button", {
      name: sx.remove("Elden Ring, No hits"),
    }));
    await waitFor(() => expect(gamesOf(panel)).toHaveLength(5));
    expect(within(panel).getByRole("button", {
      name: sx.reroll(`${SIX[1]!.game}, ${SIX[1]!.winCondition}`),
    })).toHaveFocus();
    await waitFor(() => expect(said(panel)).toBe(t("workspace.createModal.surprise.announce.removed", { challenge: "Elden Ring, No hits" })));

    // Create Winnie, no name typed: the list goes in its order, and the server names it.
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sentSurprise).toEqual({
      name: "",
      surprise: {
        hours: 12,
        winConditionIds: [
          SIX[1]!.id,
          HADES.id,
          SIX[3]!.id,
          SIX[4]!.id,
          SIX[5]!.id,
        ],
      },
    });

    // The frame: six drawn for A day.
    const again = await openSurprise(canvasElement);
    await userEvent.click(within(again.panel).getByRole("radio", {
      name: sx.pick("day", 12),
    }));
    await surpriseMe(again.panel);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The reroll's wait (27c's row 3): the row sinks, its buttons are off and it is busy; its die turns, but under reduced
// motion. The answer pops in with the gold ring, which goes again.
const held = heldReroll(HADES, CUPHEAD);
export const SurpriseRerolling: Story = {
  name: "27c Create Winnie, a Surprise rerolling",
  render: frame("Create Winnie, a Surprise rerolling", created, TITLE, { reroll: held.reroll }),
  async play({ canvasElement }) {
    const { panel } = await openSurprise(canvasElement);
    await surpriseMe(panel);
    const rows = () => [
      ...panel.querySelectorAll<HTMLElement>("[data-surprise-row]"),
    ];
    const reroll = within(panel).getByRole("button", {
      name: sx.reroll("Celeste, Every B-side"),
    });

    await withMotion("full", async () => {
      await settled();
      await userEvent.click(reroll);
      expect(rows()[2]).toHaveAttribute("aria-busy", "true");
      expect(reroll).toBeDisabled();
      expect(within(panel).getByRole("button", {
        name: sx.remove("Celeste, Every B-side"),
      })).toBeDisabled();
      await frames(2);
      expect(reroll.querySelector("svg")!.getAnimations()).not.toHaveLength(0);
      held.answer();
      await waitFor(() => expect(gamesOf(panel)[2]).toBe("Hades"));
      expect(rows()[2]!.getAnimations({ subtree: true })).not.toHaveLength(0);
    });

    // Under reduced motion nothing moves: the row sinks and the die stands still, and the ring shows without fading.
    await withMotion("reduce", async () => {
      const next = within(panel).getByRole("button", {
        name: sx.reroll("Hollow Knight, Pantheon of Hallownest"),
      });
      await userEvent.click(next);
      await frames(2);
      expect(rows()[4]).toHaveAttribute("aria-busy", "true");
      expect(next.querySelector("svg")!.getAnimations()).toHaveLength(0);
      held.answer();
      await waitFor(() => expect(gamesOf(panel)[4]).not.toBe("Hollow Knight"));
      await frames(2);
      expect(rows()[4]!.getAnimations({ subtree: true })).toHaveLength(0);
    });

    // The frame: row 3 rerolling.
    await userEvent.click(within(panel).getByRole("button", {
      name: sx.reroll("Tetris Effect: Connected"),
    }));
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The list rises in and a removed row slides out, but under reduced motion, where the rows simply change.
export const SurpriseMotion: Story = {
  name: "27c Create Winnie, a Surprise's list moving",
  render: frame("Create Winnie, a Surprise's list moving", created),
  async play({ canvasElement }) {
    const { panel } = await openSurprise(canvasElement);
    const items = () => [
      ...within(panel).queryAllByRole("listitem"),
    ];
    await withMotion("full", async () => {
      await settled();
      await userEvent.click(within(panel).getByRole("button", {
        name: sx.go(),
      }));
      await waitFor(() => expect(items()).toHaveLength(6));
      await frames(1);
      expect(items()[0]!.getAnimations()).not.toHaveLength(0);
      await settled();
      await userEvent.click(within(panel).getByRole("button", {
        name: sx.remove("Elden Ring, No hits"),
      }));
      await frames(1);
      expect(items()[0]!.getAnimations()).not.toHaveLength(0);
      await waitFor(() => expect(items()).toHaveLength(5));
    });
    await withMotion("reduce", async () => {
      await userEvent.click(within(panel).getByRole("button", {
        name: sx.go(),
      }));
      await waitFor(() => expect(items()).toHaveLength(6));
      await frames(2);
      expect(panel.getAnimations({ subtree: true })).toHaveLength(0);
      await userEvent.click(within(panel).getByRole("button", {
        name: sx.remove("Elden Ring, No hits"),
      }));
      await waitFor(() => expect(items()).toHaveLength(5));
      expect(panel.getAnimations({ subtree: true })).toHaveLength(0);
    });
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * Checks that the list's header sticks under the modal's header once the body has scrolled to the end, and that
 * Create Winnie stays in reach.
 * @param dialog the open dialog
 * @param panel the Surprise's panel
 */
async function expectStuckHeadAndCreate(dialog: HTMLElement, panel: HTMLElement) {
  const head = within(panel).getByRole("heading", {
    name: t("workspace.createModal.surprise.head", { hours: 24 }),
  });
  const last = within(panel).getAllByRole("listitem").at(-1)!;
  last.scrollIntoView({ block: "end" });
  await frames(2);
  const create = within(dialog).getByRole("button", { name: TITLE });
  const box = create.getBoundingClientRect();
  expect(box.bottom).toBeLessThanOrEqual(document.documentElement.clientHeight);
  expect(box.top).toBeGreaterThanOrEqual(0);
  // The header stays above the last row and in view, with Reroll all.
  const headBox = head.getBoundingClientRect();
  expect(headBox.top).toBeGreaterThanOrEqual(0);
  expect(headBox.bottom).toBeLessThanOrEqual(last.getBoundingClientRect().top);
  expect(within(panel).getByRole("button", {
    name: sx.rerollAll(),
  })).toBeVisible();
}

export const SurpriseFifty: Story = {
  name: "27d Create Winnie, a marathon of fifty",
  render: frame("Create Winnie, a marathon of fifty", recordedSurprise, TITLE, {
    draw: draws(FIFTY),
  }),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    await userEvent.click(within(panel).getByRole("radio", {
      name: sx.pick("marathon", 24),
    }));
    await surpriseMe(panel);
    expect(within(panel).getAllByRole("listitem")).toHaveLength(50);
    await settled();
    await expectStuckHeadAndCreate(dialog, panel);
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sentSurprise!.surprise!.winConditionIds).toHaveLength(50);

    const again = await openSurprise(canvasElement);
    await userEvent.click(within(again.panel).getByRole("radio", {
      name: sx.pick("marathon", 24),
    }));
    await surpriseMe(again.panel);
    await settled();
    await expectStuckHeadAndCreate(again.dialog, again.panel);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseShort: Story = {
  name: "27e Create Winnie, when the Catalog has too little",
  render: frame("Create Winnie, short", recordedSurprise, TITLE, {
    draw: draws(SIX.slice(0, 3), true),
  }),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    await userEvent.click(within(panel).getByRole("radio", {
      name: sx.pick("marathon", 24),
    }));
    await surpriseMe(panel);
    // What it had, and the line that says it is all.
    expect(gamesOf(panel)).toHaveLength(3);
    expect(within(panel).getByText(t("workspace.createModal.surprise.short"))).toBeVisible();
    expect(said(panel)).toContain(t("workspace.createModal.surprise.short"));
    // It still creates.
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sentSurprise!.surprise).toEqual({
      hours: 24,
      winConditionIds: SIX.slice(0, 3).map(entry => entry.id),
    });

    const again = await openSurprise(canvasElement);
    await userEvent.click(within(again.panel).getByRole("radio", {
      name: sx.pick("marathon", 24),
    }));
    await surpriseMe(again.panel);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseNothing: Story = {
  name: "27e Create Winnie, nothing found",
  render: frame("Create Winnie, nothing found", recordedSurprise, TITLE, {
    draw: draws([], true),
  }),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    await openGenres(panel);
    await userEvent.click(within(panel).getByRole("button", {
      name: t("common.genres.rhythm"),
    }));
    await surpriseMe(panel);
    // No list, no header, no Reroll all: the notice in their place.
    expect(within(panel).getByText(t("workspace.createModal.surprise.emptyTitle"))).toBeVisible();
    expect(within(panel).getByText(t("workspace.createModal.surprise.emptyHelp"))).toBeVisible();
    expect(within(panel).queryByRole("list")).toBeNull();
    expect(within(panel).queryByRole("button", {
      name: sx.rerollAll(),
    })).toBeNull();
    expect(fieldOf(dialog)).toHaveAttribute("placeholder", t("workspace.winnieName.placeholder"));
    // Nothing to create from: a name is needed, as ever.
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("workspace.winnieName.empty"));
    expect(sentSurprise).toBeNull();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseGerman: Story = {
  name: "27f Create Winnie, Surprise, auf Deutsch",
  globals: { locale: "de" },
  render: frame("Winnie erstellen, Überraschung", created, DE_TITLE, {
    draw: draws(SIX.slice(0, 4)),
  }),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    await settled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Oder lass dich von Winnies überraschen" }));
    const panel = within(dialog).getByRole("region", { name: "Oder lass dich von Winnies überraschen" });
    expect(within(panel).getAllByRole("radio").map(radio => radio.textContent)).toEqual(["Ein halber Tag6 Std.", "Ein Tag12 Std.", "Ein Marathon24 Std."]);
    await userEvent.click(within(panel).getByRole("radio", { name: "Ein Tag 12 Std." }));
    const genres = within(panel).getByRole("button", { name: "Genres · optional" });
    expect(genres).toHaveAccessibleDescription("Eine bunte Mischung");
    await userEvent.click(genres);
    for (const genre of ["Jump ’n’ Run", "Roguelike", "Rollenspiel"])
      await userEvent.click(within(panel).getByRole("button", { name: genre }));
    expect(genres).toHaveAccessibleDescription("3 gewählt");
    await userEvent.click(within(panel).getByRole("button", { name: "Überrasch mich" }));
    await waitFor(() => expect(within(panel).getByRole("heading", { name: "für etwa 12 Std." })).toBeVisible());
    await settled();
    expect(within(panel).getByRole("button", { name: "Alles neu würfeln" })).toBeVisible();
    expect(within(panel).getByRole("button", { name: "Neu würfeln, Elden Ring, No hits" })).toBeVisible();
    expect(within(dialog).getByRole("textbox", { name: DE_FIELD })).toHaveAttribute("placeholder", "Überraschung · 12 Std.");
    await waitFor(() => expect(said(panel)).toBe("Gezogen für etwa 12 Std."));
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (27a-phone to 27e-phone): the Surprise fits the sheet, the three quick picks over one row, every control
// at least 44px, nothing sideways, and Create Winnie in reach beside fifty.

/**
 * Checks that nothing scrolls sideways and the Surprise's controls are at least 44px tall.
 * @param panel the Surprise's panel
 */
function expectPhoneSurprise(panel: HTMLElement) {
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  expect(panel.scrollWidth, "the Surprise scrolls sideways").toBeLessThanOrEqual(panel.clientWidth);
  for (const control of [
    ...within(panel).getAllByRole("button"),
    ...within(panel).getAllByRole("radio"),
    within(panel).getByRole("spinbutton"),
  ])
    expect(control.getBoundingClientRect().height, control.textContent ?? "").toBeGreaterThanOrEqual(44);
}

export const SurpriseClosedPhone: Story = {
  name: "27a Create Winnie, Surprise closed, phone",
  parameters: PHONE,
  render: frame("Create Winnie, Surprise closed, on a phone", created),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await expectSheet(dialog);
    const disclosure = within(dialog).getByRole("button", {
      name: sx.toggle(),
    });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(within(dialog).getByText(t("workspace.createModal.surprise.toggleHelp"))).toBeVisible());
    // At the sheet's width, and nothing sideways.
    expect(disclosure.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    expectPhoneWidth();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseOpenPhone: Story = {
  name: "27b Create Winnie, Surprise open, phone",
  parameters: PHONE,
  render: frame("Create Winnie, Surprise open, on a phone", created),
  async play({ canvasElement }) {
    const { dialog, panel } = await openSurprise(canvasElement);
    await expectSheet(dialog);
    await userEvent.click(within(panel).getByRole("radio", {
      name: sx.pick("day", 12),
    }));
    await openGenres(panel);
    await userEvent.click(within(panel).getByRole("button", {
      name: t("common.genres.puzzle"),
    }));
    await settled();
    expectPhoneSurprise(panel);
    // The three quick picks over one row, each within it.
    const [halfDay, day, marathon] = within(panel).getAllByRole("radio");
    for (const pick of [day, marathon])
      expect(pick!.getBoundingClientRect().top).toBe(halfDay!.getBoundingClientRect().top);
    for (const pick of [halfDay, day, marathon])
      expect(pick!.scrollWidth, pick!.textContent ?? "").toBeLessThanOrEqual(pick!.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseGermanPhone: Story = {
  name: "27f Create Winnie, Surprise, auf Deutsch, phone",
  parameters: PHONE,
  globals: { locale: "de" },
  render: frame("Winnie erstellen, Überraschung, auf dem Handy", created, DE_TITLE),
  async play({ canvasElement }) {
    const dialog = await openGerman(canvasElement);
    await settled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Oder lass dich von Winnies überraschen" }));
    const panel = within(dialog).getByRole("region", { name: "Oder lass dich von Winnies überraschen" });
    await userEvent.click(within(panel).getByRole("button", { name: "Genres · optional" }));
    await settled();
    expectPhoneSurprise(panel);
    // The longest pick, "Ein halber Tag", fits its third of the row.
    for (const pick of within(panel).getAllByRole("radio"))
      expect(pick.scrollWidth, pick.textContent ?? "").toBeLessThanOrEqual(pick.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseSixPhone: Story = {
  name: "27c Create Winnie, a Surprise of six, phone",
  parameters: PHONE,
  render: frame("Create Winnie, a Surprise of six, on a phone", recordedSurprise),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    await surpriseMe(panel);
    await settled();
    expectPhoneSurprise(panel);
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sentSurprise!.surprise!.winConditionIds).toEqual(SIX.map(entry => entry.id));

    const again = await openSurprise(canvasElement);
    await surpriseMe(again.panel);
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// A reroll on a phone: the row's wait, as 27c's row 3 at desktop, ending while it waits.
const heldPhone = heldReroll(HADES);
export const SurpriseRerollPhone: Story = {
  name: "27c Create Winnie, a Surprise rerolling, phone",
  parameters: PHONE,
  render: frame("Create Winnie, a Surprise rerolling, on a phone", created, TITLE, { reroll: heldPhone.reroll }),
  async play({ canvasElement }) {
    const { panel } = await openSurprise(canvasElement);
    await surpriseMe(panel);
    const reroll = within(panel).getByRole("button", {
      name: sx.reroll("Celeste, Every B-side"),
    });
    await userEvent.click(reroll);
    expect(panel.querySelectorAll("[data-surprise-row]")[2]).toHaveAttribute("aria-busy", "true");
    expect(reroll).toBeDisabled();
    // The answer swaps the row in its place and says so.
    heldPhone.answer();
    await waitFor(() => expect(gamesOf(panel)[2]).toBe("Hades"));
    await waitFor(() => expect(said(panel)).toBe(t("workspace.createModal.surprise.announce.replaced", { challenge: "Hades, 32 Heat" })));
    await settled();
    expectPhoneSurprise(panel);

    // The frame: row 3 rerolling again.
    await userEvent.click(within(panel).getByRole("button", {
      name: sx.reroll("Hades, 32 Heat"),
    }));
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

// A removal on a phone: the row goes, that is said, and at the end of the list the focus goes to the row before.
export const SurpriseRemovalPhone: Story = {
  name: "27c Create Winnie, a Surprise's removal, phone",
  parameters: PHONE,
  render: frame("Create Winnie, a Surprise's removal, on a phone", recordedSurprise),
  async play({ canvasElement }) {
    sentSurprise = null;
    const { dialog, panel } = await openSurprise(canvasElement);
    await surpriseMe(panel);
    const last = SIX.at(-1)!;
    await userEvent.click(within(panel).getByRole("button", {
      name: sx.remove(`${last.game}, ${last.winCondition}`),
    }));
    await waitFor(() => expect(gamesOf(panel)).toHaveLength(5));
    expect(within(panel).getByRole("button", {
      name: sx.reroll(`${SIX[4]!.game}, ${SIX[4]!.winCondition}`),
    })).toHaveFocus();
    await waitFor(() => expect(said(panel)).toBe(t("workspace.createModal.surprise.announce.removed", { challenge: `${last.game}, ${last.winCondition}` })));
    await settled();
    expectPhoneSurprise(panel);
    // Create Winnie sends the five left.
    await userEvent.click(within(dialog).getByRole("button", { name: TITLE }));
    await expectDialogClosed(canvasElement, triggerOf);
    expect(sentSurprise!.surprise!.winConditionIds).toEqual(SIX.slice(0, 5).map(entry => entry.id));

    // The frame: a row removed.
    const again = await openSurprise(canvasElement);
    await surpriseMe(again.panel);
    await userEvent.click(within(again.panel).getByRole("button", {
      name: sx.remove("Celeste, Every B-side"),
    }));
    await waitFor(() => expect(gamesOf(again.panel)).toHaveLength(5));
    await settled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseFiftyPhone: Story = {
  name: "27d Create Winnie, a marathon of fifty, phone",
  parameters: PHONE,
  render: frame("Create Winnie, a marathon of fifty, on a phone", created, TITLE, {
    draw: draws(FIFTY),
  }),
  async play({ canvasElement }) {
    const { dialog, panel } = await openSurprise(canvasElement);
    await userEvent.click(within(panel).getByRole("radio", {
      name: sx.pick("marathon", 24),
    }));
    await surpriseMe(panel);
    await settled();
    expectPhoneSurprise(panel);
    await expectStuckHeadAndCreate(dialog, panel);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseShortPhone: Story = {
  name: "27e Create Winnie, when the Catalog has too little, phone",
  parameters: PHONE,
  render: frame("Create Winnie, short, on a phone", created, TITLE, {
    draw: draws(SIX.slice(0, 3), true),
  }),
  async play({ canvasElement }) {
    const { panel } = await openSurprise(canvasElement);
    await surpriseMe(panel);
    expect(within(panel).getByText(t("workspace.createModal.surprise.short"))).toBeVisible();
    await settled();
    expectPhoneSurprise(panel);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SurpriseNothingPhone: Story = {
  name: "27e Create Winnie, nothing found, phone",
  parameters: PHONE,
  render: frame("Create Winnie, nothing found, on a phone", created, TITLE, {
    draw: draws([], true),
  }),
  async play({ canvasElement }) {
    const { panel } = await openSurprise(canvasElement);
    await surpriseMe(panel);
    expect(within(panel).getByText(t("workspace.createModal.surprise.emptyTitle"))).toBeVisible();
    expect(within(panel).getByText(t("workspace.createModal.surprise.emptyHelp"))).toBeVisible();
    expect(within(panel).queryByRole("list")).toBeNull();
    await settled();
    expectPhoneSurprise(panel);
    await parkPointer();
    await finish(canvasElement);
  },
};
