import type { MadeCopy } from "../../../app/utils/play-myself-prompt";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import SharedPlayMyselfPrompt from "../../../app/components/shared/play-myself-prompt.vue";
import SharedHeader from "../../../app/components/shared/shared-header.vue";
import { playMyselfPrompt } from "../../../app/utils/play-myself-prompt";
import { finish, openNameDialog, parkPointer, settled } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { i18n } from "../support/i18n";
import { mount } from "../support/mount";
import { expectSheet } from "../support/phone";
import { sharedPage } from "../support/shared-frame";
import { CURRENT_WINNIE, SHARE_URL } from "../support/shell-fixtures";
import { t } from "../support/words";

// Play this myself! signed in (#489), frames 04b, 04f, 04g and 04h: the header's button opens the prompt over the Shared
// View, each test ending in its frame's state, reached the way a Viewer reaches it. The prompt is the product's
// (`playMyselfPrompt`); its request is a fixture.
// Signed out (#492), frames 04c, 04d and 04e: the sign-in the prompt offers, its redirecting state, and the form the
// Viewer finds once back, with the chip that names them.

const NAME = CURRENT_WINNIE.name;

const LONG_NAME = `${NAME}: the rematch edition`;

const PLAY = "Play this myself!";

/** The confirm's name: it is held for one second (#509). */
const CONFIRM = "Make my copy, hold to confirm";

/** The snapshot as the prompt reads it: a Briefing, and eight Challenges, one Pinned, three with a Counter, two with a note. */
const SOURCE = {
  // A Copy carries the Briefing (#740)
  briefing: "Download everything first.",
  challenges: [
    { pinned: true, target: 0, note: "Pantheon 5 counts." },
    { pinned: false, target: 120, note: null },
    { pinned: false, target: 19, note: "Pantheon 5 counts." },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 0, note: null },
    { pinned: false, target: 150, note: null },
  ],
};

/**
 * The server makes the Copy.
 * @param name the name the prompt sends
 * @returns the Copy
 */
async function copied(name: string): Promise<MadeCopy> {
  return { id: "winnie-copy", name, challengeCount: SOURCE.challenges.length };
}

/**
 * The server never answers: the prompt stays locked.
 * @returns a promise that never settles
 */
function hanging(): Promise<never> {
  return new Promise(() => {});
}

/** The tests' clock: the Winnie Quota's wait is worded against it. */
const NOW = Date.parse("2026-12-04T12:00:00Z");

/**
 * What `$fetch` throws for an answer: its status and the body's `data`.
 * @param statusCode the status
 * @param data the body's `data`
 * @returns the thrown value
 */
function answered(statusCode: number, data?: unknown) {
  return Object.assign(new Error(`${statusCode}`), {
    name: "FetchError",
    statusCode,
    data: { statusCode, data },
  });
}

/**
 * The server refuses the Copy, or the request fails, as `$fetch` throws it.
 * @param thrown what `$fetch` throws
 * @returns the request
 */
function failing(thrown: unknown) {
  return async (): Promise<MadeCopy> => {
    throw thrown;
  };
}

/** The Winnie Quota's refusal: the oldest of today's ten Winnies turns 24 hours old in 3 h 12 min. */
const WINNIE_QUOTA = answered(429, {
  code: "winnie-quota",
  limit: 10,
  left: 0,
  retryAt: new Date(NOW + (3 * 60 + 12) * 60_000).toISOString(),
});

/** The Challenge Quota's refusal: two of today's 200 left, for eight, and the whole Copy fits in an hour (#550). */
const CHALLENGE_QUOTA = answered(429, {
  code: "challenge-quota",
  limit: 200,
  left: 2,
  asked: 8,
  retryAt: new Date(NOW + 60 * 60_000).toISOString(),
});

/** The Viewer of the signed-in tests, by their own display name. */
const VIEWER = "beanbag";

/** How a test's Viewer stands with the sign-in. */
interface Viewer {
  /** The Viewer's display name; signed out without one. */
  name?: string;
  /** The Viewer is just back from the sign-in the prompt sent them to (04e). */
  back?: boolean;
  /** The sign-in's start: the browser never leaves a test, so it stays on its way. */
  signIn?: () => Promise<boolean>;
}

/** What the test's prompt hands out. */
interface PromptApi { open: () => void }

