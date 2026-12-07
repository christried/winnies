import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import LandingFinalCall from "../../app/components/landing/landing-final-call.vue";
import LandingHowItWorks from "../../app/components/landing/landing-how-it-works.vue";
import { finish } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { control, endsWith, t } from "../support/words";

// The Landing's two sections of plain content (#461, spec #456, frame 19a; #528): How it works and the final call.
// Each is a frame of its own here, the way `components/landing/landing-page.vue` lays it out in the Showcase layout's
// 1440px column. Showcase whatever the toolbar's Dialect says, in its light and dark.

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
function inMain(section: typeof LandingHowItWorks | typeof LandingFinalCall, props: Record<string, unknown> = {}) {
  return () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("main", [
      h(section, props),
    ]),
  ]);
}

/**
 * The games of the rows in How it works' picture of a Winnie, top to bottom.
 * @param canvasElement the story's canvas
 * @returns each row's game
 */
function winnieRowGames(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll("[data-winnie-row] [data-game]"),
  ].map(el => el.textContent!.trim());
}

// What no copy of the Landing says (#187, #189, #191, spec #456): free, beta, soon, the daily cap, 50 Challenges, a demo.
const BANNED = /\bfree\b|\bbeta\b|\bsoon\b|desktop only|a day\b|up to \d+|\b50 Challenges|\bidle\b|\bnini\b/i;

export const HowItWorks: Story = {
  render: () => inMain(LandingHowItWorks)(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    // A plain heading (#528): no pill above it that says the same words again.
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("nav.sections.howItWorks"),
    })).toBeVisible();
    expect(canvas.getAllByText(t("nav.sections.howItWorks"))).toHaveLength(1);
    expect(canvas.getByText(t("landing.howItWorks.lead"), { exact: true })).toBeVisible();

    // A Challenge: its own card, with a Counter and a Won toggle that work, and the legend of the picture.
    const challenge = within(canvas.getByRole("article", {
      name: t("landing.howItWorks.challenge.title"),
    }));
    expect(challenge.getByRole("heading", {
      level: 3,
      name: t("landing.howItWorks.challenge.title"),
    })).toBeVisible();
    const legend = within(challenge.getByRole("list", {
      name: t("landing.howItWorks.challenge.partsLabel"),
    }));
    expect(legend.getAllByRole("listitem").map(item => item.textContent)).toEqual([
      expect.stringContaining(t("workspace.fields.game")),
      expect.stringContaining(t("workspace.fields.winCondition")),
      expect.stringContaining(t("workspace.fields.counter")),
      expect.stringContaining(t("ui.timer.challenge")),
      expect.stringContaining(t("landing.howItWorks.challenge.parts.wonToggle")),
    ]);

    // Its picture is the Example run's Fortnite, "Ranked Duos" at 1 of 2: one press of + wins it, one of - un-wins it.
    expect(challenge.getByText("Fortnite")).toBeVisible();
    expect(challenge.getByText("Ranked Duos")).toBeVisible();
    // Its Challenge Timer is the sample Fortnite's, as the Example run shows it.
    expect(challenge.getByText("2:13:44")).toBeVisible();
    const count = challenge.getByRole("textbox", {
      name: t("ui.counter.countFor", { subject: "Ranked Duos" }),
    });
    expect(count).toHaveValue("1");
    await userEvent.click(challenge.getByRole("button", {
      name: t("ui.counter.increaseFor", { subject: "Ranked Duos" }),
    }));
    expect(count).toHaveValue("2");
    expect(challenge.getByRole("switch", {
      name: control("ui.winToggle.wonUndo", "Fortnite"),
    })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(challenge.getByRole("button", {
      name: t("ui.counter.decreaseFor", { subject: "Ranked Duos" }),
    }));
    expect(count).toHaveValue("1");

    const win = challenge.getByRole("switch", {
      name: control("ui.winToggle.markWon", "Fortnite"),
    });
    expect(win).toHaveAttribute("aria-checked", "false");
    await userEvent.click(win);
    const undo = challenge.getByRole("switch", {
      name: control("ui.winToggle.wonUndo", "Fortnite"),
    });
    expect(undo).toHaveAttribute("aria-checked", "true");
    // As in the Workspace: winning fills the Counter, and un-winning sets it one below its Target, as the tooltip says
    expect(count).toHaveValue("2");
    await userEvent.click(undo);
    expect(challenge.getByRole("switch", {
      name: control("ui.winToggle.markWon", "Fortnite"),
    })).toHaveAttribute("aria-checked", "false");
    expect(count).toHaveValue("1");

    // A Winnie: the glossary's words, no cap on the list.
    const winnie = within(canvas.getByRole("article", {
      name: t("landing.howItWorks.winnie.title"),
    }));
    expect(winnie.getByRole("heading", {
      level: 3,
      name: t("landing.howItWorks.winnie.title"),
    })).toBeVisible();
    expect(winnie.getByText(t("landing.howItWorks.winnie.body"))).toBeVisible();
    const parts = within(winnie.getByRole("list", {
      name: t("landing.howItWorks.winnie.partsLabel"),
    }));
    expect(parts.getAllByRole("listitem")).toHaveLength(4);
    expect(parts.getAllByRole("listitem")[0]).toHaveTextContent(endsWith(`${t("landing.howItWorks.winnie.parts.name")} ${t("landing.howItWorks.winnie.parts.nameWhat")}`));
    // Its picture: three of the Example run's sample Challenges (#576), Overwatch running, Pratfall Ready and
    // Counter-Strike 2 Won, under the sample's Total Timer.
    expect(winnieRowGames(canvasElement)).toEqual(["Overwatch", "Pratfall", "Counter-Strike 2"]);
    expect(winnie.getByText("20:49:40")).toBeVisible();

    // No closing card under the two (#528).
    expect(canvas.queryByText("Challenges get Won")).toBeNull();
    expect(canvas.queryByText("Winnies get Complete")).toBeNull();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    await finish(canvasElement);
  },
};

