import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import AppNav from "../../../app/components/app-nav.vue";
import { materialIconBody } from "../../../app/utils/material-icons";
import { finish, freezeSpinners, openMenu, parkPointer, settled } from "../support/component-checks";
import { pictureAddress } from "../support/files";
import { withDialect, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { CURRENT_WINNIE, LONG_NAME_WINNIE, OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";
import { drawnText } from "../support/tooltip";
import { t } from "../support/words";

// The Workspace's nav (#394, 03-components.md `site-nav`, the prototype's header): one component in three forms, fed by
// props from its container (`app-header.vue`), so a test renders it without the store, the session or the router.
// The data is the shell's fixtures (`tests/components/support/shell-fixtures.ts`). Spec #494 (#497): no version badge and no Report
// an issue, and one row at every width; the phone tests hold the 390px floor.

type Spy = Mock<(...args: unknown[]) => unknown>;
interface Spied { onSelect: Spy; onCreate: Spy; onTheme: Spy; onSignIn: Spy; onSignOut: Spy }
const spied = (args: unknown) => args as Spied;

function navOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("navigation", {
    name: t("nav.main"),
  });
}

/**
 * The nav as the top of a page: a landmark with a heading, as every test page has, the nav across its width.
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
  // 70px on a phone (#673, frame 04-phone), so its 44px controls and their lips sit inside the card.
  expect(box.height, "the nav wrapped").toBe(root.clientWidth < 640
    ? 70
    : 76);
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

// The avatar draws the Owner's Avatar (#614, spec #602 story 66): the picture their first sign-in brought, their
// uploaded picture or their initial, as they chose. `AccountMenu` above is the Owner without any picture, whose avatar
// is the initial. No test loads an uploaded picture, which only its Owner's session can: the test of the upload
// checks the address the avatar asks for.
const AVATAR_HASH = "5f".repeat(32);

/**
 * The avatar's button in the nav of an Owner without Winnies, at rest.
 *
 * @param canvasElement the part's container
 * @returns the button
 */
async function avatarAtRest(canvasElement: HTMLElement) {
  const avatar = within(canvasElement).getByRole("button", {
    name: t("account.label", { name: OWNER.name }),
  });
  await parkPointer();
  await finish(canvasElement);
  return avatar;
}

/**
 * A forced state of a control: the tests' hook class, which the clay's selectors read as they read the real `:hover`
 * and `:active`, for as long as `fn` runs.
 *
 * @param el the control
 * @param state `is-hover` or `is-active`
 * @param fn the check
 */
async function forced(el: HTMLElement, state: "is-hover" | "is-active", fn: () => Promise<void>) {
  el.classList.add(state);
  try {
    await settled();
    await fn();
  }
  finally {
    el.classList.remove(state);
  }
}

/**
 * The Owner's nav at a width, in German, whose words are the longest, with the longest name a Winnie can have, in the
 * Workspace's 16 px padding (`layouts/default.vue`).
 * @param args the test's props
 * @returns the render function
 */
function germanOwner(args: unknown) {
  return () => shell("Nav, an Owner, auf Deutsch", {
    ...(args as Record<string, unknown>),
    form: "owner",
    user: OWNER,
    winnies: WINNIES,
    currentWinnie: LONG_NAME_WINNIE,
    shareUrl: SHARE_URL,
  }, "16px");
}

/**
 * The Owner's nav's controls, left to right, by their German names.
 * @param nav the nav
 * @returns the controls
 */
function germanControls(nav: HTMLElement) {
  const by = (name: string) => within(nav).getByRole("button", { name });
  return {
    wordmark: within(nav).getByRole("link", { name: "winnies, zur Startseite" }),
    picker: by(`Winnie wechseln, ${LONG_NAME_WINNIE.name}`),
    create: by("Winnie erstellen"),
    share: by("Teilen"),
    settings: by("Einstellungen"),
    avatar: by(`Konto, ${OWNER.name}`),
  };
}

/**
 * Checks that a nav of a width, whose controls keep their words, fits its page: nothing scrolls sideways, nothing is cut
 * off, every control is drawn inside the nav and no two overlap. The nav may break onto a second row.
 * @param nav the nav
 * @param controls the controls
 */
async function expectFits(nav: HTMLElement, controls: HTMLElement[]) {
  // The widths are the display face's: a fallback's are not.
  await document.fonts.ready;
  await settled();
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  expect(nav.scrollWidth, "the nav's content is cut").toBeLessThanOrEqual(nav.clientWidth);
  const box = nav.getBoundingClientRect();
  const boxes = controls.map(c => c.getBoundingClientRect());
  for (const [i, b] of boxes.entries()) {
    expect(b.width, `control ${i} is drawn`).toBeGreaterThan(0);
    expect(b.left, `control ${i} starts inside the nav`).toBeGreaterThanOrEqual(box.left);
    expect(b.right, `control ${i} ends inside the nav`).toBeLessThanOrEqual(box.right);
    expect(b.top, `control ${i} starts inside the nav`).toBeGreaterThanOrEqual(box.top);
    expect(b.bottom, `control ${i} ends inside the nav`).toBeLessThanOrEqual(box.bottom);
    for (const [j, other] of boxes.entries()) {
      if (j < i) {
        const apart = b.left >= other.right || b.right <= other.left || b.top >= other.bottom || b.bottom <= other.top;
        expect(apart, `control ${i} overlaps control ${j}`).toBe(true);
      }
    }
  }
}

describe("Shell/Nav", () => {
  it("signed out", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, signed out", { ...args, form: "signed-out" }), { motion: {} });
    const nav = navOf(canvasElement);
    expect(within(nav).getByRole("link", { name: "winnies, home" })).toHaveAttribute("href", "/");
    expectNoBadgeNoReport(nav);
    expect(within(nav).getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(within(nav).queryByRole("button", {
      name: t("nav.createWinnie"),
    })).toBeNull();
    expect(within(nav).queryByRole("button", { name: /^Account/ })).toBeNull();
    // The wordmark, the theme control and Sign in only (spec #384, user story 72), Sign in a menu of both (#575).
    expect(within(nav).getByRole("button", { name: "Settings" })).toBeVisible();
    expect(within(nav).getAllByRole("link")).toHaveLength(1);
    expect(within(nav).getAllByRole("button")).toHaveLength(2);

    const signIn = within(nav).getByRole("button", { name: "Sign in" });
    await userEvent.click(signIn);
    const menu = await within(document.body).findByRole("menu", { name: "Sign in" });
    await settled();
    // The items show the short labels (#606) and keep their full names, which hold the visible words.
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      t("account.withDiscord"),
      t("account.withTwitch"),
    ]);
    expect(within(menu).getByRole("menuitem", {
      name: t("account.signInWithDiscord"),
    })).toBeVisible();
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("account.signInWithTwitch"),
    }));
    expect(spied(args).onSignIn).toHaveBeenCalledOnce();
    expect(spied(args).onSignIn).toHaveBeenCalledWith("twitch");
    expect(signIn).toHaveFocus();

    await parkPointer();
    await finish(canvasElement);
  });

  it("an Owner", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, an Owner", {
      ...args,
      form: "owner",
      user: OWNER,
      winnies: WINNIES,
      currentWinnie: CURRENT_WINNIE,
      shareUrl: SHARE_URL,
    }), { motion: {} });
    const nav = navOf(canvasElement);
    expect(within(nav).getByRole("link", { name: "winnies, home" })).toBeVisible();
    expectNoBadgeNoReport(nav);
    // The picker, the Share menu's trigger and the theme control.
    expect(within(nav).getByRole("button", { name: `Switch Winnie, ${CURRENT_WINNIE.name}` })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Share" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Settings" })).toBeVisible();

    // Wide, the picker shows the name, and Create Winnie and Share their words.
    expect(within(nav).getByRole("button", { name: `Switch Winnie, ${CURRENT_WINNIE.name}` })).toHaveTextContent(CURRENT_WINNIE.name);
    expect(within(nav).getByRole("button", { name: "Create Winnie" })).toHaveTextContent("Create Winnie");
    expect(within(nav).getByRole("button", { name: "Share" })).toHaveTextContent("Share");

    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toHaveTextContent("K");
    expect(within(nav).queryByRole("button", { name: "Sign in" })).toBeNull();

    await userEvent.click(within(nav).getByRole("button", { name: "Create Winnie" }));
    expect(spied(args).onCreate).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  });

  it("no Winnies", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, an Owner with no Winnies", { ...args, form: "no-winnies", user: OWNER }), { motion: {} });
    const nav = navOf(canvasElement);
    // Only the wordmark, the theme control and the avatar (#326, #497).
    expectNoBadgeNoReport(nav);
    expect(within(nav).getByRole("link", { name: "winnies, home" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: "Settings" })).toBeVisible();
    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toBeVisible();
    expect(within(nav).getAllByRole("button")).toHaveLength(2);
    expect(within(nav).getAllByRole("link")).toHaveLength(1);

    await parkPointer();
    await finish(canvasElement);
  });

  it("account menu", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, the account menu", {
      ...args,
      form: "owner",
      user: OWNER,
      winnies: WINNIES,
      currentWinnie: CURRENT_WINNIE,
      shareUrl: SHARE_URL,
    }), { motion: {} });
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });

    // Signed in as {name}, Profile, Overlay settings and Sign out, nothing else (spec #384, #612, #806; the handoff's 08c has more).
    let menu = await openMenu(avatar);
    expect(within(menu).getByText(t("account.signedInAs", { name: OWNER.name }))).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      t("account.profile"),
      t("account.overlaySettings"),
      t("account.signOut"),
    ]);
    // Profile is a link to the Owner's Profile.
    expect(within(menu).getByRole("menuitem", {
      name: t("account.profile"),
    })).toHaveAttribute("href", "/profile");
    // Overlay settings opens the Overlay settings page, with the `tune` icon, between Profile and Sign out (#819).
    const overlay = within(menu).getByRole("menuitem", {
      name: t("account.overlaySettings"),
    });
    expect(overlay).toHaveAttribute("href", "/overlay");
    expect(overlay.querySelector("svg")!.innerHTML).toBe(materialIconBody("tune", "w500"));

    // Esc closes it, and the focus is back on the avatar.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(canvasElement).queryByRole("menu")).toBeNull());
    expect(avatar).toHaveFocus();

    // Sign out is reported, and the focus is back on the avatar too.
    menu = await openMenu(avatar);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("account.signOut"),
    }));
    expect(spied(args).onSignOut).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(canvasElement).queryByRole("menu")).toBeNull());
    expect(avatar).toHaveFocus();

    // The picture is the open menu.
    await openMenu(avatar);
    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone the account menu is a sheet: Overlay settings is there too, between Profile and Sign out (#819).
  it("account menu, phone", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, the account menu, on a phone", {
      ...args,
      form: "owner",
      user: OWNER,
      winnies: WINNIES,
      currentWinnie: CURRENT_WINNIE,
      shareUrl: SHARE_URL,
    }, "16px"), { motion: {}, viewport: "phone" });
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });
    const menu = await openMenu(avatar);
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      t("account.profile"),
      t("account.overlaySettings"),
      t("account.signOut"),
    ]);
    const overlay = within(menu).getByRole("menuitem", {
      name: t("account.overlaySettings"),
    });
    expect(overlay).toHaveAttribute("href", "/overlay");
    expect(overlay.querySelector("svg")!.innerHTML).toBe(materialIconBody("tune", "w500"));
    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  });

  // An Admin's account menu (#584, spec #566 story 27): "Admin" first, then Profile (#612) and Sign out; Admin is a link
  // to the admin panel. Nobody else's menu has it: `AccountMenu` above pins that an Owner's holds Profile and Sign out.
  it("account menu, an Admin", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, an Admin's account menu", {
      ...args,
      form: "owner",
      user: { ...OWNER, role: "admin" },
      winnies: WINNIES,
      currentWinnie: CURRENT_WINNIE,
      shareUrl: SHARE_URL,
    }), { motion: {} });
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });

    const menu = await openMenu(avatar);
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      t("account.admin"),
      t("account.profile"),
      t("account.overlaySettings"),
      t("account.signOut"),
    ]);
    const admin = within(menu).getByRole("menuitem", {
      name: t("account.admin"),
    });
    expect(admin).toHaveAttribute("href", "/admin");

    // The keys reach it as any item: opening focuses the first, ArrowDown moves on to Profile, Overlay settings, then Sign out.
    await waitFor(() => expect(admin).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitem", {
      name: t("account.profile"),
    })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitem", {
      name: t("account.overlaySettings"),
    })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitem", {
      name: t("account.signOut"),
    })).toHaveFocus();
    expect(spied(args).onSignOut).not.toHaveBeenCalled();

    // The picture is the open menu.
    await parkPointer();
    await finish(canvasElement);
  });

  // The account menu in German (#612): "Profil", "Overlay-Einstellungen" and "Abmelden".
  it("account menu, auf Deutsch", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, das Kontomenü", { ...args, form: "no-winnies", user: OWNER }), {
      motion: {},
      globals: { locale: "de" },
    });
    const menu = await openMenu(within(canvasElement).getByRole("button", { name: `Konto, ${OWNER.name}` }));
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual(["Profil", "Overlay-Einstellungen", "Abmelden"]);
    await parkPointer();
    await finish(canvasElement);
  });

  it("avatar, the sign-in picture", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, the sign-in picture as the Avatar", {
      ...args,
      form: "no-winnies",
      user: {
        ...OWNER,
        image: pictureAddress("#7bd0a0"),
        avatar: "sign-in",
        avatarHash: AVATAR_HASH,
      },
    }), { motion: {} });
    const avatar = await avatarAtRest(canvasElement);
    expect(avatar.querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/png/);
    expect(avatar).not.toHaveTextContent("K");
  });

  it("avatar, the uploaded picture", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, the uploaded picture as the Avatar", {
      ...args,
      form: "no-winnies",
      user: {
        ...OWNER,
        image: pictureAddress("#7bd0a0"),
        avatar: "upload",
        avatarHash: AVATAR_HASH,
      },
    }), { motion: {} });
    const avatar = await avatarAtRest(canvasElement);
    expect(avatar.querySelector("img")).toHaveAttribute("src", `/api/user/avatar/${AVATAR_HASH}`);
  });

  it("avatar, the initial", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, the initial as the Avatar", {
      ...args,
      form: "no-winnies",
      user: {
        ...OWNER,
        image: pictureAddress("#7bd0a0"),
        avatar: "initial",
        avatarHash: AVATAR_HASH,
      },
    }), { motion: {} });
    const avatar = await avatarAtRest(canvasElement);
    expect(avatar.querySelector("img")).toBeNull();
    expect(avatar).toHaveTextContent("K");
  });

  // The cog and the avatar are clay (#568): the cog is the kit's icon button in its default colour and size, as the Winnie
  // card's ⋯ menu is, and the avatar takes the same size, lip and clay lift and press, keeping its Lilac lip colour (#638). Under the
  // Workspace's tokens a hover lifts both by 2px (R01) and a press sets them down on their lip (R02); under reduced
  // motion `--hover-lift` is zero, as for every clay control.
  it("clay controls", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, the cog and the avatar", { ...args, form: "no-winnies", user: OWNER }), { motion: {} });
    const nav = navOf(canvasElement);
    const cog = within(nav).getByRole("button", { name: "Settings" });
    const avatar = within(nav).getByRole("button", { name: `Account, ${OWNER.name}` });
    await settled();

    // At rest the cog is the 52px clay disc with its lip, and the avatar is the same size, with the same lip in Lilac.
    expect(cog.getBoundingClientRect().width).toBe(52);
    expect(getComputedStyle(cog).boxShadow).not.toBe("none");
    expect([avatar.getBoundingClientRect().width, avatar.getBoundingClientRect().height]).toEqual([52, 52]);
    const lilacLip = document.createElement("div");
    lilacLip.style.boxShadow = "0 6px 0 -1px var(--color-pinned-lip)";
    canvasElement.append(lilacLip);
    expect(getComputedStyle(avatar).boxShadow).toBe(getComputedStyle(lilacLip).boxShadow);
    lilacLip.remove();

    await withMotion("reduce", async () => {
      for (const control of [cog, avatar]) {
        await forced(control, "is-hover", async () => {
          expect(getComputedStyle(control).translate).toBe("0px");
        });
      }
    });

    await withMotion("full", async () => {
      await withDialect(null, async () => {
        for (const control of [cog, avatar]) {
          await forced(control, "is-hover", async () => {
            expect(getComputedStyle(control).translate).toBe("0px -2px");
          });
        }
        // The press sets each down by its lip less 1px, 6px for both.
        for (const control of [cog, avatar]) {
          await forced(control, "is-active", async () => {
            expect(getComputedStyle(control).translate).toBe("0px 5px");
          });
        }
      });
    });

    await parkPointer();
    await finish(canvasElement);
  });

  // The phone (#497, #673, frame 04-phone): one row at 390px, 70px tall. The picker shows the Winnie's name, cut; Share is
  // an icon button with its name as its tooltip; every control is 44px. Create Winnie is not in the nav: it sits at the
  // foot of the picker, which opens as a sheet. The current Winnie has the longest name a Winnie can have.
  it("an Owner, phone", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, an Owner, on a phone", {
      ...args,
      form: "owner",
      user: OWNER,
      winnies: WINNIES,
      currentWinnie: LONG_NAME_WINNIE,
      shareUrl: SHARE_URL,
    }, "16px"), { motion: {}, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    const nav = navOf(canvasElement);
    expectNoBadgeNoReport(nav);
    const wordmark = within(nav).getByRole("link", { name: "winnies, home" });
    const picker = within(nav).getByRole("button", { name: `Switch Winnie, ${LONG_NAME_WINNIE.name}` });
    const share = within(nav).getByRole("button", { name: "Share" });
    const theme = within(nav).getByRole("button", { name: "Settings" });
    const avatar = within(nav).getByRole("button", { name: `Account, ${OWNER.name}` });
    await expectOneRow(nav, [
      wordmark,
      picker,
      share,
      theme,
      avatar,
    ]);
    for (const control of [picker, share, theme, avatar])
      expect(control.getBoundingClientRect().height, "a thumb's 44px").toBe(44);
    expect(within(nav).queryByRole("button", { name: "Create Winnie" })).toBeNull();

    // The picker draws the name, cut; Share draws no word and has its name as its tooltip.
    const name = drawnText(picker, LONG_NAME_WINNIE.name);
    expect(name).toBeVisible();
    expect(name.scrollWidth, "the name is cut").toBeGreaterThan(name.clientWidth);
    expect(share).toHaveTextContent(/^$/);
    const tips = [
      ...nav.querySelectorAll("[data-tooltip]"),
    ].map(tip => tip.textContent?.trim());
    expect(tips).toContain("Share");

    // The picker opens as a sheet docked to the bottom edge, and switches; Create Winnie is at its foot.
    let menu = await openMenu(picker);
    const sheet = menu.closest<HTMLElement>("[data-sheet]")!;
    await waitFor(() => expect(Math.round(sheet.getBoundingClientRect().bottom)).toBe(844));
    expect(sheet.getBoundingClientRect().width).toBe(390);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: new RegExp(CURRENT_WINNIE.name),
    }));
    expect(spied(args).onSelect).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    menu = await openMenu(picker);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("nav.createWinnie"),
    }));
    expect(spied(args).onCreate).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    await userEvent.click(share);
    await within(document.body).findByRole("dialog", { name: "Share this Winnie" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());

    await parkPointer();
    await finish(canvasElement);
  });

  // At 640 px the words of German's Create Winnie and Share do not fit beside the wordmark and the picker (nor English's):
  // the controls drop to a second row at the right, with their words (#549), and the page does not scroll sideways.
  it("owner, tablet, auf Deutsch", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(germanOwner(args), {
      motion: {},
      globals: { locale: "de" },
      viewport: { width: 640, height: 844 },
    });
    expect(document.documentElement.clientWidth).toBe(640);
    const nav = navOf(canvasElement);
    const controls = germanControls(nav);
    await expectFits(nav, Object.values(controls));
    expect(controls.create).toHaveTextContent("Winnie erstellen");
    expect(controls.share).toHaveTextContent("Teilen");
    expect(controls.create.getBoundingClientRect().top, "the controls are on a second row")
      .toBeGreaterThanOrEqual(controls.picker.getBoundingClientRect().bottom);
    await parkPointer();
    await finish(canvasElement);
  });

  // From 1024 px the nav keeps one row with every word, German's too, and the picker shows as much of the name as there is
  // room for.
  it("owner, laptop, auf Deutsch", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(germanOwner(args), {
      motion: {},
      globals: { locale: "de" },
      viewport: { width: 1024, height: 844 },
    });
    expect(document.documentElement.clientWidth).toBe(1024);
    const nav = navOf(canvasElement);
    const controls = germanControls(nav);
    await expectOneRow(nav, Object.values(controls));
    expect(controls.create).toHaveTextContent("Winnie erstellen");
    expect(controls.share).toHaveTextContent("Teilen");
    expect(drawnText(controls.picker, LONG_NAME_WINNIE.name)).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });

  it("no Winnies, phone", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, an Owner with no Winnies, on a phone", { ...args, form: "no-winnies", user: OWNER }, "16px"), { motion: {}, viewport: "phone" });
    const nav = navOf(canvasElement);
    expectNoBadgeNoReport(nav);
    await expectOneRow(nav, [
      within(nav).getByRole("link", { name: "winnies, home" }),
      within(nav).getByRole("button", { name: "Settings" }),
      within(nav).getByRole("button", { name: `Account, ${OWNER.name}` }),
    ]);

    await parkPointer();
    await finish(canvasElement);
  });

  it("signed out, phone", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, signed out, on a phone", { ...args, form: "signed-out" }, "16px"), { motion: {}, viewport: "phone" });
    const nav = navOf(canvasElement);
    expectNoBadgeNoReport(nav);
    await expectOneRow(nav, [
      within(nav).getByRole("link", { name: "winnies, home" }),
      within(nav).getByRole("button", { name: "Settings" }),
      within(nav).getByRole("button", { name: "Sign in" }),
    ]);

    await parkPointer();
    await finish(canvasElement);
  });

  // While a sign-in leaves for its provider (#575), Sign in reads "Redirecting to Twitch…", the longer of the two, and the
  // row still holds.
  it("signed out, redirecting, phone", async () => {
    const args = {
      onSelect: vi.fn(),
      onCreate: vi.fn(),
      onTheme: vi.fn(),
      onSignIn: vi.fn(),
      onSignOut: vi.fn(),
    };
    const canvasElement = await mount(() => shell("Nav, signed out, redirecting, on a phone", { ...args, form: "signed-out", signingInWith: "twitch" }, "16px"), { motion: {}, viewport: "phone" });
    const nav = navOf(canvasElement);
    freezeSpinners(canvasElement);
    await expectOneRow(nav, [
      within(nav).getByRole("link", { name: "winnies, home" }),
      within(nav).getByRole("button", { name: "Settings" }),
      within(nav).getByRole("button", { name: "Redirecting to Twitch…" }),
    ]);

    await parkPointer();
    await finish(canvasElement);
  });
});
