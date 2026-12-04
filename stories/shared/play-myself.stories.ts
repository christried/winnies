import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { MadeCopy } from "../../app/utils/play-myself-prompt";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h } from "vue";
import SharedPlayMyselfPrompt from "../../app/components/shared/play-myself-prompt.vue";
import SharedHeader from "../../app/components/shared/shared-header.vue";
import { playMyselfPrompt } from "../../app/utils/play-myself-prompt";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { sharedPage } from "../support/shared-frame";
import { CURRENT_WINNIE, SHARE_URL } from "../support/shell-fixtures";

// Play this myself! signed in (#489), frames 04b, 04f, 04g and 04h: the header's button opens the prompt over the Shared
// View, each story ending in its frame's state, reached the way a Viewer reaches it. The prompt is the product's
// (`playMyselfPrompt`); its request is a fixture.

const NAME = CURRENT_WINNIE.name;
const LONG_NAME = `${NAME}: the rematch edition`;
const PLAY = "Play this myself!";

/** The snapshot's Challenges as the prompt reads them: eight, one Pinned, three with a Counter. */
const SOURCE = {
  challenges: [
    { pinned: true, target: 0 },
    { pinned: false, target: 120 },
    { pinned: false, target: 19 },
    { pinned: false, target: 0 },
    { pinned: false, target: 0 },
    { pinned: false, target: 0 },
    { pinned: false, target: 0 },
    { pinned: false, target: 150 },
  ],
};

/**
 * The server makes the Copy.
 * @param name the name the prompt sends
 * @returns the Copy
 */
async function copied(name: string): Promise<MadeCopy> {
  return { id: "winnie-copy", name, challengeCount: SOURCE.challenges.length };
}

/**
 * The server never answers: the prompt stays locked.
 * @returns a promise that never settles
 */
function hanging(): Promise<MadeCopy> {
  return new Promise(() => {});
}

/** The stories' clock: the Winnie Quota's wait is worded against it. */
const NOW = Date.parse("2026-12-04T12:00:00Z");

/**
 * What `$fetch` throws for an answer: its status and the body's `data`.
 * @param statusCode the status
 * @param data the body's `data`
 * @returns the thrown value
 */
function answered(statusCode: number, data?: unknown) {
  return Object.assign(new Error(`${statusCode}`), {
    name: "FetchError",
    statusCode,
    data: { statusCode, data },
  });
}

/**
 * The server refuses the Copy, or the request fails, as `$fetch` throws it.
 * @param thrown what `$fetch` throws
 * @returns the request
 */
function failing(thrown: unknown) {
  return async (): Promise<MadeCopy> => {
    throw thrown;
  };
}

/** The Winnie Quota's refusal: the oldest of today's ten Winnies turns 24 hours old in 3 h 12 min. */
const WINNIE_QUOTA = answered(429, {
  message: "You can create 10 Winnies per day.",
  reason: "winnie-quota",
  limit: 10,
  left: 0,
  retryAt: new Date(NOW + (3 * 60 + 12) * 60_000).toISOString(),
});

/** The Challenge Quota's refusal: two of today's 200 left, for eight. */
const CHALLENGE_QUOTA = answered(429, {
  message: "You can add 200 Challenges per day.",
  reason: "challenge-quota",
  limit: 200,
  left: 2,
  retryAt: new Date(NOW + 60 * 60_000).toISOString(),
});

/** What the story's prompt hands out. */
interface PromptApi { open: () => void }

/**
 * The page: the Shared View's header with the button, and the prompt the button opens, as the page's container wires it.
 * @param copy the server's answer
 * @returns the render function
 */
function frame(copy: (name: string) => Promise<MadeCopy>) {
  return () => defineComponent({
    name: "PlayMyselfHarness",
    setup() {
      let modal: PromptApi | null = null;
      const prompt = playMyselfPrompt({
        copy,
        // The story clock's noon, against the refusals' `retryAt`
        now: () => NOW,
        challengeCount: () => SOURCE.challenges.length,
      });
      return () => sharedPage(() => [
        h(SharedHeader, {
          themePreference: "system",
          systemTheme: "light",
          reduceMotion: false,
          deviceReducesMotion: false,
          shareUrl: SHARE_URL,
          playable: true,
          onPlay: () => {
            prompt.start(NAME);
            modal?.open();
          },
        }),
        h(SharedPlayMyselfPrompt, {
          ref: (instance: unknown) => {
            modal = instance as PromptApi | null;
          },
          prompt,
          winnieName: NAME,
          source: SOURCE,
        }),
      ]);
    },
  });
}

