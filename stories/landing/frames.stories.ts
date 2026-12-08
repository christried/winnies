import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import { useState } from "../../.storybook/nuxt/stubs";
import LandingFooter from "../../app/components/landing/landing-footer.vue";
import LandingHero from "../../app/components/landing/landing-hero.vue";
import LandingNav from "../../app/components/landing/landing-nav.vue";
import LandingVideoFrame from "../../app/components/landing/landing-video-frame.vue";
import { finish } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { t } from "../support/words";

// The Landing's frame 19a so far (#458, spec #456): the nav, the hero at rest, the video frame (its poster slot, until the
// clip comes in #472) and the footer, as `layouts/showcase.vue` and `components/landing/landing-page.vue` lay them out.
// The sections between the video frame and the footer are later tickets'. Showcase whatever the toolbar's Dialect says,
// in its light and dark: the Landing speaks nothing else.
// The hero is at rest in every story, whichever runs first: its drop was had earlier in the page load, so the wordmark,
// the headline and the buttons are there at once (#639). The drop and the rise after it are the Hero motion story's.

const meta = {
  title: "Landing/Frames",
  tags: ["frame:showcase"],
  decorators: [withMotionSurface],
  globals: { dialect: "showcase" },
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onTheme: fn(),
    onMotion: fn(),
    onSignIn: fn(),
    onSection: fn(),
    onSignOut: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { onTheme: Spy; onMotion: Spy; onSignIn: Spy; onSection: Spy; onSignOut: Spy }
const spied = (args: unknown) => args as Spied;

/**
 * The Landing's page: the Showcase layout's 1440px frame with the nav, the hero in `main`, and the footer.
 * @param args the story's spies
 * @param signingInWith the provider the browser is leaving for, while a sign-in is under way
 * @param owner the signed-in Owner the Landing is shown to at `/home`, or null for a visitor at `/`
 * @returns the render function
 */
function landingFrame(args: unknown, signingInWith?: SignInProvider, owner: typeof OWNER | null = null, language: "en" | "de" = "en") {
  const { onTheme, onMotion, onSignIn, onSection, onSignOut } = spied(args);
  useState("landing:wordmark-dropped").value = true;
  const path = owner
    ? "/home"
    : "/";
  return () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h(LandingNav, {
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      language,
      signingInWith,
      path,
      current: "top",
      user: owner,
      onTheme,
      onMotion,
      onSignIn,
      onSection,
      onSignOut,
    }),
    h("main", [
      h(LandingHero, {
        signingInWith,
        owner: Boolean(owner),
        onSignIn,
      }),
      h(LandingVideoFrame, { reduced: false }),
    ]),
    h(LandingFooter, { version: VERSION }),
  ]);
}

const BANNED = /\bfree\b|\bbeta\b|\bsoon\b|desktop only|a day\b/i;

