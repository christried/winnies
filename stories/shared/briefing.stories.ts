import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h, shallowRef } from "vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { finish, parkPointer } from "../support/component-checks";
import { frames, isLoop, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { BRIEFING, BRIEFING_FULL } from "../support/run-fixtures";
import { SHARED_PAUSED, SHARED_SAMPLE } from "../support/shared-fixtures";
import { HoldClock } from "../support/winniebert-picture";
import { t } from "../support/words";

// The Briefing's card on the Shared View (#766, spec #763; frames 31d and 31e): directly under the Winnie's head and
// above the Challenges. Open while the Winnie is Not started, folded to one line once it has started, opened and folded
// by the Viewer, whose choice wins until reload. Its web addresses are links that open a new tab. Without a Briefing
// there is no card. A changed or new Briefing rings the card with "Briefing updated", open or folded, without changing
// its fold; a removed one goes. The clock stands still at the fixtures' start.
//
// Its motion (04-motion-and-sound.md Part 13): the text's height eases open or shut, the chevron turns 180° and the
// pill's word swaps at the midpoint; a Winnie that starts while the Viewer watches folds it once the start's own moment
// has played; a removed Briefing leaves with the list's exit (R14) and the parts below move up (FLIP). Under reduced
// motion all of it is at once.

const meta = {
  title: "Shared/Briefing",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The sample Winnie before it started, with the hand-off's Briefing. */
const NOT_STARTED: SharedWinnie = {
  ...SHARED_PAUSED,
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  briefing: BRIEFING,
};

/** The sample Winnie, running, with the hand-off's Briefing. */
const RUNNING: SharedWinnie = { ...SHARED_SAMPLE, briefing: BRIEFING };

/** The snapshot the story's Shared View shows; a play sets the next one. */
const snapshot = shallowRef<SharedWinnie>(NOT_STARTED);

/**
 * The Shared View of the snapshot, starting from the one given.
 * @param first the snapshot the story starts with
 * @returns the render function
 */
function sharedView(first: SharedWinnie) {
  return () => {
    // Each story starts from its own snapshot, whatever the story before it left.
    snapshot.value = first;
    return () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col gap-6 px-8 pt-6 max-sm:px-4" }, [
      h(SharedView, {
        winnie: snapshot.value,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
      }),
    ]));
  };
}

/**
 * The Briefing's card.
 * @param canvasElement the story's root
 * @returns the card, a region named "Briefing"
 */
function cardOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: t("briefing.title"),
  });
}

/**
 * The card's head, the one button that opens and folds it.
 * @param canvasElement the story's root
 * @returns the head
 */
function headOf(canvasElement: HTMLElement) {
  return within(cardOf(canvasElement)).getByRole("button", {
    name: t("briefing.title"),
  });
}

/**
 * Checks that the card is open or folded: the head's state, the text and the pill's word.
 * @param canvasElement the story's root
 * @param open whether it should be open
 */
async function expectOpen(canvasElement: HTMLElement, open: boolean) {
  const head = headOf(canvasElement);
  await waitFor(() => expect(head).toHaveAttribute("aria-expanded", String(open)));
  const text = document.getElementById(head.getAttribute("aria-controls")!)!;
  // With full motion the text eases shut and the word swaps halfway: the card is at rest once both are done.
  await waitFor(() => {
    if (open)
      expect(text).toBeVisible();
    else
      expect(text).not.toBeVisible();
    expect(head).toHaveTextContent(open
      ? t("briefing.collapse")
      : t("briefing.expand"));
  });
}

/**
 * The animations under the card that are not loops.
 * @param canvasElement the story's root
 * @returns what plays on the card now
 */
const cardAnimations = (canvasElement: HTMLElement) => cardOf(canvasElement).getAnimations({ subtree: true }).filter(a => !isLoop(a));

/**
 * The part of the card that eases open and shut: the text's wrapper.
 * @param canvasElement the story's root
 * @returns its element
 */
const bodyOf = (canvasElement: HTMLElement) => cardOf(canvasElement).querySelector<HTMLElement>("[data-briefing-body]")!;

/**
 * The card's chip, if any.
 * @param canvasElement the story's root
 * @returns its words, or null
 */
const chipOf = (canvasElement: HTMLElement) => cardOf(canvasElement).querySelector("[data-chip]")?.textContent.trim() ?? null;

