import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { MadeCopy } from "../../app/utils/play-myself-prompt";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import { i18n } from "../../.storybook/i18n";
import SharedPlayMyselfPrompt from "../../app/components/shared/play-myself-prompt.vue";
import UiButton from "../../app/components/ui/button.vue";
import { duplicateDialog } from "../../app/utils/duplicate-winnie";
import { finish, openNameDialog, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { headingCss } from "../support/html";
import { withMotionSurface } from "../support/motion-surface";
import { expectHoldLine, expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { CURRENT_WINNIE } from "../support/shell-fixtures";
import { t } from "../support/words";

// The Duplicate dialog (#508): Play this myself!'s Copy dialog in its Workspace form, opened as the Winnie's menu and
// "Run it again" open it. The dialog is the product's (`duplicateDialog`); its request is a fixture. A small harness plays
// the container `WorkspaceDuplicateModal`: the trigger opens it, a made Copy closes it.

const NAME = CURRENT_WINNIE.name;
const TRIGGER = "Duplicate Winnie";
const TITLE = "Duplicate Winnie";
/** The confirm's name: it is held for one second (#509). */
const CONFIRM = "Duplicate, hold to confirm";

/** The Winnie as the dialog reads it: a Briefing, and eight Challenges, one Pinned, two with a Counter, two with a note. */
const SOURCE = {
  // A Copy carries the Briefing (#740)
  briefing: "Download everything first.",
  challenges: [
    { pinned: true, target: 0, note: "Pantheon 5 counts." },
    { pinned: false, target: 120, note: null },
    { pinned: false, target: 0, note: "Pantheon 5 counts." },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 19, note: null },
  ],
};

/** The stories' clock: the Winnie Quota's wait is worded against it. */
const NOW = Date.parse("2026-12-04T12:00:00Z");

/** What `$fetch` throws for the Winnie Quota's refusal: the oldest of today's ten turns 24 hours old in 3 h 12 min. */
const WINNIE_QUOTA = Object.assign(new Error("429"), {
  name: "FetchError",
  statusCode: 429,
  data: {
    statusCode: 429,
    data: {
      code: "winnie-quota",
      limit: 10,
      left: 0,
      retryAt: new Date(NOW + (3 * 60 + 12) * 60_000).toISOString(),
    },
  },
});

/**
 * What `$fetch` throws for the Challenge Quota's refusal of the eight Challenges: five of today's 200 left, and the whole
 * Copy fits in 3 h 12 min (#550).
 */
const CHALLENGE_QUOTA = Object.assign(new Error("429"), {
  name: "FetchError",
  statusCode: 429,
  data: {
    statusCode: 429,
    data: {
      code: "challenge-quota",
      limit: 200,
      left: 5,
      asked: 8,
      retryAt: new Date(NOW + (3 * 60 + 12) * 60_000).toISOString(),
    },
  },
});

/** What the harness hands out: the dialog's `open`, and the Copies it made. */
interface HarnessApi { open: () => void; made: () => string[] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "DuplicateWinnieHarness",
  props: {
    copy: { type: Function as unknown as () => (name: string) => Promise<MadeCopy>, required: true },
  },
  setup(props, { expose }) {
    const modal = ref<{ open: () => void; close: () => void } | null>(null);
    const made = ref<string[]>([]);
    const dialog = duplicateDialog({
      t: i18n.global.t,
      copy: name => props.copy(name),
      now: () => NOW,
      made: (copy) => {
        made.value.push(copy.name);
        modal.value?.close();
      },
      failureMessage: () => "Something went wrong. Please try again.",
    });
    expose({
      open: () => {
        dialog.start({ name: NAME, challengeCount: SOURCE.challenges.length });
        modal.value?.open();
      },
      made: () => made.value,
    });
    return () => h(SharedPlayMyselfPrompt, {
      ref: modal,
      kind: "duplicate",
      prompt: dialog,
      winnieName: NAME,
      source: SOURCE,
    });
  },
});

/**
 * The frame: the Workspace's place for the Winnie (its name on a panel, and the button that opens the dialog) behind the
 * dialog's scrim.
 * @param copy the server's answer
 * @returns the page
 */
function frame(copy: (name: string) => Promise<MadeCopy>) {
  return h("main", {
    style: "min-height:100vh;display:flex;flex-direction:column;align-items:stretch;gap:16px;padding:24px",
  }, [
    h("div", {
      style: "display:flex;align-items:center;justify-content:space-between;gap:16px;padding:24px 28px;"
        + "background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, NAME),
      h(UiButton, {
        onClick: () => current?.open(),
      }, () => TRIGGER),
    ]),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      copy,
    }),
  ]);
}