export const FinalCall: Story = {
  render: args => inMain(LandingFinalCall, {
    onSignIn: signInSpy(args),
  }),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("landing.finalCall.title"),
    })).toBeVisible();
    expect(canvas.getByText(t("landing.finalCall.lead"), { exact: true })).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    // Both sign-ins, Discord first, and each says which one was pressed (#574).
    await userEvent.click(canvas.getByRole("button", {
      name: t("account.signInWithDiscord"),
    }));
    expect(signInSpy(args)).toHaveBeenLastCalledWith("discord");
    await userEvent.click(canvas.getByRole("button", {
      name: t("account.signInWithTwitch"),
    }));
    expect(signInSpy(args)).toHaveBeenLastCalledWith("twitch");
    expect(signInSpy(args)).toHaveBeenCalledTimes(2);

    await finish(canvasElement);
  },
};

// For a signed-in Owner at `/home` (#533): "My Winnies", a link to the Workspace, where a visitor has Sign in.
export const FinalCallOwner: Story = {
  render: args => inMain(LandingFinalCall, {
    owner: true,
    onSignIn: signInSpy(args),
  }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("landing.finalCall.title"),
    })).toBeVisible();
    expect(canvas.getByRole("link", {
      name: t("common.myWinnies"),
    })).toHaveAttribute("href", "/");
    for (const name of [
      t("account.signInWithDiscord"),
      t("account.signInWithTwitch"),
    ])
      expect(canvas.queryByRole("button", { name })).toBeNull();
    expect(canvasElement.textContent).not.toMatch(BANNED);

    await finish(canvasElement);
  },
};

export const FinalCallRedirecting: Story = {
  render: args => inMain(LandingFinalCall, {
    signingInWith: "twitch",
    onSignIn: signInSpy(args),
  }),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);

    const button = canvas.getByRole("button", {
      name: t("account.redirectingToTwitch"),
    });
    expect(button).toHaveAttribute("aria-busy", "true");
    // Still focusable while it waits for Twitch, and a press does nothing.
    button.focus();
    expect(button).toHaveFocus();
    await userEvent.click(button);
    // The other provider's button is dimmed and takes no press (15c).
    const other = canvas.getByRole("button", {
      name: t("account.signInWithDiscord"),
    });
    expect(other).toBeDisabled();
    await userEvent.click(other, { pointerEventsCheck: 0 });
    expect(signInSpy(args)).not.toHaveBeenCalled();

    await finish(canvasElement);
  },
};