export const Landing: Story = {
  render: args => landingFrame(args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    const banner = within(canvas.getByRole("banner"));
    const main = within(canvas.getByRole("main"));
    const footer = within(canvas.getByRole("contentinfo"));

    expect(banner.getByRole("link", {
      name: t("nav.wordmarkHome"),
    })).toHaveAttribute("href", "/");
    // The section links (#532): Home to the page itself, the others plain hash links, Home marked at the top.
    const sections = within(banner.getByRole("navigation", {
      name: t("nav.main"),
    }));
    const links = [
      [
        t("nav.sections.home"),
        "/",
      ],
      [
        t("nav.sections.howItWorks"),
        "#how-it-works",
      ],
      [
        t("nav.sections.exampleRun"),
        "#example-run",
      ],
      [
        t("nav.sections.getStarted"),
        "#get-started",
      ],
    ] as const;
    for (const [name, href] of links)
      expect(sections.getByRole("link", { name })).toHaveAttribute("href", href);
    expect(sections.getByRole("link", {
      name: t("nav.sections.home"),
    })).toHaveAttribute("aria-current", "location");
    expect(sections.getByRole("link", {
      name: t("nav.sections.exampleRun"),
    })).not.toHaveAttribute("aria-current");
    expect(main.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
    expect(main.getByText(t("landing.hero.headline"))).toBeVisible();
    // The hero says only the wordmark, the headline and Sign in (#529): no paragraph under the headline.
    const hero = canvasElement.querySelector("main section")!;
    expect([
      ...hero.querySelectorAll("p"),
    ].map(p => p.textContent!.trim())).toEqual([
      t("landing.hero.headline"),
    ]);
    // The five chips around Winniebert, each something the page shows again below, and all of them hidden from
    // assistive technology.
    const chips = [
      ...hero.querySelectorAll<HTMLElement>("[data-hero-chip]"),
    ];
    expect(chips.map(chip => chip.textContent!.replace(/\s+/g, " ").trim())).toEqual([
      "3:12:44",
      "87 / 120",
      "Live",
      t("landing.hero.won", { won: 5, total: 8 }),
      "1:04:19",
    ]);
    for (const chip of chips)
      expect(chip).toHaveAttribute("aria-hidden", "true");
    expect(chips[4]!.querySelector("[data-face]")).not.toBeNull();
    for (const name of [
      t("footer.home"),
      t("footer.imprint"),
      t("footer.privacy"),
      "Changelog",
      t("footer.reportIssue"),
    ])
      expect(footer.getByRole("link", { name })).toBeVisible();
    expect(footer.getByText(`winnies v${VERSION}`)).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    // Every control in reading order: the nav's three, the hero's two sign-ins and Winniebert (#468), the footer's links.
    const order = [
      banner.getByRole("link", {
        name: t("nav.wordmarkHome"),
      }),
      ...links.map(([name]) => sections.getByRole("link", { name })),
      banner.getByRole("button", {
        name: t("settings.name"),
      }),
      banner.getByRole("button", {
        name: t("account.signIn"),
      }),
      main.getByRole("button", {
        name: t("account.signInWithDiscord"),
      }),
      main.getByRole("button", {
        name: t("account.signInWithTwitch"),
      }),
      main.getByRole("button", {
        name: t("common.boopWinniebert"),
      }),
      footer.getByRole("link", {
        name: t("footer.home"),
      }),
      footer.getByRole("link", {
        name: t("footer.imprint"),
      }),
    ];
    for (const control of order) {
      await userEvent.tab();
      expect(control).toHaveFocus();
      expect(getComputedStyle(control).outlineStyle).toBe("solid");
    }

    await userEvent.click(main.getByRole("button", {
      name: t("account.signInWithDiscord"),
    }));
    // The nav's Sign in opens a menu with both (#575).
    await userEvent.click(banner.getByRole("button", {
      name: t("account.signIn"),
    }));
    await userEvent.click(await within(document.body).findByRole("menuitem", {
      name: t("account.signInWithDiscord"),
    }));
    expect(spied(args).onSignIn).toHaveBeenCalledTimes(2);
    // The hero's two and the menu say which one was chosen (#574, #575).
    expect(spied(args).onSignIn).toHaveBeenNthCalledWith(1, "discord");
    expect(spied(args).onSignIn).toHaveBeenNthCalledWith(2, "discord");
    await userEvent.click(main.getByRole("button", {
      name: t("account.signInWithTwitch"),
    }));
    expect(spied(args).onSignIn).toHaveBeenLastCalledWith("twitch");

    // A press asks the page to go to the section, and the story's frame stays where it is.
    await userEvent.click(sections.getByRole("link", {
      name: t("nav.sections.exampleRun"),
    }));
    expect(spied(args).onSection).toHaveBeenCalledWith("example-run");

    await finish(canvasElement);
  },
};

// The Landing as a signed-in Owner sees it at `/home` (#533): "My Winnies" where a visitor has the sign-ins, in
// the nav and the hero, and the avatar with Sign out. No Winnie picker, Create Winnie or Share.
export const Owner: Story = {
  render: args => landingFrame(args, undefined, OWNER),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    const banner = within(canvas.getByRole("banner"));
    const main = within(canvas.getByRole("main"));
    const sections = within(banner.getByRole("navigation", {
      name: t("nav.main"),
    }));

    // The wordmark and Home lead to the Owner's Landing; the sections are plain hash links as on `/`.
    expect(banner.getByRole("link", {
      name: t("nav.wordmarkHome"),
    })).toHaveAttribute("href", "/home");
    expect(sections.getByRole("link", {
      name: t("nav.sections.home"),
    })).toHaveAttribute("href", "/home");
    expect(sections.getByRole("link", {
      name: t("nav.sections.exampleRun"),
    })).toHaveAttribute("href", "#example-run");

    for (const part of [banner, main]) {
      expect(part.getByRole("link", {
        name: t("common.myWinnies"),
      })).toHaveAttribute("href", "/");
      for (const name of [
        t("account.signIn"),
        t("account.signInWithDiscord"),
        t("account.signInWithTwitch"),
      ])
        expect(part.queryByRole("button", { name })).toBeNull();
    }
    // The hero's "My Winnies" doesn't wiggle: nothing holds it for the nudge.
    expect(canvasElement.querySelector("[data-nudge]")).toBeNull();

    for (const name of [
      t("nav.createWinnie"),
      t("workspace.share.button"),
      /^Switch Winnie/,
    ])
      expect(banner.queryByRole("button", { name })).toBeNull();

    // Every control of the nav and the hero's in reading order.
    const order = [
      banner.getByRole("link", {
        name: t("nav.wordmarkHome"),
      }),
      sections.getByRole("link", {
        name: t("nav.sections.home"),
      }),
      sections.getByRole("link", {
        name: t("nav.sections.howItWorks"),
      }),
      sections.getByRole("link", {
        name: t("nav.sections.exampleRun"),
      }),
      sections.getByRole("link", {
        name: t("nav.sections.getStarted"),
      }),
      banner.getByRole("button", {
        name: t("settings.name"),
      }),
      banner.getByRole("link", {
        name: t("common.myWinnies"),
      }),
      banner.getByRole("button", {
        name: t("account.label", { name: OWNER.name }),
      }),
      main.getByRole("link", {
        name: t("common.myWinnies"),
      }),
    ];
    for (const control of order) {
      await userEvent.tab();
      expect(control).toHaveFocus();
    }

    // The avatar's menu signs out.
    await userEvent.click(banner.getByRole("button", {
      name: t("account.label", { name: OWNER.name }),
    }));
    await userEvent.click(within(document.body).getByRole("menuitem", {
      name: t("account.signOut"),
    }));
    expect(spied(args).onSignOut).toHaveBeenCalledTimes(1);
    expect(spied(args).onSignIn).not.toHaveBeenCalled();

    await finish(canvasElement);
  },
};