const meta = {
  title: "Shared/Play this myself!",
  globals: { dialect: "broadcast" },
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const fieldOf = (dialog: HTMLElement) => within(dialog).getByRole("textbox", { name: "Name your copy" });

/**
 * Opens the prompt with the header's button and waits for the focus in the field.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getAllByRole("button", { name: PLAY }).find(b => b.checkVisibility())!);
  const dialog = await within(canvasElement).findByRole("dialog", { name: PLAY });
  await waitFor(() => expect(fieldOf(dialog)).toHaveFocus());
  return dialog;
}

export const Prompt: Story = {
  name: "04b Play this myself!, signed in",
  render: frame(copied),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await settled();
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
    expect(fieldOf(dialog)).toHaveValue(NAME);
    expect(within(dialog).getByText(`${NAME.length} / 30`)).toBeVisible();
    expect(within(dialog).getByRole("region", { name: "Comes with you" })).toHaveTextContent(/8 Challenges.*1 Pin.*3 counter targets/);
    expect(within(dialog).getByText("The original never changes.")).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const NameTooLong: Story = {
  name: "04f Play this myself!, name too long",
  render: frame(copied),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await userEvent.clear(fieldOf(dialog));
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Give your copy a name.");

    await userEvent.type(fieldOf(dialog), LONG_NAME);
    expect(within(dialog).getByText(`${LONG_NAME.length} / 30`)).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Make my copy" }));
    await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent(`Keep it to 30 characters. This one has ${LONG_NAME.length}.`));
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Copying: Story = {
  name: "04g Play this myself!, copying",
  render: frame(hanging),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await userEvent.keyboard("{Enter}");
    const busy = await within(dialog).findByRole("button", { name: "Copying…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(dialog).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Ready: Story = {
  name: "04h Play this myself!, copy ready",
  render: frame(copied),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await userEvent.keyboard("{Enter}");
    const ready = await within(canvasElement).findByRole("dialog", { name: "It’s yours. Go win." });
    expect(ready).toHaveTextContent(`Copied from “${NAME}”`);
    expect(ready).toHaveTextContent("It’s in your Workspace with 8 Challenges in the same order.");
    await waitFor(() => expect(within(ready).getByRole("link", { name: "Open my Winnie" })).toHaveFocus());
    expect(dialog).toBe(ready);
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * Opens the prompt and presses Make my copy.
 * @param canvasElement the story's canvas
 */
async function makeCopy(canvasElement: HTMLElement) {
  const dialog = await open(canvasElement);
  await userEvent.click(within(dialog).getByRole("button", { name: "Make my copy" }));
}

export const WinnieQuota: Story = {
  name: "04i Play this myself!, the Winnie Quota",
  render: frame(failing(WINNIE_QUOTA)),
  async play({ canvasElement }) {
    await makeCopy(canvasElement);
    const refused = await within(canvasElement).findByRole("dialog", { name: "That’s 10 for today" });
    expect(refused).toHaveTextContent("You can create 10 Winnies per day.Try again in 3 h 12 min.");
    expect(within(refused).getByRole("status")).toHaveTextContent("That’s 10 for today. You can create 10 Winnies per day. Try again in 3 h 12 min.");
    expect(within(refused).getByRole("link", { name: "Go to my Workspace" })).toHaveAttribute("target", "_blank");
    await waitFor(() => expect(within(refused).getByRole("button", { name: "Keep watching" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  },
};

export const ChallengeQuota: Story = {
  name: "04i Play this myself!, the Challenge Quota",
  render: frame(failing(CHALLENGE_QUOTA)),
  async play({ canvasElement }) {
    await makeCopy(canvasElement);
    const refused = await within(canvasElement).findByRole("dialog", { name: "Not enough Challenges left today" });
    expect(refused).toHaveTextContent("You can add 200 Challenges per day.It has 8 Challenges, and you have 2 of today’s 200 left.");
    await waitFor(() => expect(within(refused).getByRole("button", { name: "Keep watching" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Gone: Story = {
  name: "Play this myself!, the Winnie is gone",
  render: frame(failing(answered(404))),
  async play({ canvasElement }) {
    await makeCopy(canvasElement);
    const dialog = within(canvasElement).getByRole("dialog", { name: PLAY });
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("That Winnie no longer exists, so nothing was copied."));
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Keep watching" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Emptied: Story = {
  name: "Play this myself!, the Winnie has no Challenges left",
  render: frame(failing(answered(409, { reason: "no-challenges" }))),
  async play({ canvasElement }) {
    await makeCopy(canvasElement);
    const dialog = within(canvasElement).getByRole("dialog", { name: PLAY });
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("That Winnie has no Challenges left to copy, so nothing was copied."));
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Failed: Story = {
  name: "Play this myself!, a failed request",
  render: frame(failing(answered(500))),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await userEvent.clear(fieldOf(dialog));
    await userEvent.type(fieldOf(dialog), "My rematch");
    await userEvent.click(within(dialog).getByRole("button", { name: "Make my copy" }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("Something went wrong on our side, so nothing was copied. Please try again."));
    expect(fieldOf(dialog)).toHaveValue("My rematch");
    expect(within(dialog).getByRole("button", { name: "Try again" })).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};
