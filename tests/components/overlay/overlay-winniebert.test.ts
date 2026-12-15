import type { OverlayRowChallenge } from "../../../app/utils/overlay-card";
import type { OverlayFixtureWinnie, OverlayFramePaging } from "../support/overlay-frame";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { ref } from "vue";
import { overlayMotion } from "../../../app/utils/overlay-look/motion";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { isLoop, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { picture, restingCard } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_SINGLE_PAGE_WINNIE, OVERLAY_MOUNT, overlayFrame, SINGLE_PAGE_WINNIE, STAMP_WAITING, stampPhase } from "../support/overlay-frame";
import { step } from "../support/step";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// Winniebert on the Overlay (#694, spec #477 stories 26 and 27; frame 29e): small in the card's header, before the
// Winnie's name, at the 1920 × 1080 source over the busy stand-in. Ready before the Winnie starts; Cheer for as long as
// a WON! stamp is on, then his Mood again; Party while Complete. Under Calm he stands still in his Mood. No Boop: he is
// no button and takes no pointer.

/** The Owner's settings with Winniebert on, and Full or Calm. */
const WITH_WINNIEBERT = { ...OVERLAY_SETTINGS_DEFAULTS, showWinniebert: true };
const CALM = { ...WITH_WINNIEBERT, motion: "calm" as const };

/** Frame 18b's page before anything started: every timer at zero, nothing Won. */
const NOT_STARTED_WINNIE: OverlayFixtureWinnie = {
  ...SINGLE_PAGE_WINNIE,
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  challenges: (SINGLE_PAGE_WINNIE.challenges as (OverlayRowChallenge & { position: number })[]).map(c => ({
    ...c,
    status: "todo" as const,
    count: 0,
    accumulatedSeconds: 0,
    runningSince: null,
  })),
};

/**
 * Winniebert's drawing in the header: the box the kit's `.ov-bert` takes.
 * @param canvasElement the part's container
 * @returns the box
 */
const bertBox = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-overlay-winniebert]")!;
/**
 * Winniebert himself: the wrapper that breathes and hops, and carries his face as `data-mood`.
 * @param canvasElement the part's container
 * @returns his outer wrapper
 */
const bertOf = (canvasElement: HTMLElement) => bertBox(canvasElement).querySelector<HTMLElement>("[data-winniebert]")!;

/**
 * Checks his place and size, the same in every Mood: first in the header, the kit's 76 × 77 px at M, poking above the
 * header's line, hidden from assistive technology and taking no pointer.
 * @param canvasElement the part's container
 */
function inTheHeader(canvasElement: HTMLElement) {
  const head = canvasElement.querySelector<HTMLElement>("[data-head]")!;
  const box = bertBox(canvasElement);
  expect(head.firstElementChild).toBe(box);
  const rect = box.getBoundingClientRect();
  expect(rect.width).toBeCloseTo(76, 0);
  expect(rect.height).toBeCloseTo(77, 0);
  expect(rect.top).toBeLessThan(head.getBoundingClientRect().top);
  expect(bertOf(canvasElement)).toHaveAttribute("aria-hidden", "true");
  expect(getComputedStyle(box).pointerEvents).toBe("none");
  expect(within(canvasElement).queryByRole("button")).toBeNull();
}

/** The non-loop animations on him: a hop or a jump. */
const moves = (bert: HTMLElement) => bert.getAnimations().filter(a => !isLoop(a));

const cheerPaging = ref<OverlayFramePaging>(STAMP_WAITING);

/** The Party test: every Challenge Won but Elden Ring, whose stamp is still to come. */
const BEFORE_COMPLETE: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: { from: 0.4, ms: 0 },
  queue: [JUST_WON_ID],
};
const partyPaging = ref<OverlayFramePaging>(BEFORE_COMPLETE);

const calmPaging = ref<OverlayFramePaging>(STAMP_WAITING);

