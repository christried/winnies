import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import LandingFooter from "../../app/components/landing/landing-footer.vue";
import LandingHero from "../../app/components/landing/landing-hero.vue";
import LandingNav from "../../app/components/landing/landing-nav.vue";
import LandingVideoFrame from "../../app/components/landing/landing-video-frame.vue";
import { finish } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { OWNER, VERSION } from "../support/shell-fixtures";

// The Landing's frame 19a so far (#458, spec #456): the nav, the hero at rest, the video frame (its poster slot, until the
// clip comes in #472) and the footer, as `layouts/showcase.vue` and `components/landing/landing-page.vue` lay them out.
// The sections between the video frame and the footer are later tickets'. Showcase whatever the toolbar's Dialect says,
// in its light and dark: the Landing speaks nothing else.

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
 * @param signingIn a sign-in is under way
 * @param owner the signed-in Owner the Landing is shown to at `/home`, or null for a visitor at `/`
 * @returns the render function
 */
function landingFrame(args: unknown, signingIn: boolean, owner: typeof OWNER | null = null, language: "en" | "de" = "en") {
  const { onTheme, onMotion, onSignIn, onSection, onSignOut } = spied(args);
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
      signingIn,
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
        signingIn,
        owner: Boolean(owner),
        onSignIn,
      }),
      h(LandingVideoFrame, { reduced: false }),
    ]),
    h(LandingFooter, { version: VERSION }),
  ]);
}

const BANNED = /twitch|\bfree\b|\bbeta\b|\bsoon\b|desktop only|a day\b/i;

export const Landing: Story = {
  render: args => landingFrame(args, false),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    const banner = within(canvas.getByRole("banner"));
    const main = within(canvas.getByRole("main"));
    const footer = within(canvas.getByRole("contentinfo"));

    expect(banner.getByRole("link", { name: "winnies, home" })).toHaveAttribute("href", "/");
    // The section links (#532): Home to the page itself, the others plain hash links, Home marked at the top.
    const sections = within(banner.getByRole("navigation", { name: "Main" }));
    const links = [
      ["Home", "/"],
      ["How it works", "#how-it-works"],
      ["Example run", "#example-run"],
      ["Get started", "#get-started"],
    ] as const;
    for (const [name, href] of links)
      expect(sections.getByRole("link", { name })).toHaveAttribute("href", href);
    expect(sections.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "location");
    expect(sections.getByRole("link", { name: "Example run" })).not.toHaveAttribute("aria-current");
    expect(main.getByRole("heading", { level: 1, name: "winnies" })).toBeVisible();
    expect(main.getByText("Challenge runs, but make it a party.")).toBeVisible();
    // The hero says only the wordmark, the headline and Sign in (#529): no paragraph under the headline.
    const hero = canvasElement.querySelector("main section")!;
    expect([
      ...hero.querySelectorAll("p"),
    ].map(p => p.textContent!.trim())).toEqual(["Challenge runs, but make it a party."]);
    // The five chips around Winniebert, each something the page shows again below, and all of them hidden from
    // assistive technology.
    const chips = [
      ...hero.querySelectorAll<HTMLElement>("[data-hero-chip]"),
    ];
    expect(chips.map(chip => chip.textContent!.replace(/\s+/g, " ").trim())).toEqual([
      "3:12:44",
      "87 / 120",
      "Live",
      "5 / 8 won",
      "1:04:19",
    ]);
    for (const chip of chips)
      expect(chip).toHaveAttribute("aria-hidden", "true");
    expect(chips[4]!.querySelector("[data-face]")).not.toBeNull();
    for (const name of [
      "Home",
      "Imprint",
      "Privacy Policy",
      "Changelog",
      "Report an issue",
    ])
      expect(footer.getByRole("link", { name })).toBeVisible();
    expect(footer.getByText(`winnies v${VERSION}`)).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    // Every control in reading order: the nav's three, the hero's sign-in and Winniebert (#468), the footer's links.
    const order = [
      banner.getByRole("link", { name: "winnies, home" }),
      ...links.map(([name]) => sections.getByRole("link", { name })),
      banner.getByRole("button", { name: "Settings" }),
      banner.getByRole("button", { name: "Sign in with Discord" }),
      main.getByRole("button", { name: "Sign in with Discord" }),
      main.getByRole("button", { name: "Boop Winniebert" }),
      footer.getByRole("link", { name: "Home" }),
      footer.getByRole("link", { name: "Imprint" }),
    ];
    for (const control of order) {
      await userEvent.tab();
      expect(control).toHaveFocus();
      expect(getComputedStyle(control).outlineStyle).toBe("solid");
    }

    await userEvent.click(main.getByRole("button", { name: "Sign in with Discord" }));
    await userEvent.click(banner.getByRole("button", { name: "Sign in with Discord" }));
    expect(spied(args).onSignIn).toHaveBeenCalledTimes(2);

    // A press asks the page to go to the section, and the story's frame stays where it is.
    await userEvent.click(sections.getByRole("link", { name: "Example run" }));
    expect(spied(args).onSection).toHaveBeenCalledWith("example-run");

    await finish(canvasElement);
  },
};