// The nav's Sign in is busy too, whichever button of the page was pressed (#575).
export const Redirecting: Story = {
  render: args => landingFrame(args, "discord"),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    const busy = [
      within(canvas.getByRole("banner")).getByRole("button", {
        name: t("account.redirectingToDiscord"),
      }),
      within(canvas.getByRole("main")).getByRole("button", {
        name: t("account.redirectingToDiscord"),
      }),
    ];
    for (const button of busy) {
      expect(button).toHaveAttribute("aria-busy", "true");
      // Still focusable while it waits for Discord, and a press does nothing.
      button.focus();
      expect(button).toHaveFocus();
      await userEvent.click(button);
    }
    // The other provider's button is dimmed and takes no press (15c).
    const other = within(canvas.getByRole("main")).getByRole("button", {
      name: t("account.signInWithTwitch"),
    });
    expect(other).toBeDisabled();
    await userEvent.click(other, { pointerEventsCheck: 0 });
    expect(spied(args).onSignIn).not.toHaveBeenCalled();

    await finish(canvasElement);
  },
};

// Deutsch (spec #483, #546): the hero and the video frame speak the reader's language; the chips' numbers stay as they
// are. The toolbar's language is German for this story alone.
export const LandingDeutsch: Story = {
  globals: { locale: "de" },
  render: args => landingFrame(args, undefined, null, "de"),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const main = within(canvas.getByRole("main"));

    expect(main.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
    expect(main.getByText("Challenge-Runs, aber als Party.")).toBeVisible();
    expect(main.getByRole("button", { name: "Mit Discord anmelden" })).toBeVisible();
    const hero = canvasElement.querySelector("main section")!;
    expect([
      ...hero.querySelectorAll<HTMLElement>("[data-hero-chip]"),
    ].map(chip => chip.textContent!.replace(/\s+/g, " ").trim())).toEqual([
      "3:12:44",
      "87 / 120",
      "Live",
      "5 / 8 won",
      "1:04:19",
    ]);
    expect(main.getByRole("region", { name: "Winnies in Aktion, Video" })).toBeVisible();
    // The progress chip's "won" is the one English word that stays (#638).
    expect(canvasElement.textContent).not.toMatch(/make it a party/);

    await finish(canvasElement);
  },
};