describe("Overlay/Winniebert", {
  tags: ["frame:broadcast"],
}, () => {
  it("ready", async () => {
    const canvasElement = await mount(overlayFrame(NOT_STARTED_WINNIE, "busy", undefined, {}, "en", WITH_WINNIEBERT), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    inTheHeader(canvasElement);
    expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "ready");
    expect(within(canvasElement).getByRole("heading", { name: "Kitty vs. the world" })).toBeVisible();

    await step("under Full he breathes, as in the Workspace", () => withMotion("full", async () => {
      await waitFor(() => expect(bertOf(canvasElement).getAnimations().some(isLoop)).toBe(true));
    }));

    await picture(canvasElement);
  });

  it("cheer", async () => {
    cheerPaging.value = STAMP_WAITING;
    const canvasElement = await mount(overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => cheerPaging.value, {}, "en", WITH_WINNIEBERT), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    inTheHeader(canvasElement);

    await step("before the stamp he shows the Winnie's Mood: paused by the Won, Snooze", () => {
      expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "snooze");
    });

    await step("the stamp lands: he hops and Cheers for as long as it is on, then shows his Mood again", () => withMotion("full", async () => {
      stampPhase(cheerPaging, "show");
      await waitFor(() => expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "cheer"));
      expect(moves(bertOf(canvasElement)).length).toBeGreaterThan(0);
      stampPhase(cheerPaging, "leave");
      expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "cheer");
      stampPhase(cheerPaging, null);
      await waitFor(() => expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "snooze"));
      await Promise.all(moves(bertOf(canvasElement)).map(a => a.finished.catch(() => {})));
    }));

    // The picture: the stamp on, Winniebert Cheering.
    cheerPaging.value = STAMP_WAITING;
    stampPhase(cheerPaging, "show");
    await waitFor(() => expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "cheer"));
    await picture(canvasElement);
  });

  it("party", async () => {
    partyPaging.value = BEFORE_COMPLETE;
    const canvasElement = await mount(overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", () => partyPaging.value, {}, "en", WITH_WINNIEBERT), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    inTheHeader(canvasElement);

    await step("the last Won's stamp: Party at once, over Cheer, with his crown", async () => {
      expect(bertOf(canvasElement)).not.toHaveAttribute("data-mood", "party");
      partyPaging.value = {
        ...BEFORE_COMPLETE,
        queue: [],
        stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
      };
      await waitFor(() => expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "party"));
      expect(bertOf(canvasElement).querySelector("[data-winniebert-crown]")).not.toBeNull();
      // The stamp's hop, which a Won gives him whatever his face.
      await Promise.all(moves(bertOf(canvasElement)).map(a => a.finished.catch(() => {})));
    });

    await step("the Complete entrance is the card's: he stays at Party and adds no jump of his own", () => withMotion("full", async () => {
      partyPaging.value = { ...BEFORE_COMPLETE, queue: [], entrance: true };
      await waitFor(() => expect(canvasElement.querySelector("[data-complete-banner]")).not.toBeNull());
      expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "party");
      expect(moves(bertOf(canvasElement))).toHaveLength(0);
    }));

    await picture(canvasElement);
  });

  it("calm", async () => {
    // The surface's root carries Calm, as the Overlay's page carries it (#693).
    calmPaging.value = STAMP_WAITING;
    const canvasElement = await mount(overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => calmPaging.value, {}, "en", CALM), {
      ...OVERLAY_MOUNT,
      motion: {
        rate: 0.000001,
        reducedIsCalm: true,
        rootAttrs: {
          ...overlayMotion(CALM),
        },
      },
    });
    await restingCard(canvasElement);
    inTheHeader(canvasElement);

    // His body stands still; the face's own accents (the zzz, the sparkles) are the Faces' and follow the engine's Calm (#693).
    await step("under Calm he stands still in his Mood: no breathing, and a stamp changes his face with no hop", () => withMotion("full", async () => {
      const bert = bertOf(canvasElement);
      const body = () => [
        ...bert.getAnimations(),
        ...bert.firstElementChild!.getAnimations(),
      ];
      expect(bert).toHaveAttribute("data-mood", "snooze");
      expect(body()).toHaveLength(0);
      stampPhase(calmPaging, "show");
      await waitFor(() => expect(bert).toHaveAttribute("data-mood", "cheer"));
      expect(body()).toHaveLength(0);
      stampPhase(calmPaging, null);
      await waitFor(() => expect(bert).toHaveAttribute("data-mood", "snooze"));
      expect(body()).toHaveLength(0);
    }));

    await picture(canvasElement);
  });
});