// The Landing as a signed-in Owner sees it at `/home` (#533): "My Winnies" where a visitor has Sign in with Discord, in
// the nav and the hero, and the avatar with Sign out. No Winnie picker, Create Winnie or Share.
export const Owner: Story = {
  render: args => landingFrame(args, false, OWNER),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    const banner = within(canvas.getByRole("banner"));
    const main = within(canvas.getByRole("main"));
    const sections = within(banner.getByRole("navigation", { name: "Main" }));

    // The wordmark and Home lead to the Owner's Landing; the sections are plain hash links as on `/`.
    expect(banner.getByRole("link", { name: "winnies, home" })).toHaveAttribute("href", "/home");
    expect(sections.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/home");
    expect(sections.getByRole("link", { name: "Example run" })).toHaveAttribute("href", "#example-run");

    for (const part of [banner, main]) {
      expect(part.getByRole("link", { name: "My Winnies" })).toHaveAttribute("href", "/");
      expect(part.queryByRole("button", { name: "Sign in with Discord" })).toBeNull();
    }
    // The hero's "My Winnies" doesn't wiggle: nothing holds it for the nudge.
    expect(canvasElement.querySelector("[data-nudge]")).toBeNull();

    for (const name of ["Create Winnie", "Share", /^Switch Winnie/])
      expect(banner.queryByRole("button", { name })).toBeNull();

    // Every control of the nav and the hero's in reading order.
    const order = [
      banner.getByRole("link", { name: "winnies, home" }),
      sections.getByRole("link", { name: "Home" }),
      sections.getByRole("link", { name: "How it works" }),
      sections.getByRole("link", { name: "Example run" }),
      sections.getByRole("link", { name: "Get started" }),
      banner.getByRole("button", { name: "Settings" }),
      banner.getByRole("link", { name: "My Winnies" }),
      banner.getByRole("button", { name: `Account, ${OWNER.name}` }),
      main.getByRole("link", { name: "My Winnies" }),
    ];
    for (const control of order) {
      await userEvent.tab();
      expect(control).toHaveFocus();
    }

    // The avatar's menu signs out.
    await userEvent.click(banner.getByRole("button", { name: `Account, ${OWNER.name}` }));
    await userEvent.click(within(document.body).getByRole("menuitem", { name: "Sign out" }));
    expect(spied(args).onSignOut).toHaveBeenCalledTimes(1);
    expect(spied(args).onSignIn).not.toHaveBeenCalled();

    await finish(canvasElement);
  },
};

export const Redirecting: Story = {
  render: args => landingFrame(args, true),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    const busy = [
      within(canvas.getByRole("banner")).getByRole("button", { name: "Redirecting to Discord…" }),
      within(canvas.getByRole("main")).getByRole("button", { name: "Redirecting to Discord…" }),
    ];
    for (const button of busy) {
      expect(button).toHaveAttribute("aria-busy", "true");
      // Still focusable while it waits for Discord, and a press does nothing.
      button.focus();
      expect(button).toHaveFocus();
      await userEvent.click(button);
    }
    expect(spied(args).onSignIn).not.toHaveBeenCalled();

    await finish(canvasElement);
  },
};

// Deutsch (spec #483, #546): the hero and the video frame speak the reader's language; the chips' numbers stay as they
// are. The toolbar's language is German for this story alone.
export const LandingDeutsch: Story = {
  globals: { locale: "de" },
  render: args => landingFrame(args, false, null, "de"),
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
      "5 / 8 gewonnen",
      "1:04:19",
    ]);
    expect(main.getByRole("region", { name: "Winnies in Aktion, Video" })).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(/make it a party|\bwon\b/);

    await finish(canvasElement);
  },
};