export const Open: Story = {
  render: sharedView(NOT_STARTED),
  async play({ canvasElement }) {
    // Open while the Winnie is Not started, under the summary and above the Challenges.
    await expectOpen(canvasElement, true);
    const card = cardOf(canvasElement);
    const summary = canvasElement.querySelector("[data-hero]")!;
    const heading = within(canvasElement).getByRole("heading", {
      name: t("shared.list.heading"),
    });
    expect(summary.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card).toHaveAttribute("data-entrance", "rise");

    // The text keeps its line breaks; its two web addresses are links to a new tab, and nothing else is formatted.
    const text = card.querySelector<HTMLElement>("[data-briefing-text]")!;
    expect(text.textContent.replaceAll(` ${t("briefing.newTab")}`, "")).toBe(BRIEFING);
    expect(getComputedStyle(text).whiteSpace).toBe("pre-wrap");
    const links = within(card).getAllByRole("link");
    expect(links.map(link => link.getAttribute("href"))).toEqual(["https://www.speedrun.com", "https://discord.gg/kittyvsworld"]);
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link).toHaveAccessibleName(`${link.getAttribute("href")} ${t("briefing.newTab")}`);
    }

    // The Viewer folds it, and opens it again.
    await userEvent.click(headOf(canvasElement));
    await expectOpen(canvasElement, false);
    await userEvent.click(headOf(canvasElement));
    await expectOpen(canvasElement, true);

    // Their choice wins: the Winnie starts and the card they opened stays open.
    snapshot.value = RUNNING;
    await frames();
    await expectOpen(canvasElement, true);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Folded: Story = {
  render: sharedView(NOT_STARTED),
  async play({ canvasElement }) {
    // A Viewer who has not chosen follows the rule live: the Winnie starts, the card folds to its head.
    await expectOpen(canvasElement, true);
    snapshot.value = RUNNING;
    await frames();
    await expectOpen(canvasElement, false);

    // Read opens it again, by the keyboard too.
    headOf(canvasElement).focus();
    await userEvent.keyboard("{Enter}");
    await expectOpen(canvasElement, true);
    await userEvent.keyboard("{Enter}");
    await expectOpen(canvasElement, false);
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * The heights an ease goes between.
 * @param ease the text's ease
 * @returns its first and last height in px
 */
function heightsOf(ease: Animation): number[] {
  return (ease.effect as KeyframeEffect).getKeyframes().map(k => Number.parseFloat(String(k.height)));
}

export const Motion: Story = {
  render: sharedView(NOT_STARTED),
  async play({ canvasElement, step }) {
    await expectOpen(canvasElement, true);

    await step("under reduced motion it folds and opens at once", () => withMotion("reduce", async () => {
      await userEvent.click(headOf(canvasElement));
      expect(headOf(canvasElement)).toHaveTextContent(t("briefing.expand"));
      expect(bodyOf(canvasElement)).not.toBeVisible();
      expect(cardAnimations(canvasElement)).toEqual([]);
      await userEvent.click(headOf(canvasElement));
      expect(headOf(canvasElement)).toHaveTextContent(t("briefing.collapse"));
      expect(bodyOf(canvasElement)).toBeVisible();
      expect(cardAnimations(canvasElement)).toEqual([]);
    }));

    await step("folding eases the text shut, turns the chevron and swaps the word halfway", () => withMotion("full", async () => {
      const body = bodyOf(canvasElement);
      const open = body.getBoundingClientRect().height;
      await userEvent.click(headOf(canvasElement));
      expect(headOf(canvasElement)).toHaveAttribute("aria-expanded", "false");
      // The text still shows while it eases shut, and the word is still the open card's.
      expect(body).toBeVisible();
      expect(headOf(canvasElement)).toHaveTextContent(t("briefing.collapse"));
      const ease = body.getAnimations()[0]!;
      const [shutFrom, shutTo] = heightsOf(ease);
      expect(shutFrom).toBeCloseTo(open, 1);
      expect(shutTo).toBe(0);
      const chevron = cardOf(canvasElement).querySelector<HTMLElement>("[data-briefing-chevron]")!;
      expect((chevron.getAnimations()[0]!.effect as KeyframeEffect).getKeyframes().map(k => k.transform)).toEqual(["rotate(180deg)", "none"]);
      await waitFor(() => expect(headOf(canvasElement)).toHaveTextContent(t("briefing.expand")));
      await waitFor(() => expect(body).not.toBeVisible());
      expect(cardAnimations(canvasElement)).toEqual([]);

      // Opening eases it open from nothing.
      await userEvent.click(headOf(canvasElement));
      expect(body).toBeVisible();
      const [openFrom, openTo] = heightsOf(body.getAnimations()[0]!);
      expect(openFrom).toBe(0);
      expect(openTo).toBeCloseTo(open, 1);
      await expectOpen(canvasElement, true);
      await waitFor(() => expect(cardAnimations(canvasElement)).toEqual([]));
    }));
    await finish(canvasElement);
  },
};

/**
 * The card's height now.
 * @param canvasElement the story's root
 * @returns its height in px
 */
const cardHeight = (canvasElement: HTMLElement) => cardOf(canvasElement).getBoundingClientRect().height;

/**
 * The card's height with its text out: what a folded card stands at.
 * @param canvasElement the story's root
 * @returns the height of the card's head and its own padding in px
 */
const headHeight = (canvasElement: HTMLElement) => headOf(canvasElement).getBoundingClientRect().height;

export const FoldEnds: Story = {
  name: "The fold ends where it stops",
  render: sharedView(NOT_STARTED),
  async play({ canvasElement, step }) {
    await expectOpen(canvasElement, true);

    await step("folding with full motion: the card does not jump when the ease ends", () => withMotion("full", async () => {
      const body = bodyOf(canvasElement);
      await userEvent.click(headOf(canvasElement));
      const ease = body.getAnimations()[0]!;
      // The ease's last frame: held a millisecond before its end.
      ease.pause();
      ease.currentTime = Number(ease.effect!.getComputedTiming().endTime) - 1;
      await frames();
      const last = cardHeight(canvasElement);
      ease.play();
      await waitFor(() => expect(body).not.toBeVisible());
      await waitFor(() => expect(cardAnimations(canvasElement)).toEqual([]));
      // The height after the motion is the height its last frame stood at.
      expect(Math.abs(cardHeight(canvasElement) - last)).toBeLessThan(1);
    }));

    await step("opening with full motion: the card does not jump when the ease starts or ends", () => withMotion("full", async () => {
      const body = bodyOf(canvasElement);
      const folded = cardHeight(canvasElement);
      await userEvent.click(headOf(canvasElement));
      const ease = body.getAnimations()[0]!;
      ease.pause();
      ease.currentTime = 0;
      await frames();
      expect(Math.abs(cardHeight(canvasElement) - folded)).toBeLessThan(1);
      ease.currentTime = Number(ease.effect!.getComputedTiming().endTime) - 1;
      await frames();
      const last = cardHeight(canvasElement);
      ease.play();
      await waitFor(() => expect(cardAnimations(canvasElement)).toEqual([]));
      expect(Math.abs(cardHeight(canvasElement) - last)).toBeLessThan(1);
    }));

    await step("under reduced motion it folds at once, to the head alone", () => withMotion("reduce", async () => {
      await userEvent.click(headOf(canvasElement));
      expect(bodyOf(canvasElement)).not.toBeVisible();
      expect(cardAnimations(canvasElement)).toEqual([]);
      const folded = cardHeight(canvasElement);
      await frames();
      expect(cardHeight(canvasElement)).toBe(folded);
      // A card folded the same way after the motion stands as high as one folded at once.
      expect(folded).toBeLessThan(headHeight(canvasElement) + 40);
    }));
    await finish(canvasElement);
  },
};

export const StartFolds: Story = {
  name: "Start folds it after its moment",
  render: sharedView(NOT_STARTED),
  async play({ canvasElement, step }) {
    await expectOpen(canvasElement, true);
    await step("the start's moment plays first, then the card folds with the ease", () => withMotion("full", async () => {
      snapshot.value = RUNNING;
      await frames();
      // R25's ring (--dur-land) has the stage first: the card is still open.
      expect(headOf(canvasElement)).toHaveAttribute("aria-expanded", "true");
      expect(bodyOf(canvasElement).getAnimations()).toEqual([]);
      await waitFor(() => expect(bodyOf(canvasElement).getAnimations()).toHaveLength(1));
      expect(headOf(canvasElement)).toHaveAttribute("aria-expanded", "false");
      await expectOpen(canvasElement, false);
    }));
    await finish(canvasElement);
  },
};

export const Leaves: Story = {
  name: "A removed Briefing leaves",
  render: sharedView(RUNNING),
  async play({ canvasElement, step }) {
    const heading = () => within(canvasElement).getByRole("heading", {
      name: t("shared.list.heading"),
    }).parentElement!;
    await step("under reduced motion the card goes at once", () => withMotion("reduce", async () => {
      snapshot.value = { ...snapshot.value, briefing: null };
      await frames();
      expect(canvasElement.querySelector("[data-briefing]")).toBeNull();
      snapshot.value = { ...snapshot.value, briefing: BRIEFING };
      await frames();
    }));
    await step("with full motion it leaves with the list's exit, and the parts below move up", () => withMotion("full", async () => {
      const card = cardOf(canvasElement);
      snapshot.value = { ...snapshot.value, briefing: null };
      await frames(1);
      // Still there while it leaves, as a row deleted from the list does (R14).
      expect(card).toBeInTheDocument();
      expect(card.getAnimations().map(a => (a.effect as KeyframeEffect).getKeyframes().at(-1)!.transform)).toEqual(["scale(0.6)"]);
      await waitFor(() => expect(canvasElement.querySelector("[data-briefing]")).toBeNull());
      // The heading moves up from where it stood (a translate down to its old place, then none), with the reorder motion.
      const from = (heading().getAnimations()[0]!.effect as KeyframeEffect).getKeyframes()[0]!.transform as string;
      expect(Number(/translateY\((-?[\d.]+)px\)/.exec(from)![1])).toBeGreaterThan(0);
      await waitFor(() => expect(heading().getAnimations()).toEqual([]));
    }));
    await finish(canvasElement);
  },
};

export const FullLength: Story = {
  name: "1000 characters",
  render: sharedView({ ...NOT_STARTED, briefing: BRIEFING_FULL }),
  async play({ canvasElement }) {
    expect(BRIEFING_FULL).toHaveLength(1000);
    await expectOpen(canvasElement, true);
    const text = cardOf(canvasElement).querySelector<HTMLElement>("[data-briefing-text]")!;
    // Every character shows, and the text wraps inside the card.
    expect(text.textContent.replaceAll(` ${t("briefing.newTab")}`, "")).toBe(BRIEFING_FULL);
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    await finish(canvasElement);
  },
};

export const FullLengthPhone: Story = {
  name: "1000 characters, phone",
  parameters: PHONE,
  render: sharedView({ ...NOT_STARTED, briefing: BRIEFING_FULL }),
  async play({ canvasElement }) {
    expectPhoneWidth();
    await expectOpen(canvasElement, true);
    const card = cardOf(canvasElement);
    expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    await userEvent.click(headOf(canvasElement));
    await expectOpen(canvasElement, false);
    expectPhoneWidth();
    await finish(canvasElement);
  },
};

export const NoBriefing: Story = {
  render: sharedView({ ...NOT_STARTED, briefing: null }),
  async play({ canvasElement }) {
    expect(within(canvasElement).queryByRole("region", {
      name: t("briefing.title"),
    })).toBeNull();
    expect(canvasElement.querySelector("[data-briefing]")).toBeNull();
    await finish(canvasElement);
  },
};

export const Highlight: Story = {
  render: sharedView(RUNNING),
  async play({ canvasElement, step }) {
    await step("a changed Briefing rings the folded card with its chip, and the card stays folded", async () => {
      await withMotion("reduce", async () => {
        await expectOpen(canvasElement, false);
        snapshot.value = { ...snapshot.value, briefing: `${BRIEFING}\n4. Bring snacks.` };
        await frames();
        expect(chipOf(canvasElement)).toBe(t("shared.highlight.briefing"));
        expect(cardOf(canvasElement).querySelector("[data-highlight]")).not.toBeNull();
        await expectOpen(canvasElement, false);
      });
    });

    await step("a removed Briefing goes, with its card", async () => {
      await withMotion("reduce", async () => {
        snapshot.value = { ...snapshot.value, briefing: null };
        await frames();
        expect(canvasElement.querySelector("[data-briefing]")).toBeNull();
      });
    });

    await step("a new Briefing comes with the highlight", async () => {
      await withMotion("reduce", async () => {
        snapshot.value = { ...snapshot.value, briefing: BRIEFING };
        await frames();
        expect(chipOf(canvasElement)).toBe(t("shared.highlight.briefing"));
      });
    });

    await step("with full motion the ring fades over 3 s and goes", async () => {
      await withMotion("full", async () => {
        snapshot.value = { ...snapshot.value, briefing: `${BRIEFING}!` };
        await frames();
        expect(chipOf(canvasElement)).toBe(t("shared.highlight.briefing"));
        await waitFor(() => expect(cardOf(canvasElement).querySelector("[data-highlight]")).toBeNull(), { timeout: 5000 });
      });
    });

    // The picture: the highlight on the card, which under reduced motion stays until the next change.
    await withMotion("reduce", async () => {
      snapshot.value = { ...snapshot.value, briefing: BRIEFING };
      await frames();
    });
    await finish(canvasElement);
  },
};

export const HighlightPhone: Story = {
  name: "Highlight, phone",
  parameters: PHONE,
  render: sharedView(NOT_STARTED),
  async play({ canvasElement }) {
    expectPhoneWidth();
    await withMotion("reduce", async () => {
      snapshot.value = { ...snapshot.value, briefing: `${BRIEFING}\n4. Bring snacks.` };
      await frames();
      expect(chipOf(canvasElement)).toBe(t("shared.highlight.briefing"));
      await expectOpen(canvasElement, true);
      const chip = cardOf(canvasElement).querySelector("[data-chip]")!;
      expect(chip.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    });
    await finish(canvasElement);
  },
};
