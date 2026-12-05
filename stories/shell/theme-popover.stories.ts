import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ThemePreference } from "../../shared/constants";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import AppNav from "../../app/components/app-nav.vue";
import { expectPopoverClosed, finish, parkPointer, settled } from "../support/component-checks";
import { revealMark, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, OWNER, SHARE_URL, WINNIES } from "../support/shell-fixtures";

// The theme popover (#397; #171, #186 item 7, #326 decision 2): the nav's theme button, named after the theme in force,
// opens R2's three-way theme switch with the Reduce motion switch below it. A pick plays the reveal and the page swaps
// inside it (the nav reports the theme then); the popover stays open. It closes on a press outside, on Esc with the focus back
// on the button, when the focus leaves it, and on a page change, which the container (`app-header.vue`) signals through
// the nav's exposed `closePopovers()`. The page is the nav as the top of the Workspace, its state held here as the
// container holds `usePreference()` in the app; the page's own theme stays the variant's, so the pictures do not move.

const meta = {
  title: "Shell/Theme popover",
  decorators: [withMotionSurface],
  args: {
    onTheme: fn(),
    onMotion: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { onTheme: Spy; onMotion: Spy }
const spied = (args: unknown) => args as Spied;

/** What the page starts with, and what a story's state is put back to. */
interface Start {
  theme?: ThemePreference;
  reduceMotion?: boolean;
  deviceReducesMotion?: boolean;
  /** The nav's form. */
  form?: "owner" | "signed-out";
}

/** The nav the last render drew, for the page change. */
let nav: { closePopovers: () => void } | null = null;

/**
 * The top of the Workspace: the nav, holding the Preference the way its container does.
 *
 * @param title the landmark's name
 * @param args the story's spies
 * @param start the Preference and the form
 * @returns the page
 */
function workspaceTop(title: string, args: unknown, start: Start = {}) {
  const theme = ref<ThemePreference>(start.theme ?? "system");
  const reduceMotion = ref(start.reduceMotion ?? false);
  const owner = (start.form ?? "owner") === "owner";
  return () => h("div", {
    "role": "region",
    "aria-label": title,
    "style": "box-sizing:border-box;width:100%;min-height:420px;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, title),
    h(AppNav, {
      ref: (el: unknown) => (nav = el as typeof nav),
      form: start.form ?? "owner",
      themePreference: theme.value,
      systemTheme: "dark",
      reduceMotion: reduceMotion.value,
      deviceReducesMotion: start.deviceReducesMotion ?? false,
      ...(owner
        ? {
            user: OWNER,
            winnies: WINNIES,
            currentWinnie: CURRENT_WINNIE,
            shareUrl: SHARE_URL,
          }
        : {}),
      onTheme: (next: ThemePreference) => {
        theme.value = next;
        spied(args).onTheme(next);
      },
      onMotion: (next: boolean) => {
        reduceMotion.value = next;
        spied(args).onMotion(next);
      },
    }),
  ]);
}

const triggerOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: /^Theme: / });
const popoverOf = (canvasElement: HTMLElement) => within(canvasElement).queryByRole("group", { name: "Theme" });
const switchOf = (scope: HTMLElement) => within(scope).getByRole("switch", { name: "Reduce motion" });

/** Opens the theme popover with its button and waits for R04 to end. */
async function openTheme(canvasElement: HTMLElement) {
  await userEvent.click(triggerOf(canvasElement));
  const group = await within(canvasElement).findByRole("group", { name: "Theme" });
  await settled();
  return group;
}

function expectClosed(canvasElement: HTMLElement) {
  return expectPopoverClosed(
    triggerOf(canvasElement),
    () => popoverOf(canvasElement),
  );
}

