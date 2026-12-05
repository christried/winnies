import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import LandingFinalCall from "../../app/components/landing/landing-final-call.vue";
import LandingGoingLive from "../../app/components/landing/landing-going-live.vue";
import LandingHowItWorks from "../../app/components/landing/landing-how-it-works.vue";
import { finish } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";

// The Landing's three sections of plain content (#461, spec #456, frame 19a): How it works, Made for going live and the
// final call. Each is a frame of its own here, the way `components/landing/landing-page.vue` lays it out in the Showcase
// layout's 1440px column. Showcase whatever the toolbar's Dialect says, in its light and dark.

const meta = {
  title: "Landing/Sections",
  tags: ["frame:showcase"],
  decorators: [withMotionSurface],
  globals: { dialect: "showcase" },
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onSignIn: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
const signInSpy = (args: unknown) => (args as { onSignIn: Spy }).onSignIn;

/**
 * Lays a section out as the page does: the Showcase layout's column, the section in `main`.
 * @param section the section's component
 * @param props its props
 * @returns the render function
 */
function inMain(section: typeof LandingHowItWorks | typeof LandingGoingLive | typeof LandingFinalCall, props: Record<string, unknown> = {}) {
  return () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("main", [
      h(section, props),
    ]),
  ]);
}

// What no copy of the Landing says (#187, #189, #191, spec #456): free, beta, soon, the daily cap, 50 Challenges, a demo.
const BANNED = /twitch|\bfree\b|\bbeta\b|\bsoon\b|desktop only|a day\b|up to \d+|\b50 Challenges|\bidle\b|\bnini\b/i;

export const HowItWorks: Story = {
  render: () => inMain(LandingHowItWorks)(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", { level: 2, name: "Two words. That’s the whole manual." })).toBeVisible();
    expect(canvas.getByText(/A Winnie is the run\. A Challenge is one game in it\./)).toBeVisible();

    // A Challenge: its own card, with a Counter and a Won toggle that work, and the legend of the picture.
    const challenge = within(canvas.getByRole("article", { name: "A Challenge" }));
    expect(challenge.getByRole("heading", { level: 3, name: "A Challenge" })).toBeVisible();
    const legend = within(challenge.getByRole("list", { name: "Parts of a Challenge" }));
    expect(legend.getAllByRole("listitem").map(item => item.textContent)).toEqual([
      expect.stringContaining("Game"),
      expect.stringContaining("Win Condition"),
      expect.stringContaining("Counter"),
      expect.stringContaining("Challenge Timer"),
      expect.stringContaining("Won toggle"),
    ]);

    const count = challenge.getByRole("textbox", { name: "All stars count" });
    expect(count).toHaveValue("87");
    await userEvent.click(challenge.getByRole("button", { name: "Increase All stars" }));
    expect(count).toHaveValue("88");
    await userEvent.click(challenge.getByRole("button", { name: "Decrease All stars" }));
    expect(count).toHaveValue("87");

    const win = challenge.getByRole("switch", { name: "Mark Won, Super Mario 64" });
    expect(win).toHaveAttribute("aria-checked", "false");
    await userEvent.click(win);
    const undo = challenge.getByRole("switch", { name: "Won · undo, Super Mario 64" });
    expect(undo).toHaveAttribute("aria-checked", "true");
    // As in the Workspace: winning fills the Counter, and un-winning sets it one below its Target, as the tooltip says
    expect(count).toHaveValue("120");
    await userEvent.click(undo);
    expect(challenge.getByRole("switch", { name: "Mark Won, Super Mario 64" })).toHaveAttribute("aria-checked", "false");
    expect(count).toHaveValue("119");

    // A Winnie: the glossary's words, no cap on the list.
    const winnie = within(canvas.getByRole("article", { name: "A Winnie" }));
    expect(winnie.getByRole("heading", { level: 3, name: "A Winnie" })).toBeVisible();
    expect(winnie.getByText(/A named list of Challenges with one Total Timer ticking over all of it\./)).toBeVisible();
    const parts = within(winnie.getByRole("list", { name: "Parts of a Winnie" }));
    expect(parts.getAllByRole("listitem")).toHaveLength(4);

    expect(canvas.getByText("Challenges get Won")).toBeVisible();
    expect(canvas.getByText("Winnies get Complete")).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    await finish(canvasElement);
  },
};

