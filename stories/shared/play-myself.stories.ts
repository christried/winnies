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
// Signed out (#492), frames 04c, 04d and 04e: the sign-in the prompt offers, its redirecting state, and the form the
// Viewer finds once back, with the chip that names them.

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
function hanging(): Promise<never> {
  return new Promise(() => {});
}

/** The Viewer of the signed-in stories, by their own display name. */
const VIEWER = "beanbag";

/** How a story's Viewer stands with the sign-in. */
interface Viewer {
  /** The Viewer's display name; signed out without one. */
  name?: string;
  /** The Viewer is just back from the sign-in the prompt sent them to (04e). */
  back?: boolean;
  /** The sign-in's start: the browser never leaves a story, so it stays on its way. */
  signIn?: () => Promise<boolean>;
}

/** What the story's prompt hands out. */
interface PromptApi { open: () => void }

/**
 * The page: the Shared View's header with the button, and the prompt the button opens, as the page's container wires it.
 * @param copy the server's answer
 * @param viewer who looks at the page: signed in as `VIEWER` unless the story says otherwise
 * @returns the render function
 */
function frame(copy: (name: string) => Promise<MadeCopy>, viewer: Viewer = { name: VIEWER }) {
  return () => defineComponent({
    name: "PlayMyselfHarness",
    setup() {
      let modal: PromptApi | null = null;
      const prompt = playMyselfPrompt({
        copy,
        failureMessage: () => "(a failure no story reaches)",
        signedIn: () => !!viewer.name,
        signIn: viewer.signIn ?? hanging,
        signInFailedMessage: "Couldn’t sign you in with Discord.",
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
            prompt.start(NAME, viewer.back);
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
          viewerName: viewer.name,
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

/**
 * Opens the signed-out prompt with the header's button and waits for the focus on its sign-in.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
async function openSignedOut(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getAllByRole("button", { name: PLAY }).find(b => b.checkVisibility())!);
  const dialog = await within(canvasElement).findByRole("dialog", { name: PLAY });
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Sign in with Discord" })).toHaveFocus());
  return dialog;
}

export const SignedOut: Story = {
  name: "04c Play this myself!, signed out",
  render: frame(copied, {}),
  async play({ canvasElement }) {
    const dialog = await openSignedOut(canvasElement);
    await settled();
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
    expect(dialog).toHaveTextContent("Copies live in your own account, so sign in first. It takes a few seconds and you land right back on this prompt.");
    expect(within(within(dialog).getByRole("list", { name: "What happens next" })).getAllByRole("listitem").map(item => item.textContent))
      .toEqual(["1Sign in with Discord", "2Land back here", "3Name your copy"]);
    expect(within(dialog).getByText("Just watching? You never need an account for that.")).toBeVisible();
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Redirecting: Story = {
  name: "04d Play this myself!, redirecting to Discord",
  render: frame(copied, {}),
  async play({ canvasElement }) {
    const dialog = await openSignedOut(canvasElement);
    await userEvent.keyboard("{Enter}");
    const busy = await within(dialog).findByRole("button", { name: "Redirecting to Discord…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy).toHaveFocus();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(dialog).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SignInNotStarted: Story = {
  name: "04c Play this myself!, a sign-in that could not start gives the button back",
  render: frame(copied, {
    signIn: async () => false,
  }),
  async play({ canvasElement }) {
    const dialog = await openSignedOut(canvasElement);
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn’t sign you in with Discord.");
    expect(within(dialog).getByRole("button", { name: "Sign in with Discord" })).not.toHaveAttribute("aria-busy");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeEnabled();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const BackFromSignIn: Story = {
  name: "04e Play this myself!, back from sign-in",
  render: frame(copied, { name: VIEWER, back: true }),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    await settled();
    expect(within(dialog).getByRole("status")).toHaveTextContent(`Signed in as ${VIEWER}. Picking up where you left off.`);
    expect(fieldOf(dialog)).toHaveValue(NAME);
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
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