export const Open: Story = {
  render: args => workspaceTop("Theme popover", args),
  async play({ args, canvasElement }) {
    const trigger = triggerOf(canvasElement);
    // Named after the theme in force; a disclosure, not a menu or a dialog.
    expect(trigger).toHaveAccessibleName("Theme: Match system");
    expect(trigger).not.toHaveAttribute("aria-haspopup");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    // Open: the three choices, the focus on the checked one, Reduce motion off below them.
    const group = await openTheme(canvasElement);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const radios = within(group).getAllByRole("radio");
    expect(radios.map(r => r.textContent?.trim())).toEqual(["Light", "Dark", "Match system"]);
    expect(within(group).getByRole("radio", { name: "Match system" })).toHaveFocus();
    const motion = switchOf(group);
    expect(motion).toHaveAttribute("aria-checked", "false");
    expect(motion).toBeEnabled();
    expect(within(group).queryByText("Your device asks for reduced motion.")).toBeNull();

    // A pick (here without the reveal) is reported, renames the button and leaves the popover open.
    await withMotion("reduce", async () => {
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark");
      await waitFor(() => expect(trigger).toHaveAccessibleName("Theme: Dark"));
      expect(popoverOf(canvasElement)).not.toBeNull();
      expect(within(group).getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");

      // Arrow keys pick too.
      await userEvent.keyboard("{ArrowRight}");
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("system");
      await waitFor(() => expect(trigger).toHaveAccessibleName("Theme: Match system"));
    });

    // Esc closes it, and the focus is back on the button.
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // The picture is the open popover.
    await openTheme(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Reveal: Story = {
  render: args => workspaceTop("Theme popover, a pick with the reveal", args, { theme: "light" }),
  async play({ args, canvasElement }) {
    await withMotion("full", async () => {
      const group = await openTheme(canvasElement);
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      // The reveal plays, and the theme is reported a frame later, inside it; the radio and the button show it at once.
      expect(revealMark()).toBe("spread");
      expect(spied(args).onTheme).not.toHaveBeenCalled();
      expect(within(group).getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
      expect(triggerOf(canvasElement)).toHaveAccessibleName("Theme: Dark");
      await waitFor(() => expect(spied(args).onTheme).toHaveBeenCalledWith("dark"), { timeout: 3000 });
      await waitFor(() => expect(revealMark()).toBeUndefined(), { timeout: 3000 });
      expect(spied(args).onTheme).toHaveBeenCalledTimes(1);
      // The popover is still open.
      expect(popoverOf(canvasElement)).not.toBeNull();
    });
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  },
};

export const ReduceMotion: Story = {
  render: args => workspaceTop("Theme popover, Reduce motion", args),
  async play({ args, canvasElement }) {
    const group = await openTheme(canvasElement);
    const motion = switchOf(group);
    await userEvent.click(motion);
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(true);
    await waitFor(() => expect(motion).toHaveAttribute("aria-checked", "true"));
    expect(popoverOf(canvasElement)).not.toBeNull();
    await userEvent.click(motion);
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(motion).toHaveAttribute("aria-checked", "false"));
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  },
};

export const DeviceReducesMotion: Story = {
  render: args => workspaceTop("Theme popover, the device asks for reduced motion", args, { deviceReducesMotion: true }),
  async play({ canvasElement }) {
    const group = await openTheme(canvasElement);
    // On and locked, whatever the Preference says, with the line that says why (#326 decision 2).
    const motion = switchOf(group);
    expect(motion).toHaveAttribute("aria-checked", "true");
    expect(motion).toBeDisabled();
    expect(within(group).getByText("Your device asks for reduced motion.")).toBeVisible();
    expect(motion).toHaveAccessibleDescription("Your device asks for reduced motion.");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Closing: Story = {
  render: args => workspaceTop("Theme popover, closing", args),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);

    // The focus leaving it closes it, and stays where it went: Tab from the switch goes on to the avatar.
    let group = await openTheme(canvasElement);
    switchOf(group).focus();
    await userEvent.tab();
    await expectClosed(canvasElement);
    expect(within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` })).toHaveFocus();

    // A press outside closes it.
    await openTheme(canvasElement);
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Create Winnie" }));
    await expectClosed(canvasElement);

    // A page change closes it and leaves the focus alone.
    group = await openTheme(canvasElement);
    within(group).getByRole("radio", { name: "Match system" }).focus();
    nav?.closePopovers();
    await expectClosed(canvasElement);
    expect(trigger).not.toHaveFocus();
  },
};

export const SignedOut: Story = {
  render: args => workspaceTop("Theme popover, signed out", args, { form: "signed-out", theme: "light" }),
  async play({ args, canvasElement }) {
    // A visitor gets the same button and popover.
    expect(triggerOf(canvasElement)).toHaveAccessibleName("Theme: Light");
    const group = await openTheme(canvasElement);
    await withMotion("reduce", async () => {
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark");
    });
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  },
};

// Frame 08c as spec #384 has it: the theme is the nav's button, and the account menu holds only "Signed in as {name}"
// and Sign out (#186 item 7; the handoff's 08c puts the theme in the menu).
export const Frame08c: Story = {
  render: args => workspaceTop("Frame 08c, the account menu with the theme in the nav", args, { theme: "dark" }),
  async play({ canvasElement }) {
    expect(triggerOf(canvasElement)).toHaveAccessibleName("Theme: Dark");
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });
    await userEvent.click(avatar);
    const menu = await within(document.body).findByRole("menu", { name: `Account, ${OWNER.name}` });
    await settled();
    expect(within(menu).getByText(`Signed in as ${OWNER.name}`)).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual(["Sign out"]);
    expect(within(menu).queryByRole("radiogroup")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};
