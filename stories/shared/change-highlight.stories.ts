import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, waitFor, within } from "storybook/test";
import { h, shallowRef } from "vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { finish, parkPointer } from "../support/component-checks";
import { frames, isLoop, particleCount, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { challenge } from "../support/run-fixtures";
import { moodOf, rowOf } from "../support/run-rows";
import { changed, SHARED_SAMPLE, sharedChallenge } from "../support/shared-fixtures";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// The Shared View's change highlight (B01, #438, spec #432): a new snapshot rings each changed and each new row in gold
// with one chip, "87 → 88", "Reset", "Started", "Paused" or "New", or the ring alone for an edit of the game, the Win Condition
// or the Target. Both fade over 3 s. A reorder travels with no ring, a deleted row leaves, a snapshot that changes nothing
// shows nothing. Under reduced motion nothing moves and the highlight stays until the next change, which is the picture.
// The clock stands still at the fixtures' start.

const meta = {
  title: "Shared/Change highlight",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The snapshot the story's Shared View shows; a play sets the next one. */
const snapshot = shallowRef<SharedWinnie>(SHARED_SAMPLE);

/**
 * The Shared View of the snapshot, starting from the sample.
 * @returns the render function
 */
function sharedView() {
  return () => {
    // Each story starts from the sample, whatever the story before it left.
    snapshot.value = SHARED_SAMPLE;
    return () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col gap-6 px-8 pt-6" }, [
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
 * The chip on a row, if any.
 * @param canvasElement the story's root
 * @param game the row's game
 * @returns the chip's words, or null
 */
function chipOf(canvasElement: HTMLElement, game: string): string | null {
  return rowOf(canvasElement, game).querySelector("[data-chip]")?.textContent.trim() ?? null;
}

/**
 * Whether a row has the gold ring.
 * @param canvasElement the story's root
 * @param game the row's game
 * @returns true when ringed
 */
const ringed = (canvasElement: HTMLElement, game: string) => rowOf(canvasElement, game).querySelector("[data-highlight]") !== null;

/**
 * The one-off animations running in the story, the loops of running rows aside.
 * @param canvasElement the story's root
 * @returns the animations
 */
function moving(canvasElement: HTMLElement): Animation[] {
  return document.getAnimations().filter(a => a.playState === "running"
    && !isLoop(a)
    && canvasElement.contains((a.effect as KeyframeEffect | null)?.target ?? null));
}

/** A new Challenge, as a snapshot carries it. */
const NEW_CHALLENGE = sharedChallenge(challenge(8, "10000000-0000-4000-8000-000000000001", {
  game: "Ori and the Will of the Wisps",
  spec: "No deaths",
  position: 8,
}));

export const EachChip: Story = {
  render: sharedView(),
  async play({ canvasElement, step }) {
    await step("a Counter step rings its row with the old and new count, the count rolls, and both fade over 3 s", async () => {
      await withMotion("full", async () => {
        snapshot.value = changed(SHARED_SAMPLE, "Super Mario 64", { count: 88 });
        await frames();
        expect(chipOf(canvasElement, "Super Mario 64")).toBe("87 → 88");
        const row = rowOf(canvasElement, "Super Mario 64");
        expect(row.querySelector("[data-highlight]")!.getAnimations()).toHaveLength(1);
        expect(row.querySelector("[data-count]")!.getAnimations().length).toBeGreaterThan(0);
        await waitFor(() => expect(ringed(canvasElement, "Super Mario 64")).toBe(false), { timeout: 5000 });
      });
    });

    await step("a snapshot that changes nothing shows nothing", async () => {
      await withMotion("full", async () => {
        snapshot.value = {
          ...snapshot.value,
          challenges: snapshot.value.challenges.map(c => ({ ...c })),
        };
        await frames();
        expect(canvasElement.querySelector("[data-highlight]")).toBeNull();
        expect(moving(canvasElement)).toHaveLength(0);
      });
    });

    await step("a reorder travels with no ring, and a deleted row leaves with none", async () => {
      await withMotion("full", async () => {
        const [elden, mario, cuphead, ...rest] = snapshot.value.challenges;
        snapshot.value = {
          ...snapshot.value,
          challenges: [
            elden!,
            { ...mario!, position: 2 },
            { ...cuphead!, position: 1 },
            ...rest.filter(c => c.game !== "Hades"),
          ],
        };
        await frames();
        const games = within(canvasElement).getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
        expect(games.slice(0, 3)).toEqual(["Elden Ring", "Cuphead", "Super Mario 64"]);
        expect(games).not.toContain("Hades");
        expect(canvasElement.querySelector("[data-highlight]")).toBeNull();
      });
    });

    await step("under reduced motion every chip shows at once and stays: Started, Paused, a count, New, and the ring alone", async () => {
      await withMotion("reduce", async () => {
        // From the sample again, whichever of the steps above ran (a browser that prefers reduced motion skips them).
        snapshot.value = SHARED_SAMPLE;
        await frames();
        let next = changed(SHARED_SAMPLE, "Super Mario 64", { count: 88 });
        next = changed(next, "Celeste", { runningSince: "2026-01-01T09:59:50.000Z", accumulatedSeconds: 1 });
        next = changed(next, "Elden Ring", { runningSince: null });
        next = changed(next, "Dark Souls III", { spec: "Soul Level 1, Nameless King, no shield" });
        next = {
          ...next,
          challenges: [...next.challenges, NEW_CHALLENGE],
        };
        snapshot.value = next;
        await frames();
        expect(chipOf(canvasElement, "Super Mario 64")).toBe("87 → 88");
        expect(chipOf(canvasElement, "Celeste")).toBe("Started");
        expect(chipOf(canvasElement, "Elden Ring")).toBe(t("shared.highlight.paused"));
        expect(chipOf(canvasElement, NEW_CHALLENGE.game)).toBe("New");
        expect(ringed(canvasElement, "Dark Souls III")).toBe(true);
        expect(chipOf(canvasElement, "Dark Souls III")).toBeNull();
        expect(ringed(canvasElement, "Cuphead")).toBe(false);
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(5);
        expect(moving(canvasElement)).toHaveLength(0);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// A Challenge Timer the Owner set back to zero (#454, spec #456): the running Elden Ring and the paused Cuphead each get
// the ring with "Reset", not "Paused", and their timers read the muted 00:00; it fades as every chip does, and under
// reduced motion it stays.
export const Reset: Story = {
  render: sharedView(),
  async play({ canvasElement, step }) {
    /**
     * The sample with Elden Ring (running) and Cuphead (paused) reset.
     * @returns the next snapshot
     */
    const reset = () => changed(
      changed(SHARED_SAMPLE, "Elden Ring", { accumulatedSeconds: 0, runningSince: null }),
      "Cuphead",
      { accumulatedSeconds: 0, runningSince: null },
    );

    await step("a reset rings its row with Reset, and both fade over 3 s", async () => {
      await withMotion("full", async () => {
        snapshot.value = reset();
        await frames();
        expect(chipOf(canvasElement, "Elden Ring")).toBe("Reset");
        expect(chipOf(canvasElement, "Cuphead")).toBe("Reset");
        await waitFor(() => expect(ringed(canvasElement, "Elden Ring")).toBe(false), { timeout: 5000 });
      });
    });

    await step("under reduced motion the Reset chip shows at once and stays", async () => {
      await withMotion("reduce", async () => {
        snapshot.value = SHARED_SAMPLE;
        await frames();
        snapshot.value = reset();
        await frames();
        expect(chipOf(canvasElement, "Elden Ring")).toBe("Reset");
        expect(chipOf(canvasElement, "Cuphead")).toBe("Reset");
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(2);
        expect(within(rowOf(canvasElement, "Elden Ring")).getByRole("timer")).toHaveTextContent("00:00");
        expect(moving(canvasElement)).toHaveLength(0);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/**
 * The games of the list, top to bottom.
 * @param canvasElement the story's root
 * @returns each row's game
 */
const listed = (canvasElement: HTMLElement) => within(canvasElement).getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);

/** The Moods of a Won Challenge's Face (#183). */
const WON_MOODS = ["too-easy", "won", "finally"];

// A Won and an un-win (#439, spec #432 stories 45 to 47): the row gets the ring with "Won" and travels down to the Won
// Group, its Face taking its Won Mood; an un-win gets "Open" and travels back up. No stamp and no particles.
export const WonAndOpen: Story = {
  render: sharedView(),
  async play({ canvasElement, step }) {
    await step("a Won rings its row with Won, and the row arcs down to the Won Group with no particles", async () => {
      await withMotion("full", async () => {
        snapshot.value = changed(SHARED_SAMPLE, "Super Mario 64", { status: "won", count: 120 });
        await frames();
        const row = rowOf(canvasElement, "Super Mario 64");
        expect(chipOf(canvasElement, "Super Mario 64")).toBe("Won");
        expect(listed(canvasElement).slice(-4)).toEqual([
          "Super Mario 64",
          "Hollow Knight",
          "Hades",
          "Tetris Effect",
        ]);
        expect(WON_MOODS).toContain(moodOf(row));
        expect(row.getAnimations({ subtree: true }).length).toBeGreaterThan(0);
        expect(particleCount()).toBe(0);
      });
    });

    await step("an un-win rings its row with Open, and the row travels back up among the open rows", async () => {
      await withMotion("full", async () => {
        snapshot.value = SHARED_SAMPLE;
        await frames();
        expect(chipOf(canvasElement, "Super Mario 64")).toBe("Open");
        expect(listed(canvasElement)[1]).toBe("Super Mario 64");
        expect(WON_MOODS).not.toContain(moodOf(rowOf(canvasElement, "Super Mario 64")));
      });
    });

    await step("under reduced motion the Won shows at once in the row's new place and stays", async () => {
      await withMotion("reduce", async () => {
        snapshot.value = changed(SHARED_SAMPLE, "Super Mario 64", { status: "won", count: 120 });
        await frames();
        expect(chipOf(canvasElement, "Super Mario 64")).toBe("Won");
        expect(listed(canvasElement).slice(-4)).toEqual([
          "Super Mario 64",
          "Hollow Knight",
          "Hades",
          "Tetris Effect",
        ]);
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(1);
        expect(moving(canvasElement)).toHaveLength(0);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/**
 * The summary's chip, if any.
 * @param canvasElement the story's root
 * @returns its words, or null
 */
const summaryChip = (canvasElement: HTMLElement) => canvasElement.querySelector("[data-hero] [data-chip]")?.textContent.trim() ?? null;

/**
 * Whether the summary has the gold ring of a change.
 * @param canvasElement the story's root
 * @returns true when ringed
 */
const summaryRinged = (canvasElement: HTMLElement) => canvasElement.querySelector("[data-hero] [data-highlight]") !== null;

/**
 * The sample, given up: every timer stopped where it stood, the moment stored.
 * @returns the next snapshot
 */
function givenUp(): SharedWinnie {
  return {
    ...SHARED_SAMPLE,
    totalRunningSince: null,
    givenUpAt: "2026-01-01T09:30:00.000Z",
    challenges: SHARED_SAMPLE.challenges.map(c => ({ ...c, runningSince: null })),
  };
}

/**
 * The sample, given up and then picked up again: Paused.
 * @returns the next snapshot
 */
function pickedUp(): SharedWinnie {
  return {
    ...givenUp(),
    givenUpAt: null,
  };
}

// Giving up and picking up again (spec #165, #723; frame 23d): the summary gets the gold ring with the chip "Given up",
// and "Paused" when it is picked up again; the rows whose timers stopped get Paused. It fades as every highlight does,
// and under reduced motion it stays until the next change.
export const GivenUpAndPickedUp: Story = {
  render: sharedView(),
  async play({ canvasElement, step }) {
    await step("giving up rings the summary with Given up, and it fades over 3 s", async () => {
      await withMotion("full", async () => {
        snapshot.value = givenUp();
        await frames();
        expect(summaryChip(canvasElement)).toBe(t("shared.highlight.givenUp"));
        expect(canvasElement.querySelector("[data-hero] [data-highlight]")!.getAnimations()).toHaveLength(1);
        expect(chipOf(canvasElement, "Elden Ring")).toBe("Paused");
        await waitFor(() => expect(summaryRinged(canvasElement)).toBe(false), { timeout: 5000 });
      });
    });

    await step("picking up again rings the summary with Paused", async () => {
      await withMotion("full", async () => {
        snapshot.value = pickedUp();
        await frames();
        expect(summaryChip(canvasElement)).toBe(t("shared.highlight.paused"));
        await waitFor(() => expect(summaryRinged(canvasElement)).toBe(false), { timeout: 5000 });
      });
    });

    await step("a snapshot that leaves the Winnie as it was rings no summary", async () => {
      await withMotion("full", async () => {
        snapshot.value = { ...snapshot.value };
        await frames();
        expect(summaryRinged(canvasElement)).toBe(false);
      });
    });

    await step("under reduced motion Given up shows at once and stays until the next change, which brings Paused", async () => {
      await withMotion("reduce", async () => {
        snapshot.value = SHARED_SAMPLE;
        await frames();
        snapshot.value = givenUp();
        await frames();
        expect(summaryChip(canvasElement)).toBe(t("shared.highlight.givenUp"));
        expect(moving(canvasElement)).toHaveLength(0);
        snapshot.value = pickedUp();
        await frames();
        expect(summaryChip(canvasElement)).toBe(t("shared.highlight.paused"));
        expect(canvasElement.querySelectorAll("[data-hero] [data-highlight]")).toHaveLength(1);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
