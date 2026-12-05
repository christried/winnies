import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppNav from "../../app/components/app-nav.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, LONG_NAME_WINNIE, OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";

// The Workspace's nav (#394, 03-components.md `site-nav`, the prototype's header): one component in three forms, fed by
// props from its container (`app-header.vue`), so a story renders it without the store, the session or the router.
// The data is the shell's fixtures (`stories/support/shell-fixtures.ts`). Spec #494 (#497): no version badge and no Report
// an issue, and one row at every width; the `Phone` stories hold the 390px floor.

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
 * @param padding the page's padding around it: the Workspace's 16px on a phone
 * @returns the page
 */
function shell(title: string, props: Record<string, unknown>, padding = "24px 32px") {
  return h("div", {
    "role": "region",
    "aria-label": title,
    "style": `box-sizing:border-box;width:100%;padding:${padding}`,
  }, [
    h("h1", { class: "sr-only" }, title),
    h(AppNav, { themePreference: "system", ...props }),
  ]);
}

/** The phone floor (#404): 390px wide. */
const PHONE = {
  viewport: {
    options: {
      phone: {
        name: "Phone",
        styles: { width: "390px", height: "844px" },
      },
    },
    defaultViewport: "phone",
  },
};

/**
 * Expects nothing a header should not have: no version badge and no Report an issue (#497).
 *
 * @param nav the nav
 */
function expectNoBadgeNoReport(nav: HTMLElement) {
  expect(within(nav).queryByText(`v${VERSION}`)).toBeNull();
  expect(nav.textContent).not.toMatch(/v\d+\.\d+/);
  expect(within(nav).queryByRole("link", { name: "Report an issue" })).toBeNull();
  expect(nav.textContent).not.toMatch(/beta/i);
}

/**
 * Expects the nav in one row inside the page: as tall as its token, every control whole inside it, none over another,
 * in the given order, and the last one at the far right.
 *
 * @param nav the nav
 * @param controls its controls from left to right
 * @returns when the nav has settled and is checked
 */
async function expectOneRow(nav: HTMLElement, controls: HTMLElement[]) {
  // The widths are the display face's: a fallback's are not.
  await document.fonts.ready;
  await settled();
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const box = nav.getBoundingClientRect();
  expect(box.height, "the nav wrapped").toBe(76);
  expect(nav.scrollWidth, "the nav's content is cut").toBeLessThanOrEqual(nav.clientWidth);
  const boxes = controls.map(c => c.getBoundingClientRect());
  for (const [i, b] of boxes.entries()) {
    expect(b.width, `control ${i} is drawn`).toBeGreaterThan(0);
    expect(b.left, `control ${i} starts inside the nav`).toBeGreaterThanOrEqual(box.left);
    expect(b.right, `control ${i} ends inside the nav`).toBeLessThanOrEqual(box.right);
    expect(b.top, `control ${i} is inside the nav's row`).toBeGreaterThanOrEqual(box.top);
    expect(b.bottom, `control ${i} is inside the nav's row`).toBeLessThanOrEqual(box.bottom);
    if (i > 0)
      expect(b.left, `control ${i} overlaps the one before`).toBeGreaterThanOrEqual(boxes[i - 1]!.right);
  }
  // The last control sits at the far right: only the nav's own right padding is after it.
  expect(box.right - boxes.at(-1)!.right).toBeLessThanOrEqual(16);
}

