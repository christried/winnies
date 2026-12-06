import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import SignInButton from "../../app/components/sign-in-button.vue";
import SignInPair from "../../app/components/sign-in-pair.vue";
import { SIGN_IN_WORDS } from "../../app/utils/sign-in-words";
import { SIGN_IN_PROVIDERS } from "../../shared/utils/sign-in-provider";
import { finish, freezeSpinners } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { labelled, page, row } from "../support/ui-kit";
import { t } from "../support/words";

// The sign-in buttons (#574, spec #565; 03-components.md `provider-button`, frames 15b and 15c): each provider's button
// in its brand colour with its white mark, idle and busy, and the pair with one of them on its way, which dims the
// other. axe checks the white label on both fills in every variant's theme; the German stories check its words there.

const meta = {
  title: "Shell/Sign in",
  decorators: [withMotionSurface],
  args: {
    onSignIn: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const spy = (args: unknown) => (args as { onSignIn: ReturnType<typeof fn> }).onSignIn;

/**
 * Each provider's button at both sizes.
 * @param args the story's spy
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
 * @param args the story's spy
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

export const Idle: Story = {
  render: args => buttons(args, false)(),
  async play({ args, canvasElement }) {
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
  },
};

export const Busy: Story = {
  render: args => buttons(args, true)(),
  async play({ args, canvasElement }) {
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
  },
};

export const Pair: Story = {
  render: args => pair(args)(),
  async play({ args, canvasElement }) {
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
  },
};

export const PairOneBusy: Story = {
  render: args => pair(args, "twitch")(),
  async play({ args, canvasElement }) {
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
  },
};

// Deutsch (spec #483): the buttons' words in German, in every variant's theme. The toolbar's language is German for
// these stories alone.
export const PairDeutsch: Story = {
  globals: { locale: "de" },
  render: args => pair(args)(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getAllByRole("button", { name: "Mit Discord anmelden" })).toHaveLength(3);
    expect(canvas.getAllByRole("button", { name: "Mit Twitch anmelden" })).toHaveLength(3);
    const narrow = canvasElement.querySelector<HTMLElement>("[data-narrow]")!;
    expect(narrow.scrollWidth).toBeLessThanOrEqual(narrow.clientWidth);

    await finish(canvasElement);
  },
};

export const PairOneBusyDeutsch: Story = {
  globals: { locale: "de" },
  render: args => pair(args, "discord")(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    freezeSpinners(canvasElement);
    expect(canvas.getAllByRole("button", { name: "Weiter zu Discord…" })).toHaveLength(3);
    for (const other of canvas.getAllByRole("button", { name: "Mit Twitch anmelden" }))
      expect(other).toBeDisabled();

    await finish(canvasElement);
  },
};