export const GoingLive: Story = {
  render: () => inMain(LandingGoingLive)(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", { level: 2, name: "Made for going live" })).toBeVisible();
    expect(canvas.getByText("Two links. One for chat, one for OBS. Both update on their own while you play.")).toBeVisible();

    const sharedView = within(canvas.getByRole("article", { name: "Shared View for chat" }));
    expect(sharedView.getByRole("heading", { level: 3, name: "Shared View for chat" })).toBeVisible();
    expect(sharedView.getByText("Read-only. Refreshes itself. Nobody has to mash F5.")).toBeVisible();
    // The page's one made-up Share Link (#191, spec #456): the address the example run shows too.
    expect(sharedView.getByText("winnies.christried.me/shared/4b1d7e52-9c3a…", { exact: true })).toBeVisible();
    // The still is a part that speaks Broadcast (`<DialectPart>`): it has a particle layer of its own.
    expect(canvasElement.querySelector("[data-dialect=\"broadcast\"] [data-part-layer]")).not.toBeNull();

    const overlay = within(canvas.getByRole("article", { name: "Overlay for OBS" }));
    expect(overlay.getByRole("heading", { level: 3, name: "Overlay for OBS" })).toBeVisible();
    const steps = overlay.getAllByRole("listitem").slice(0, 3);
    expect(steps.map(step => step.textContent)).toEqual([
      expect.stringContaining("Copy your Overlay link"),
      expect.stringContaining("Add a Browser Source"),
      expect.stringContaining("Go live"),
    ]);
    expect(overlay.getByText("It lives in the Share menu of every Winnie.")).toBeVisible();
    expect(overlay.getByText(/set it to 1920 × 1080/)).toBeVisible();
    for (const feature of [
      "Transparent",
      "5 Challenges per page",
      "Live Total Timer",
      "Complete celebration",
    ])
      expect(overlay.getByText(feature)).toBeVisible();

    // Nothing to copy and nothing to press (#191): no link field, no Copy button, no control at all.
    expect(canvas.queryAllByRole("button")).toHaveLength(0);
    expect(canvas.queryAllByRole("switch")).toHaveLength(0);
    expect(canvas.queryAllByRole("textbox")).toHaveLength(0);
    expect(canvas.queryAllByRole("link")).toHaveLength(0);
    expect(canvasElement.textContent).not.toMatch(/\bcopy\b(?! your Overlay link)|copied/i);
    expect(canvasElement.textContent).not.toMatch(BANNED);

    await finish(canvasElement);
  },
};

export const FinalCall: Story = {
  render: args => inMain(LandingFinalCall, {
    signingIn: false,
    onSignIn: signInSpy(args),
  }),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", { level: 2, name: "Your first Winnie is 30 seconds away" })).toBeVisible();
    expect(canvas.getByText(/^Sign in, name it, add a game, press start\./)).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    await userEvent.click(canvas.getByRole("button", { name: "Sign in with Discord" }));
    expect(signInSpy(args)).toHaveBeenCalledTimes(1);

    await finish(canvasElement);
  },
};

export const FinalCallRedirecting: Story = {
  render: args => inMain(LandingFinalCall, {
    signingIn: true,
    onSignIn: signInSpy(args),
  }),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);

    const button = canvas.getByRole("button", { name: "Redirecting to Discord…" });
    expect(button).toHaveAttribute("aria-busy", "true");
    // Still focusable while it waits for Discord, and a press does nothing.
    button.focus();
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(signInSpy(args)).not.toHaveBeenCalled();

    await finish(canvasElement);
  },
};
