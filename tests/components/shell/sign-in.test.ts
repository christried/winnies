import type { Mock } from "vitest";
import type { SignInProvider } from "../../../shared/utils/sign-in-provider";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import SignInButton from "../../../app/components/sign-in-button.vue";
import SignInMenu from "../../../app/components/sign-in-menu.vue";
import SignInPair from "../../../app/components/sign-in-pair.vue";
import { SIGN_IN_WORDS } from "../../../app/utils/sign-in-words";
import { SIGN_IN_PROVIDERS } from "../../../shared/utils/sign-in-provider";
import { finish, freezeSpinners, openMenu, settled } from "../support/component-checks";
import { mount } from "../support/mount";
import { realPointer } from "../support/real-pointer";
import { labelled, page, row } from "../support/ui-kit";
import { t } from "../support/words";

// The sign-in buttons (#574, spec #565; 03-components.md `provider-button`, frames 15b and 15c): each provider's button
// in its brand colour with its white mark, idle and busy, and the pair with one of them on its way, which dims the
// other. axe checks the white label on both fills in every variant's theme; the German tests check its words there.
// A nav's Sign in (#575): one button that opens a menu with both providers, and turns busy while any sign-in is on its way.

const spy = (args: unknown) => (args as { onSignIn: Mock<(...args: unknown[]) => unknown> }).onSignIn;

/**
 * Each provider's button at both sizes.
 * @param args the test's spy
 * @param busy the sign-ins are under way
 * @returns the render function
 */
function buttons(args: unknown, busy: boolean) {
  return () => page(
    "Sign in",
    ...SIGN_IN_PROVIDERS.map(provider => labelled(provider, row(
      h(SignInButton, {
        provider,
        busy,
        onSignIn: () => spy(args)(provider),
      }),
      h(SignInButton, {
        provider,
        busy,
        size: "lg",
        onSignIn: () => spy(args)(provider),
      }),
    ))),
  );
}

/**
 * The pair at both sizes, and in a column too narrow for both, where one stands under the other.
 * @param args the test's spy
 * @param signingInWith the provider the browser is leaving for
 * @returns the render function
 */
function pair(args: unknown, signingInWith?: SignInProvider) {
  return () => page(
    "Sign in, two providers",
    labelled("md", h(SignInPair, {
      signingInWith,
      onSignIn: spy(args),
    })),
    labelled("lg", h(SignInPair, {
      signingInWith,
      size: "lg",
      onSignIn: spy(args),
    })),
    labelled("narrow", h("div", { "data-narrow": "", "style": "width:300px" }, [
      h(SignInPair, {
        signingInWith,
        onSignIn: spy(args),
      }),
    ])),
  );
}

// The brands' own colours (#574): an independent record of them, not the button's classes.
const BRAND_FILLS: Record<SignInProvider, string> = {
  discord: "rgb(88, 101, 242)",
  twitch: "rgb(145, 70, 255)",
};

/**
 * A nav's Sign in at the right of a nav-wide row, as the navs place it.
 * @param args the test's spy
 * @param signingInWith the provider the browser is leaving for
 * @returns the render function
 */
function menu(args: unknown, signingInWith?: SignInProvider) {
  return () => page(
    "Sign in, a nav's menu",
    h("div", { style: "display:flex;justify-content:flex-end" }, [
      h(SignInMenu, {
        signingInWith,
        onSignIn: spy(args),
      }),
    ]),
  );
}

