import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppNav from "../../app/components/app-nav.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";

// The Workspace's nav (#394, 03-components.md `site-nav`, the prototype's header): one component in three forms, fed by
// props from its container (`app-header.vue`), so a story renders it without the store, the session or the router.
// The data is the shell's fixtures (`stories/support/shell-fixtures.ts`).

const meta = {
  title: "Shell/Nav",
  decorators: [withMotionSurface],
  // The spies of what the nav reports; its container acts on them in the app.
  args: {
    onSelect: fn(),
    onCreate: fn(),
    onTheme: fn(),
    onSignIn: fn(),
    onSignOut: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { onSelect: Spy; onCreate: Spy; onTheme: Spy; onSignIn: Spy; onSignOut: Spy }
const spied = (args: unknown) => args as Spied;

const navOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("navigation", { name: "Main" });

/**
 * Opens a menu with its trigger, as a person does, and waits for its entrance (R04) to end.
 *
 * @param trigger the menu's trigger
 * @returns the open menu, named after the trigger
 */
async function openMenu(trigger: HTMLElement) {
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", {
    name: trigger.getAttribute("aria-label")!,
  });
  await settled();
  return menu;
}

/**
 * The nav as the top of a page: a landmark with a heading, as every story page has, the nav across its width.
 *
 * @param title the landmark's name
 * @param props the nav's props
 * @returns the page
 */
function shell(title: string, props: Record<string, unknown>) {
  return h("div", {
    "role": "region",
    "aria-label": title,
    "style": "box-sizing:border-box;width:100%;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, title),
    h(AppNav, { version: VERSION, themePreference: "system", ...props }),
  ]);
}

export const SignedOut: Story = {
  render: args => () => shell("Nav, signed out", { ...args, form: "signed-out" }),
  async play({ args, canvasElement }) {
    const nav = navOf(canvasElement);
    expect(within(nav).getByRole("link", { name: "winnies, go to your Workspace" })).toHaveAttribute("href", "/");
    expect(within(nav).getByText(`v${VERSION}`)).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
    expect(within(nav).queryByRole("button", { name: "Create Winnie" })).toBeNull();
    expect(within(nav).queryByRole("button", { name: /^Account/ })).toBeNull();
    // The wordmark, the theme control and Sign in with Discord only (spec #384, user story 72).
    expect(within(nav).getByRole("button", { name: "Theme: System. Change theme" })).toBeVisible();
    expect(within(nav).getAllByRole("link")).toHaveLength(1);
    expect(within(nav).getAllByRole("button")).toHaveLength(2);
    expect(nav.textContent).not.toMatch(/beta/i);

    await userEvent.click(within(nav).getByRole("button", { name: "Sign in with Discord" }));
    expect(spied(args).onSignIn).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Owner: Story = {
  render: args => () => shell("Nav, an Owner", {
    ...args,
    form: "owner",
    user: OWNER,
    winnies: WINNIES,
    currentWinnie: CURRENT_WINNIE,
    shareUrl: SHARE_URL,
  }),
  async play({ args, canvasElement }) {
    const nav = navOf(canvasElement);
    expect(within(nav).getByRole("link", { name: "winnies, go to your Workspace" })).toBeVisible();
    expect(within(nav).getByText(`v${VERSION}`)).toBeVisible();
    // Today's picker, Share control and theme control, as they are.
    expect(within(nav).getByRole("button", { name: `Switch Winnie, ${CURRENT_WINNIE.name}` })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Copy share links" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Theme: System. Change theme" })).toBeVisible();

    const report = within(nav).getByRole("link", { name: "Report an issue" });
    expect(report).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
    expect(report).toHaveAttribute("target", "_blank");

    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toHaveTextContent("K");
    expect(within(nav).queryByRole("button", { name: "Sign in with Discord" })).toBeNull();
    expect(nav.textContent).not.toMatch(/beta/i);

    await userEvent.click(within(nav).getByRole("button", { name: "Create Winnie" }));
    expect(spied(args).onCreate).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  },
};

export const NoWinnies: Story = {
  render: args => () => shell("Nav, an Owner with no Winnies", { ...args, form: "no-winnies", user: OWNER }),
  async play({ canvasElement }) {
    const nav = navOf(canvasElement);
    // Only the wordmark, Report an issue, the theme control and the avatar (#326).
    expect(within(nav).getByRole("link", { name: "winnies, go to your Workspace" })).toBeVisible();
    expect(within(nav).getByRole("link", { name: "Report an issue" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Theme: System. Change theme" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toBeVisible();
    expect(within(nav).getAllByRole("button")).toHaveLength(2);
    expect(within(nav).getAllByRole("link")).toHaveLength(2);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const AccountMenu: Story = {
  render: args => () => shell("Nav, the account menu", {
    ...args,
    form: "owner",
    user: OWNER,
    winnies: WINNIES,
    currentWinnie: CURRENT_WINNIE,
    shareUrl: SHARE_URL,
  }),
  async play({ args, canvasElement }) {
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });

    // Signed in as {name} and Sign out, nothing else (spec #384; the handoff's 08c has more).
    let menu = await openMenu(avatar);
    expect(within(menu).getByText(`Signed in as ${OWNER.name}`)).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual(["Sign out"]);

    // Esc closes it, and the focus is back on the avatar.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(canvasElement).queryByRole("menu")).toBeNull());
    expect(avatar).toHaveFocus();

    // Sign out is reported, and the focus is back on the avatar too.
    menu = await openMenu(avatar);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(spied(args).onSignOut).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(canvasElement).queryByRole("menu")).toBeNull());
    expect(avatar).toHaveFocus();

    // The picture is the open menu.
    await openMenu(avatar);
    await parkPointer();
    await finish(canvasElement);
  },
};