export const SignedOut: Story = {
  render: args => () => shell("Nav, signed out", { ...args, form: "signed-out" }),
  async play({ args, canvasElement }) {
    const nav = navOf(canvasElement);
    expect(within(nav).getByRole("link", { name: "winnies, go to your Workspace" })).toHaveAttribute("href", "/");
    expectNoBadgeNoReport(nav);
    expect(within(nav).getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
    expect(within(nav).queryByRole("button", { name: "Create Winnie" })).toBeNull();
    expect(within(nav).queryByRole("button", { name: /^Account/ })).toBeNull();
    // The wordmark, the theme control and Sign in with Discord only (spec #384, user story 72).
    expect(within(nav).getByRole("button", { name: "Theme: Match system" })).toBeVisible();
    expect(within(nav).getAllByRole("link")).toHaveLength(1);
    expect(within(nav).getAllByRole("button")).toHaveLength(2);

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
    expectNoBadgeNoReport(nav);
    // The picker, the Share menu's trigger and the theme control.
    expect(within(nav).getByRole("button", { name: `Switch Winnie, ${CURRENT_WINNIE.name}` })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Share" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Theme: Match system" })).toBeVisible();

    // Wide, the picker shows the name, and Create Winnie and Share their words.
    expect(within(nav).getByRole("button", { name: `Switch Winnie, ${CURRENT_WINNIE.name}` })).toHaveTextContent(CURRENT_WINNIE.name);
    expect(within(nav).getByRole("button", { name: "Create Winnie" })).toHaveTextContent("Create Winnie");
    expect(within(nav).getByRole("button", { name: "Share" })).toHaveTextContent("Share");

    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toHaveTextContent("K");
    expect(within(nav).queryByRole("button", { name: "Sign in with Discord" })).toBeNull();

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
    // Only the wordmark, the theme control and the avatar (#326, #497).
    expectNoBadgeNoReport(nav);
    expect(within(nav).getByRole("link", { name: "winnies, go to your Workspace" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Theme: Match system" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toBeVisible();
    expect(within(nav).getAllByRole("button")).toHaveLength(2);
    expect(within(nav).getAllByRole("link")).toHaveLength(1);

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

// The phone floor (#497): one row at 390px. The picker hides the name, which its accessible name keeps; Create Winnie and
// Share are icon buttons with their names as tooltips. The current Winnie has the longest name a Winnie can have.
export const OwnerPhone: Story = {
  parameters: PHONE,
  render: args => () => shell("Nav, an Owner, on a phone", {
    ...args,
    form: "owner",
    user: OWNER,
    winnies: WINNIES,
    currentWinnie: LONG_NAME_WINNIE,
    shareUrl: SHARE_URL,
  }, "16px"),
  async play({ args, canvasElement }) {
    expect(document.documentElement.clientWidth).toBe(390);
    const nav = navOf(canvasElement);
    expectNoBadgeNoReport(nav);
    const wordmark = within(nav).getByRole("link", { name: "winnies, go to your Workspace" });
    const picker = within(nav).getByRole("button", { name: `Switch Winnie, ${LONG_NAME_WINNIE.name}` });
    const create = within(nav).getByRole("button", { name: "Create Winnie" });
    const share = within(nav).getByRole("button", { name: "Share" });
    const theme = within(nav).getByRole("button", { name: "Theme: Match system" });
    const avatar = within(nav).getByRole("button", { name: `Account, ${OWNER.name}` });
    await expectOneRow(nav, [
      wordmark,
      picker,
      create,
      share,
      theme,
      avatar,
    ]);

    // The picker draws no name; Create Winnie and Share draw no word.
    expect(within(picker).getByText(LONG_NAME_WINNIE.name)).not.toBeVisible();
    expect(create).toHaveTextContent(/^$/);
    expect(share).toHaveTextContent(/^$/);

    // Each icon button has its name as its tooltip.
    const tips = [
      ...nav.querySelectorAll("[data-tooltip]"),
    ].map(tip => tip.textContent?.trim());
    expect(tips).toContain("Create Winnie");
    expect(tips).toContain("Share");

    // They still do what they did: the picker opens and switches, Create Winnie is reported, Share opens its menu.
    const menu = await openMenu(picker);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: new RegExp(CURRENT_WINNIE.name),
    }));
    expect(spied(args).onSelect).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    await userEvent.click(create);
    expect(spied(args).onCreate).toHaveBeenCalledOnce();
    await userEvent.click(share);
    await within(document.body).findByRole("dialog", { name: "Share this Winnie" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());

    await parkPointer();
    await finish(canvasElement);
  },
};

export const NoWinniesPhone: Story = {
  parameters: PHONE,
  render: args => () => shell("Nav, an Owner with no Winnies, on a phone", { ...args, form: "no-winnies", user: OWNER }, "16px"),
  async play({ canvasElement }) {
    const nav = navOf(canvasElement);
    expectNoBadgeNoReport(nav);
    await expectOneRow(nav, [
      within(nav).getByRole("link", { name: "winnies, go to your Workspace" }),
      within(nav).getByRole("button", { name: "Theme: Match system" }),
      within(nav).getByRole("button", { name: `Account, ${OWNER.name}` }),
    ]);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const SignedOutPhone: Story = {
  parameters: PHONE,
  render: args => () => shell("Nav, signed out, on a phone", { ...args, form: "signed-out" }, "16px"),
  async play({ canvasElement }) {
    const nav = navOf(canvasElement);
    expectNoBadgeNoReport(nav);
    await expectOneRow(nav, [
      within(nav).getByRole("link", { name: "winnies, go to your Workspace" }),
      within(nav).getByRole("button", { name: "Theme: Match system" }),
      within(nav).getByRole("button", { name: "Sign in with Discord" }),
    ]);

    await parkPointer();
    await finish(canvasElement);
  },
};