/**
 * The page: the Shared View's header with the button, and the prompt the button opens, as the page's container wires it.
 * @param copy the server's answer
 * @param viewer who looks at the page: signed in as `VIEWER` unless the test says otherwise
 * @returns the render function
 */
function frame(copy: (name: string) => Promise<MadeCopy>, viewer: Viewer = { name: VIEWER }) {
  return () => defineComponent({
    name: "PlayMyselfHarness",
    setup() {
      let modal: PromptApi | null = null;
      const prompt = playMyselfPrompt({
        t: i18n.global.t,
        copy,
        // The test clock's noon, against the refusals' `retryAt`
        now: () => NOW,
        account: {
          signedIn: () => !!viewer.name,
          signIn: viewer.signIn ?? hanging,
        },
      });
      return () => sharedPage(() => [
        h(SharedHeader, {
          themePreference: "system",
          systemTheme: "light",
          reduceMotion: false,
          deviceReducesMotion: false,
          language: i18n.global.locale.value,
          shareUrl: SHARE_URL,
          playable: true,
          onPlay: () => {
            prompt.start(NAME, viewer.back);
            modal?.open();
          },
        }),
        h(SharedPlayMyselfPrompt, {
          ref: (instance: unknown) => {
            modal = instance as PromptApi | null;
          },
          prompt,
          winnieName: NAME,
          source: SOURCE,
          viewerName: viewer.name,
        }),
      ]);
    },
  });
}

const fieldOf = (dialog: HTMLElement) => within(dialog).getByRole("textbox", { name: "Name your copy" });

/**
 * Opens the prompt with the header's button and waits for the focus in the field.
 * @param canvasElement the part's container
 * @returns the dialog
 */
function open(canvasElement: HTMLElement) {
  const trigger = within(canvasElement).getAllByRole("button", { name: PLAY }).find(b => b.checkVisibility())!;
  return openNameDialog(canvasElement, trigger, PLAY, "Name your copy");
}

/**
 * Opens the signed-out prompt with the header's button and waits for the focus on its sign-in.
 * @param canvasElement the part's container
 * @returns the dialog
 */
async function openSignedOut(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getAllByRole("button", { name: PLAY }).find(b => b.checkVisibility())!);
  const dialog = await within(canvasElement).findByRole("dialog", { name: PLAY });
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "Sign in with Discord" })).toHaveFocus());
  return dialog;
}

/**
 * Opens the prompt and holds Make my copy.
 * @param canvasElement the part's container
 */
async function makeCopy(canvasElement: HTMLElement) {
  const dialog = await open(canvasElement);
  await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
}

// The Copy dialog in its Viewer's language (#544): the signed-out, ready, refused and failed states for a Viewer who
// chose Deutsch. The Winnie's name stays as its Owner typed it.
const PLAY_DE = "Selbst spielen!";

const CONFIRM_DE = /^Meine Kopie machen/;

/**
 * Opens the German prompt with the header's button.
 * @param canvasElement the part's container
 * @returns the dialog
 */
async function openGerman(canvasElement: HTMLElement) {
  const trigger = within(canvasElement).getAllByRole("button", { name: PLAY_DE }).find(b => b.checkVisibility())!;
  return openNameDialog(canvasElement, trigger, PLAY_DE, "Benenne deine Kopie");
}

/** The motion surface's parameters for every test here. */
const MOTION = {};

