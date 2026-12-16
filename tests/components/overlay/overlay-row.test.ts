import type { OverlayRowChallenge } from "../../../app/utils/overlay-card";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h, ref } from "vue";
import OverlayRow from "../../../app/components/overlay/overlay-row.vue";
import { finish, parkPointer } from "../support/component-checks";
import { animations, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { FRAME_SETTINGS } from "../support/overlay-frame";
import { SAMPLE_CHALLENGES } from "../support/run-fixtures";
import { step } from "../support/step";
import { HoldClock, holdStill } from "../support/winniebert-picture";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

// The Overlay's row (#447, the handoff's `overlay-row`) in each of its states, on the card's own surface: open and never
// started (a muted 00:00), open and paused with a Counter, running (the ring and the `timer` badge), Won (Matcha and the
// `check` badge) and Won by its Counter (the Matcha well). Light and Broadcast whatever the variant says, as the Overlay
// is.

const [eldenRing, mario, , celeste, , hollowKnight, , tetris] = SAMPLE_CHALLENGES;
const STATES: OverlayRowChallenge[] = [
  celeste!,
  mario!,
  eldenRing!,
  hollowKnight!,
  tetris!,
];

/**
 * Rows on the card's surface, as wide as the card.
 * @param challenges the rows' Challenges, each read when the row renders
 * @returns the render function
 */
function rows(challenges: () => OverlayRowChallenge[], trackLosses = false) {
  return () => h(HoldClock, null, () => h("div", {
    "class": "box-border flex w-(--overlay-card-w) flex-col gap-2.5 bg-(--overlay-card) p-(--overlay-pad)",
    "role": "list",
    "aria-label": "Challenges",
  }, challenges().map(challenge => h(OverlayRow, {
    settings: FRAME_SETTINGS,
    key: challenge.id,
    challenge,
    winnieState: "running",
    language: "en",
    trackLosses,
  }))));
}

// A Challenge Timer the Owner reset (#454): the running row a poll brings back to zero shows the muted 00:00 of a timer
// that never started, and its ring goes. The Overlay plays nothing else for it.
const eldenReset = ref(false);

const resetRows = rows(() => [
  eldenReset.value
    ? { ...eldenRing!, accumulatedSeconds: 0, runningSince: null }
    : eldenRing!,
]);

// The count a poll brings rolls (R23), and nothing rolls under reduced motion.
const marioCount = ref(mario!.count);

// A Loss a poll brings rolls its number (R23, #620) as a count does, and nothing rolls under reduced motion.
const eldenLosses = ref(31);

describe("Overlay/Row", () => {
  it("states", async () => {
    const canvasElement = await mount(rows(() => STATES), {
      globals: { theme: "light", dialect: "broadcast" },
      motion: MOTION,
    });
    const canvas = within(canvasElement);
    const listed = canvas.getAllByRole("listitem");
    expect(listed.map(r => r.dataset.state)).toEqual([
      "open",
      "open",
      "running",
      "won",
      "won",
    ]);

    // Never started: a muted 00:00. Started and paused: H:MM:SS.
    const neverStarted = canvas.getByRole("timer", { name: "Challenge Timer, Celeste" });
    expect(neverStarted).toHaveAttribute("data-state", "notStarted");
    expect(neverStarted.querySelector("[data-digits]")).toHaveTextContent("00:00");
    expect(canvas.getByRole("timer", { name: "Challenge Timer, Super Mario 64" }).querySelector("[data-digits]")).toHaveTextContent("4:01:10");

    // The running row's ring and badge, the Won rows' badges; the open rows have neither.
    expect(listed[2]!.querySelector("[data-ring]")).not.toBeNull();
    expect(listed.map(r => !!r.querySelector("[data-badge]"))).toEqual([false, false, true, true, true]);
    // A Counter at its Target is the Matcha well; a Challenge with no Target has none.
    expect(listed[0]!.querySelector("[data-counter]")).toBeNull();
    expect(within(listed[4]!).getByText("150")).toBeVisible();

    // The state's word is for a screen reader: the stream reads the marks.
    expect(within(listed[2]!).getByText(", Running")).toHaveClass("sr-only");

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("reset", async () => {
    // Running again whatever a run before left.
    eldenReset.value = false;
    const canvasElement = await mount(resetRows, {
      globals: { theme: "light", dialect: "broadcast" },
      motion: MOTION,
    });
    const canvas = within(canvasElement);
    const timer = () => canvas.getByRole("timer", { name: "Challenge Timer, Elden Ring" });
    expect(timer()).toHaveAttribute("data-state", "running");

    eldenReset.value = true;
    await waitFor(() => expect(timer()).toHaveAttribute("data-state", "notStarted"));
    expect(timer().querySelector("[data-digits]")).toHaveTextContent("00:00");
    expect(canvas.getByRole("listitem").querySelector("[data-ring]")).toBeNull();

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("count rolls", async () => {
    const canvasElement = await mount(rows(() => [
      { ...mario!, count: marioCount.value },
    ]), {
      globals: { theme: "light", dialect: "broadcast" },
      motion: MOTION,
    });
    const count = canvasElement.querySelector<HTMLElement>("[data-count]")!;
    const rolling = () => animations().filter(a => (a.effect as KeyframeEffect | null)?.target === count);

    await step("a new count rolls in", () => withMotion("full", async () => {
      const before = marioCount.value;
      marioCount.value++;
      await waitFor(() => expect(rolling().length).toBeGreaterThan(0));
      await waitFor(() => expect(count).toHaveTextContent(String(before + 1)));
    }));
    await step("under reduced motion it changes and does not roll", () => withMotion("reduce", async () => {
      rolling().forEach(a => a.finish());
      const before = marioCount.value;
      marioCount.value++;
      await waitFor(() => expect(count).toHaveTextContent(String(before + 1)));
      expect(rolling().filter(a => a.playState === "running")).toHaveLength(0);
    }));
    marioCount.value = mario!.count;

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("losses roll", async () => {
    const canvasElement = await mount(rows(() => [
      { ...eldenRing!, losses: eldenLosses.value },
    ], true), {
      globals: { theme: "light", dialect: "broadcast" },
      motion: MOTION,
    });
    const losses = canvasElement.querySelector<HTMLElement>("[data-losses]")!;
    const rolling = () => animations().filter(a => (a.effect as KeyframeEffect | null)?.target === losses);
    expect(losses).toHaveTextContent("31");

    await step("a new Loss rolls in", () => withMotion("full", async () => {
      eldenLosses.value++;
      await waitFor(() => expect(rolling().length).toBeGreaterThan(0));
      await waitFor(() => expect(losses).toHaveTextContent("32"));
    }));
    await step("under reduced motion an undone one changes and does not roll", () => withMotion("reduce", async () => {
      rolling().forEach(a => a.finish());
      eldenLosses.value--;
      await waitFor(() => expect(losses).toHaveTextContent("31"));
      expect(rolling().filter(a => a.playState === "running")).toHaveLength(0);
    }));
    eldenLosses.value = 31;

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });
});