describe("Shell/Sign in", () => {
  it("idle", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(buttons(args, false)(), { motion: {} });
    const canvas = within(canvasElement);
    for (const provider of SIGN_IN_PROVIDERS) {
      const [md, lg] = canvas.getAllByRole("button", {
        name: t(SIGN_IN_WORDS[provider].signIn),
      });
      expect(md).toBeVisible();
      expect(lg).toBeVisible();
      // The mark is decoration: the word names the button.
      expect(md!.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      await userEvent.click(md!);
      expect(spy(args)).toHaveBeenLastCalledWith(provider);
    }
    expect(spy(args)).toHaveBeenCalledTimes(2);

    await finish(canvasElement);
  });

  it("busy", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(buttons(args, true)(), { motion: {} });
    const canvas = within(canvasElement);
    freezeSpinners(canvasElement);
    for (const provider of SIGN_IN_PROVIDERS) {
      for (const button of canvas.getAllByRole("button", {
        name: t(SIGN_IN_WORDS[provider].redirecting),
      })) {
        expect(button).toHaveAttribute("aria-busy", "true");
        // Still focusable while the page leaves, and a press does nothing.
        button.focus();
        expect(button).toHaveFocus();
        await userEvent.click(button);
      }
    }
    expect(spy(args)).not.toHaveBeenCalled();

    await finish(canvasElement);
  });

  it("pair", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(pair(args)(), { motion: {} });
    const canvas = within(canvasElement);
    const discord = canvas.getAllByRole("button", {
      name: t("account.signInWithDiscord"),
    });
    const twitch = canvas.getAllByRole("button", {
      name: t("account.signInWithTwitch"),
    });
    expect(discord).toHaveLength(3);
    expect(twitch).toHaveLength(3);

    // Side by side where they fit, Discord first; one under the other where they don't.
    expect(twitch[0]!.getBoundingClientRect().top).toBe(discord[0]!.getBoundingClientRect().top);
    expect(twitch[0]!.getBoundingClientRect().left).toBeGreaterThan(discord[0]!.getBoundingClientRect().right);
    expect(twitch[2]!.getBoundingClientRect().top).toBeGreaterThanOrEqual(discord[2]!.getBoundingClientRect().bottom);
    const narrow = canvasElement.querySelector<HTMLElement>("[data-narrow]")!;
    expect(narrow.scrollWidth).toBeLessThanOrEqual(narrow.clientWidth);

    await userEvent.click(twitch[0]!);
    expect(spy(args)).toHaveBeenLastCalledWith("twitch");
    await userEvent.click(discord[0]!);
    expect(spy(args)).toHaveBeenLastCalledWith("discord");

    await finish(canvasElement);
  });

  it("pair, one busy", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(pair(args, "twitch")(), { motion: {} });
    const canvas = within(canvasElement);
    freezeSpinners(canvasElement);
    for (const busy of canvas.getAllByRole("button", {
      name: t("account.redirectingToTwitch"),
    })) {
      expect(busy).toHaveAttribute("aria-busy", "true");
      await userEvent.click(busy);
    }
    // The other is dimmed and ignores presses (15c).
    for (const other of canvas.getAllByRole("button", {
      name: t("account.signInWithDiscord"),
    })) {
      expect(other).toBeDisabled();
      expect(Number(getComputedStyle(other).opacity)).toBeLessThan(1);
      await userEvent.click(other, { pointerEventsCheck: 0 });
    }
    expect(spy(args)).not.toHaveBeenCalled();

    await finish(canvasElement);
  });

  // Deutsch (spec #483): the buttons' words in German, in every variant's theme. The toolbar's language is German for
  // these tests alone.
  it("pair, auf Deutsch", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(pair(args)(), {
      motion: {},
      globals: { locale: "de" },
    });
    const canvas = within(canvasElement);
    expect(canvas.getAllByRole("button", { name: "Mit Discord anmelden" })).toHaveLength(3);
    expect(canvas.getAllByRole("button", { name: "Mit Twitch anmelden" })).toHaveLength(3);
    const narrow = canvasElement.querySelector<HTMLElement>("[data-narrow]")!;
    expect(narrow.scrollWidth).toBeLessThanOrEqual(narrow.clientWidth);

    await finish(canvasElement);
  });

  it("pair, one busy, auf Deutsch", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(pair(args, "discord")(), {
      motion: {},
      globals: { locale: "de" },
    });
    const canvas = within(canvasElement);
    freezeSpinners(canvasElement);
    expect(canvas.getAllByRole("button", { name: "Weiter zu Discord…" })).toHaveLength(3);
    for (const other of canvas.getAllByRole("button", { name: "Mit Twitch anmelden" }))
      expect(other).toBeDisabled();

    await finish(canvasElement);
  });

  it("menu", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(menu(args)(), { motion: {} });
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", {
      name: t("account.signIn"),
    });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    // A press opens it: both providers, Discord first, each reading its short words (#606) and named by its whole
    // sentence, which holds them.
    let open = await openMenu(trigger, t("account.signIn"));
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(within(open).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      "With Discord",
      "With Twitch",
    ]);
    await waitFor(() => expect(within(open).getByRole("menuitem", {
      name: t("account.signInWithDiscord"),
    })).toHaveFocus());

    // Each item is its provider's sign-in button, as the hero's pair draws it: the brand fill, the white word and the
    // white mark, which is decoration. Stacked, one full-width item under the other, inside the panel.
    const panelBox = open.getBoundingClientRect();
    const items = within(open).getAllByRole("menuitem");
    for (const [index, provider] of SIGN_IN_PROVIDERS.entries()) {
      const item = items[index]!;
      expect(getComputedStyle(item).backgroundColor).toBe(BRAND_FILLS[provider]);
      expect(getComputedStyle(item).color).toBe("rgb(255, 255, 255)");
      expect(item.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      const box = item.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(panelBox.left);
      expect(box.right).toBeLessThanOrEqual(panelBox.right);
    }
    expect(items[1]!.getBoundingClientRect().top).toBeGreaterThan(items[0]!.getBoundingClientRect().bottom);
    expect(items[1]!.getBoundingClientRect().width).toBe(items[0]!.getBoundingClientRect().width);
    expect(open.scrollWidth).toBeLessThanOrEqual(open.clientWidth);

    // Esc closes it and gives the focus back.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();
    expect(spy(args)).not.toHaveBeenCalled();

    // By keyboard: ArrowDown opens it on Discord, ArrowDown again reaches Twitch, Enter chooses it.
    await userEvent.keyboard("{ArrowDown}");
    open = await within(document.body).findByRole("menu", {
      name: t("account.signIn"),
    });
    await waitFor(() => expect(within(open).getByRole("menuitem", {
      name: t("account.signInWithDiscord"),
    })).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    expect(within(open).getByRole("menuitem", {
      name: t("account.signInWithTwitch"),
    })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(spy(args)).toHaveBeenLastCalledWith("twitch");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();

    // By pointer: Discord.
    open = await openMenu(trigger, t("account.signIn"));
    await userEvent.click(within(open).getByRole("menuitem", {
      name: t("account.signInWithDiscord"),
    }));
    expect(spy(args)).toHaveBeenLastCalledWith("discord");
    expect(spy(args)).toHaveBeenCalledTimes(2);

    // A real press, as a person's: the browser runs the menu's close before the item hears the click, and the item's
    // sign-in must still start (#575). The dispatched press above cannot catch that; the runner's own pointer can.
    const pointer = (await realPointer())!;
    open = await openMenu(trigger, t("account.signIn"));
    await pointer.click(within(open).getByRole("menuitem", {
      name: t("account.signInWithTwitch"),
    }));
    expect(spy(args)).toHaveBeenLastCalledWith("twitch");
    expect(spy(args)).toHaveBeenCalledTimes(3);

    // The picture, and axe, of the open menu.
    await openMenu(trigger, t("account.signIn"));
    await finish(canvasElement);
  });

  it("menu, busy", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(() => page(
      "Sign in, a nav's menu, busy",
      h("div", { style: "display:flex;flex-direction:column;gap:16px;align-items:flex-end" }, SIGN_IN_PROVIDERS.map(provider => h(SignInMenu, {
        signingInWith: provider,
        onSignIn: spy(args),
      }))),
    ), { motion: {} });
    const canvas = within(canvasElement);
    freezeSpinners(canvasElement);
    // While busy, the trigger wears the brand fill of the provider it redirects to, with white label and spinner, as
    // the hero's buttons do (#575).
    for (const provider of SIGN_IN_PROVIDERS) {
      const busy = canvas.getByRole("button", {
        name: t(SIGN_IN_WORDS[provider].redirecting),
      });
      expect(getComputedStyle(busy).backgroundColor).toBe(BRAND_FILLS[provider]);
      expect(getComputedStyle(busy).color).toBe("rgb(255, 255, 255)");
    }
    const trigger = canvas.getByRole("button", {
      name: t("account.redirectingToTwitch"),
    });
    expect(trigger).toHaveAttribute("aria-busy", "true");
    // Still focusable while the page leaves, and neither a press nor ArrowDown opens the menu.
    trigger.focus();
    expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    await userEvent.keyboard("{ArrowDown}");
    await settled();
    expect(within(document.body).queryByRole("menu")).toBeNull();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(spy(args)).not.toHaveBeenCalled();

    await finish(canvasElement);
  });

  // Deutsch (spec #483): the menu's words in German, in every variant's theme.
  it("menu, auf Deutsch", async () => {
    const args = {
      onSignIn: vi.fn(),
    };
    const canvasElement = await mount(menu(args)(), {
      motion: {},
      globals: { locale: "de" },
    });
    const trigger = within(canvasElement).getByRole("button", { name: "Anmelden" });
    const open = await openMenu(trigger, t("account.signIn"));
    expect(within(open).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual([
      "Mit Discord",
      "Mit Twitch",
    ]);
    // Named in full for assistive technology, and the words seen are part of the name.
    expect(within(open).getByRole("menuitem", { name: "Mit Discord anmelden" })).toBeVisible();
    expect(within(open).getByRole("menuitem", { name: "Mit Twitch anmelden" })).toBeVisible();

    await finish(canvasElement);
  });
});