describe("Shared/Play this myself!", () => {
  it("04b Play this myself!, signed in", async () => {
    const canvasElement = await mount(frame(copied)(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await open(canvasElement);
    await settled();
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
    expect(fieldOf(dialog)).toHaveValue(NAME);
    expect(within(dialog).getByText(`${NAME.length} / 30`)).toBeVisible();
    expect(within(dialog).getByRole("region", { name: "Comes with you" })).toHaveTextContent(/8 Challenges.*1 Pin.*3 counter targets.*2 notes.*Notes come along too.*Briefing.*The Briefing comes along./);
    expect(within(dialog).queryByText("The original never changes.")).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04c Play this myself!, signed out", async () => {
    const canvasElement = await mount(frame(copied, {})(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await openSignedOut(canvasElement);
    await settled();
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
    // The steps and the "Just watching?" line are gone: the body is all the dialog says before the two sign-ins
    expect(dialog.querySelector("[data-play-sign-in]")?.textContent?.trim()).toBe(t("shared.copyDialog.signIn.body"));
    expect(within(dialog).queryByRole("list")).toBeNull();
    // Both sign-ins, Discord first (#574)
    expect(within(dialog).getByRole("button", { name: "Sign in with Twitch" })).toBeVisible();
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04d Play this myself!, redirecting to Discord", async () => {
    const canvasElement = await mount(frame(copied, {})(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await openSignedOut(canvasElement);
    await userEvent.keyboard("{Enter}");
    const busy = await within(dialog).findByRole("button", { name: "Redirecting to Discord…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy).toHaveFocus();
    // The other provider's button is dimmed and takes no press (15c)
    expect(within(dialog).getByRole("button", { name: "Sign in with Twitch" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(dialog).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04d Play this myself!, redirecting to Twitch", async () => {
    const canvasElement = await mount(frame(copied, {})(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await openSignedOut(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: "Sign in with Twitch" }));
    const busy = await within(dialog).findByRole("button", { name: "Redirecting to Twitch…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy).toHaveFocus();
    expect(within(dialog).getByRole("button", { name: "Sign in with Discord" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04c Play this myself!, a sign-in that could not start gives the button back", async () => {
    const canvasElement = await mount((frame(copied, {
      signIn: async () => false,
    }))(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await openSignedOut(canvasElement);
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn’t sign you in with Discord.");
    expect(within(dialog).getByRole("button", { name: "Sign in with Discord" })).not.toHaveAttribute("aria-busy");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeEnabled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04e Play this myself!, back from sign-in", async () => {
    const canvasElement = await mount(frame(copied, { name: VIEWER, back: true })(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await open(canvasElement);
    await settled();
    expect(within(dialog).getAllByRole("status").some(chip => chip.textContent?.includes(`Signed in as ${VIEWER}. Picking up where you left off.`))).toBe(true);
    expect(fieldOf(dialog)).toHaveValue(NAME);
    expect(dialog).toHaveTextContent(`Copy “${NAME}”`);
    await parkPointer();
    await finish(canvasElement);
  });

  it("04f Play this myself!, name too long", async () => {
    const canvasElement = await mount(frame(copied)(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await open(canvasElement);
    await userEvent.clear(fieldOf(dialog));
    // Enter in the field moves the focus to the confirm (#509); Enter there starts no hold on a refused name, and the
    // field says why.
    await userEvent.keyboard("{Enter}");
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    expect(confirm).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Give your copy a name.");

    await userEvent.type(fieldOf(dialog), LONG_NAME);
    expect(within(dialog).getByText(`${LONG_NAME.length} / 30`)).toBeVisible();
    await userEvent.click(confirm);
    await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent(`Keep it to 30 characters. This one has ${LONG_NAME.length}.`));
    await parkPointer();
    await finish(canvasElement);
  });

  it("04g Play this myself!, copying", async () => {
    const canvasElement = await mount(frame(hanging)(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await open(canvasElement);
    await userEvent.keyboard("{Enter}");
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
    const busy = await within(dialog).findByRole("button", { name: "Copying…" });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(dialog).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04h Play this myself!, copy ready", async () => {
    const canvasElement = await mount(frame(copied)(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await open(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
    const ready = await within(canvasElement).findByRole("dialog", { name: "It’s yours. Go win." });
    expect(ready).toHaveTextContent(`Copied from “${NAME}”`);
    expect(ready).toHaveTextContent("It’s in My Winnies with 8 Challenges in the same order.");
    await waitFor(() => expect(within(ready).getByRole("link", { name: "Open my Winnie" })).toHaveFocus());
    expect(dialog).toBe(ready);
    await parkPointer();
    await finish(canvasElement);
  });

  it("04i Play this myself!, the Winnie Quota", async () => {
    const canvasElement = await mount((frame(failing(WINNIE_QUOTA)))(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    await makeCopy(canvasElement);
    const refused = await within(canvasElement).findByRole("dialog", { name: "That’s 10 for today" });
    expect(refused).toHaveTextContent("You can create 10 Winnies per day.Try again in 3 h 12 min.");
    expect(within(refused).getByRole("status")).toHaveTextContent("That’s 10 for today. You can create 10 Winnies per day. Try again in 3 h 12 min.");
    expect(within(refused).getByRole("link", { name: "Go to My Winnies" })).toHaveAttribute("target", "_blank");
    await waitFor(() => expect(within(refused).getByRole("button", { name: "Keep watching" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  });

  it("04i Play this myself!, the Challenge Quota", async () => {
    const canvasElement = await mount((frame(failing(CHALLENGE_QUOTA)))(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    await makeCopy(canvasElement);
    const refused = await within(canvasElement).findByRole("dialog", { name: "Not enough Challenges left today" });
    expect(refused).toHaveTextContent("You can add 200 Challenges per day.It has 8 Challenges, and you have 2 of today’s 200 left. Try again in 1 h.");
    await waitFor(() => expect(within(refused).getByRole("button", { name: "Keep watching" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  });

  it("play this myself!, the Winnie is gone", async () => {
    const canvasElement = await mount((frame(failing(answered(404))))(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    await makeCopy(canvasElement);
    const dialog = within(canvasElement).getByRole("dialog", { name: PLAY });
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("That Winnie no longer exists, so nothing was copied."));
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Keep watching" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  });

  it("play this myself!, the Winnie has no Challenges left", async () => {
    const canvasElement = await mount((frame(failing(answered(409, { code: "no-challenges" }))))(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    await makeCopy(canvasElement);
    const dialog = within(canvasElement).getByRole("dialog", { name: PLAY });
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("That Winnie has no Challenges left to copy, so nothing was copied."));
    await parkPointer();
    await finish(canvasElement);
  });

  it("play this myself!, a failed request", async () => {
    const canvasElement = await mount((frame(failing(answered(500))))(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
    });
    const dialog = await open(canvasElement);
    await userEvent.clear(fieldOf(dialog));
    await userEvent.type(fieldOf(dialog), "My rematch");
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("Something went wrong on our side, so nothing was copied. Please try again."));
    expect(fieldOf(dialog)).toHaveValue("My rematch");
    expect(within(dialog).getByRole("button", { name: "Try again, hold to confirm" })).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04c Play this myself!, signed out, auf Deutsch", async () => {
    const canvasElement = await mount(frame(copied, {})(), {
      globals: {
        ...{ dialect: "broadcast" },
        locale: "de",
      },
      motion: MOTION,
    });
    await userEvent.click(within(canvasElement).getAllByRole("button", { name: PLAY_DE }).find(b => b.checkVisibility())!);
    const dialog = await within(canvasElement).findByRole("dialog", { name: PLAY_DE });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Mit Discord anmelden" })).toHaveFocus());
    await settled();
    expect(dialog).toHaveTextContent(`„${NAME}“ kopieren`);
    // The steps and the "Nur zuschauen?" line are gone: the body is all the dialog says before the two sign-ins
    expect(dialog.querySelector("[data-play-sign-in]")?.textContent?.trim()).toBe(t("shared.copyDialog.signIn.body"));
    expect(within(dialog).queryByRole("list")).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });

  it("04h Play this myself!, copy ready, auf Deutsch", async () => {
    const canvasElement = await mount(frame(copied)(), {
      globals: {
        ...{ dialect: "broadcast" },
        locale: "de",
      },
      motion: MOTION,
    });
    const dialog = await openGerman(canvasElement);
    expect(within(dialog).getByRole("region", { name: "Kommt mit" })).toHaveTextContent(/8 Challenges.*1 Pin.*3 Zähler-Ziele.*2 Notizen.*Notizen kommen auch mit./);
    expect(within(dialog).getByRole("region", { name: "Fängt neu an" })).toHaveTextContent(/Jeder Timer.*Zählerstände.*Siege/);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM_DE }));
    const ready = await within(canvasElement).findByRole("dialog", { name: "Gehört dir. Los, gewinn!" });
    expect(ready).toHaveTextContent(`Kopiert von „${NAME}“`);
    expect(ready).toHaveTextContent("Sie liegt in Meine Winnies, mit 8 Challenges in derselben Reihenfolge.");
    await waitFor(() => expect(within(ready).getByRole("link", { name: "Meine Winnie öffnen" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  });

  it("04i Play this myself!, the Winnie Quota, auf Deutsch", async () => {
    const canvasElement = await mount((frame(failing(WINNIE_QUOTA)))(), {
      globals: {
        ...{ dialect: "broadcast" },
        locale: "de",
      },
      motion: MOTION,
    });
    const dialog = await openGerman(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM_DE }));
    const refused = await within(canvasElement).findByRole("dialog", { name: "Das sind 10 für heute" });
    expect(refused).toHaveTextContent("Versuch es in 3 Std. 12 Min. nochmal.");
    expect(within(refused).getByRole("link", { name: "Zu Meine Winnies" })).toHaveAttribute("target", "_blank");
    await waitFor(() => expect(within(refused).getByRole("button", { name: "Weiter zuschauen" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  });

  it("04i Play this myself!, the Challenge Quota, auf Deutsch", async () => {
    const canvasElement = await mount((frame(failing(CHALLENGE_QUOTA)))(), {
      globals: {
        ...{ dialect: "broadcast" },
        locale: "de",
      },
      motion: MOTION,
    });
    const dialog = await openGerman(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM_DE }));
    const refused = await within(canvasElement).findByRole("dialog", { name: "Heute nicht mehr genug Challenges übrig" });
    expect(refused).toHaveTextContent("Sie hat 8 Challenges, und du hast heute noch 2 von 200 übrig. Versuch es in 1 Std. nochmal.");
    await waitFor(() => expect(within(refused).getByRole("button", { name: "Weiter zuschauen" })).toHaveFocus());
    await parkPointer();
    await finish(canvasElement);
  });

  it("play this myself!, a failed request, auf Deutsch", async () => {
    const canvasElement = await mount((frame(failing(answered(500))))(), {
      globals: {
        ...{ dialect: "broadcast" },
        locale: "de",
      },
      motion: MOTION,
    });
    const dialog = await openGerman(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM_DE }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("Bei uns ist etwas schiefgegangen, also wurde nichts kopiert. Versuch’s bitte nochmal."));
    expect(within(dialog).getByRole("button", { name: /^Nochmal versuchen/ })).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });

  // Play this myself! on a phone (6a-04-phone, D55 and D44; #672): the prompt is a sheet docked to the bottom edge, its
  // steps one under the other and every button full width, the confirm last. Make my copy has the hold line under it.
  it("6a-04 Play this myself!, sign in, phone", async () => {
    const canvasElement = await mount(frame(copied, {})(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
      viewport: "phone",
    });
    const dialog = await openSignedOut(canvasElement);
    const card = await expectSheet(dialog);
    const keep = within(dialog).getByRole("button", {
      name: t("shared.copyDialog.play.dismiss"),
    });
    const discord = within(dialog).getByRole("button", {
      name: t("account.signInWithDiscord"),
    });
    // Full width, Keep watching under the two sign-ins
    expect(keep.getBoundingClientRect().width).toBe(discord.getBoundingClientRect().width);
    expect(discord.getBoundingClientRect().width).toBeGreaterThan(card.getBoundingClientRect().width - 40);
    expect(keep.getBoundingClientRect().top).toBeGreaterThan(discord.getBoundingClientRect().bottom);
    await userEvent.click(keep);
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    await parkPointer();
    await finish(canvasElement);
  });

  it("6a-04 Play this myself!, name the Copy, phone", async () => {
    const canvasElement = await mount(frame(copied)(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
      viewport: "phone",
    });
    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    const confirm = within(dialog).getByRole("button", { name: CONFIRM });
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    // The confirm is lowest and full width, with the hold line under it at all times
    expect(confirm.getBoundingClientRect().top).toBeGreaterThan(cancel.getBoundingClientRect().bottom);
    expect(confirm.getBoundingClientRect().width).toBeGreaterThan(card.getBoundingClientRect().width - 40);
    const line = within(dialog).getByText(t("ui.hold.line"));
    expect(line).toBeVisible();
    expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(confirm.getBoundingClientRect().bottom);
    await parkPointer();
    await finish(canvasElement);
  });

  it("6a-04 Play this myself!, made, phone", async () => {
    const canvasElement = await mount(frame(copied)(), {
      globals: {
        ...{ dialect: "broadcast" },
      },
      motion: MOTION,
      viewport: "phone",
    });
    const dialog = await open(canvasElement);
    await holdButton(within(dialog).getByRole("button", { name: CONFIRM }));
    const ready = await within(canvasElement).findByRole("dialog", {
      name: t("shared.copyDialog.readyTitle"),
    });
    await expectSheet(ready);
    const openWinnie = within(ready).getByRole("link", {
      name: t("shared.copyDialog.openWinnie"),
    });
    const keep = within(ready).getByRole("button", {
      name: t("shared.copyDialog.play.dismiss"),
    });
    expect(openWinnie.getBoundingClientRect().top).toBeGreaterThan(keep.getBoundingClientRect().bottom);
    await parkPointer();
    await finish(canvasElement);
  });
});