const meta = {
  title: "Shell/Duplicate Winnie",
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;
const fieldOf = (dialog: HTMLElement) => within(dialog).getByRole("textbox", { name: "Name your copy" });

/**
 * Opens the dialog with the trigger and waits for the focus in the field.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
function open(canvasElement: HTMLElement) {
  return openNameDialog(canvasElement, within(canvasElement).getByRole("button", { name: TRIGGER }), TITLE, "Name your copy");
}

export const Dialog: Story = {
  name: "Duplicate dialog",
  render: () => () => frame(async name => ({ id: "winnie-copy", name, challengeCount: 8 })),
  async play({ canvasElement }) {
    let dialog = await open(canvasElement);
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
    expect(fieldOf(dialog)).toHaveValue(`${NAME} (copy)`);
    expect(within(dialog).getByRole("region", { name: "Comes with you" })).toHaveTextContent(/8 Challenges.*1 Pin.*2 counter targets.*2 notes.*Notes come along too.*Briefing.*The Briefing comes along./);
    expect(within(dialog).queryByText("The original never changes.")).toBeNull();
    expect(within(dialog).getByRole("button", { name: CONFIRM })).toBeEnabled();

    // Esc closes it with nothing made, and the focus is back on what opened it.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(within(canvasElement).getByRole("button", { name: TRIGGER })).toHaveFocus();
    expect(current?.made()).toEqual([]);

    // A typed name makes the Copy, and the dialog closes.
    dialog = await open(canvasElement);
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });

    // Enter in the field only moves the focus to the confirm (#509), and a click on it makes nothing but the hint.
    await userEvent.keyboard("{Enter}");
    expect(confirm).toHaveFocus();
    await userEvent.click(confirm);
    expect(await within(dialog).findByText("Hold to confirm")).toBeInTheDocument();
    expect(current?.made()).toEqual([]);

    // A hold doesn't start on an empty name, and the field says why.
    await userEvent.clear(fieldOf(dialog));
    await userEvent.click(confirm);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Give your copy a name.");
    expect(current?.made()).toEqual([]);

    // A typed name held makes the Copy, and the dialog closes.
    await userEvent.type(fieldOf(dialog), "Rematch");
    await holdButton(confirm);
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(current?.made()).toEqual(["Rematch"]);

    // The picture is of the open dialog.
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const WinnieQuota: Story = {
  name: "Duplicate dialog, the Winnie Quota refuses",
  render: () => () => frame(async () => {
    throw WINNIE_QUOTA;
  }),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent(
      `That’s 10 for today. Couldn’t duplicate ${NAME}, so nothing was copied. You can create 10 Winnies per day. Try again in 3 h 12 min.`,
    ));
    expect(within(dialog).queryByRole("link", { name: "Go to My Winnies" })).toBeNull();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Got it" })).toHaveFocus());
    expect(current?.made()).toEqual([]);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const ChallengeQuota: Story = {
  name: "Duplicate dialog, the Challenge Quota refuses",
  render: () => () => frame(async () => {
    throw CHALLENGE_QUOTA;
  }),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent(
      `Not enough Challenges left today. Couldn’t duplicate ${NAME}, so nothing was copied. It has 8 Challenges, and you have 5 of today’s 200 left. Try again in 3 h 12 min.`,
    ));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Got it" })).toHaveFocus());
    expect(current?.made()).toEqual([]);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const ChallengeQuotaGerman: Story = {
  name: "Duplicate dialog, the Challenge Quota refuses, auf Deutsch",
  globals: { locale: "de" },
  render: () => () => frame(async () => {
    throw CHALLENGE_QUOTA;
  }),
  async play({ canvasElement }) {
    const dialog = await openNameDialog(canvasElement, within(canvasElement).getByRole("button", { name: TRIGGER }), "Winnie duplizieren", "Benenne deine Kopie");
    await holdButton(within(dialog).getByRole("button", { name: /^Duplizieren/ }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent(
      `Heute nicht mehr genug Challenges übrig. ${NAME} ließ sich nicht duplizieren, also wurde nichts kopiert. Sie hat 8 Challenges, und du hast heute noch 5 von 200 übrig. Versuch es in 3 Std. 12 Min. nochmal.`,
    ));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Alles klar" })).toHaveFocus());
    expect(current?.made()).toEqual([]);
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (20b-phone, D36, D44; #674): the Copy dialog is a sheet docked to the bottom edge, its body scrolling, Cancel
// over the held Duplicate at full width, and the hold line under it.
export const DialogPhone: Story = {
  name: "20b Duplicate dialog, phone",
  parameters: PHONE,
  render: () => () => frame(async name => ({ id: "winnie-copy", name, challengeCount: 8 })),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    expectStackedActions(card, [
      within(dialog).getByRole("button", {
        name: t("ui.modal.cancel"),
      }),
      confirm,
    ]);
    expectHoldLine(dialog, confirm);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);

    await userEvent.clear(fieldOf(dialog));
    await userEvent.type(fieldOf(dialog), "Rematch");
    await holdButton(confirm);
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(current?.made()).toEqual(["Rematch"]);

    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};