// Deutsch (spec #483, #546): both sections speak the reader's language; the sample's game and Win Condition stay as
// they are, as an Owner typed them. The toolbar's language is German for these stories alone.
export const HowItWorksDeutsch: Story = {
  globals: { locale: "de" },
  render: () => inMain(LandingHowItWorks)(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", { level: 2, name: "So funktioniert’s" })).toBeVisible();
    expect(canvas.getByText("Eine Winnie ist der Run. Eine Challenge ist ein Spiel darin und der Rest sind Timer.", { exact: true })).toBeVisible();

    const challenge = within(canvas.getByRole("article", { name: "Eine Challenge" }));
    expect(challenge.getByText(/Probier den Zähler aus\.$/)).toBeVisible();
    const legend = within(challenge.getByRole("list", { name: "Teile einer Challenge" }));
    expect(legend.getAllByRole("listitem").map(item => item.textContent)).toEqual([
      "Spiel Pflicht. Jedes Spiel, jede Länge.",
      "Siegbedingung Optional. Was „geschafft“ heißt.",
      "Zähler Optional. Stand / Ziel, zum Eintippen.",
      "Challenge-Timer Ihre eigene Stoppuhr.",
      "Gewonnen-Schalter Umlegen, wenn du’s geschafft hast.",
    ].map(text => expect.stringContaining(text)));
    // The sample is the same in both languages: its game and its Win Condition.
    expect(challenge.getByText(/einen Zähler wie 1 \/ 2 Siege\./)).toBeVisible();
    expect(challenge.getByText("Fortnite")).toBeVisible();
    expect(challenge.getByText("Ranked Duos")).toBeVisible();
    // Its Challenge Timer is the sample Fortnite's, as the Example run shows it.
    expect(challenge.getByText("2:13:44")).toBeVisible();
    expect(challenge.getByRole("textbox", { name: "Zählerstand für Ranked Duos" })).toHaveValue("1");
    expect(challenge.getByRole("switch", { name: "Als gewonnen markieren, Fortnite" })).toBeVisible();

    const winnie = within(canvas.getByRole("article", { name: "Eine Winnie" }));
    expect(winnie.getByText(/^Dein ganzer Run\./)).toBeVisible();
    expect(winnie.getByText("Kitty vs. the world")).toBeVisible();
    expect(winnie.getByText("3 / 8 gewonnen · 38 %")).toBeVisible();
    expect(winnie.getByText("Läuft")).toBeVisible();
    expect(winnie.getByText("Gewonnen")).toBeVisible();
    expect(winnie.getByText("+ 5 weitere Challenges")).toBeVisible();
    // The Example run's sample, in the same words as in English.
    expect(winnieRowGames(canvasElement)).toEqual(["Overwatch", "Pratfall", "Counter-Strike 2"]);
    const parts = within(winnie.getByRole("list", { name: "Teile einer Winnie" }));
    expect(parts.getAllByRole("listitem")[0]).toHaveTextContent(/Name 1 bis 30 Zeichen\.$/);
    expect(parts.getAllByRole("listitem")[3]).toHaveTextContent(/Challenges Angepinnte oben, gewonnene sinken nach unten\.$/);

    expect(canvasElement.textContent).not.toMatch(/How it works|A Challenge|A Winnie|Parts of|more Challenges|\bwon\b/);

    await finish(canvasElement);
  },
};

export const FinalCallDeutsch: Story = {
  globals: { locale: "de" },
  render: args => inMain(LandingFinalCall, {
    onSignIn: signInSpy(args),
  }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);

    expect(canvas.getByRole("heading", { level: 2, name: "Deine erste Winnie ist nur 30 Sekunden entfernt" })).toBeVisible();
    expect(canvas.getByText("Anmelden, benennen, ein Spiel eintragen, Start drücken.", { exact: true })).toBeVisible();
    expect(canvas.getByRole("button", { name: "Mit Discord anmelden" })).toBeVisible();
    expect(canvas.getByRole("button", { name: "Mit Twitch anmelden" })).toBeVisible();

    await finish(canvasElement);
  },
};
