import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayRowChallenge } from "../../app/utils/overlay-card";
import type { OverlayFixtureWinnie, OverlayFramePaging } from "../support/overlay-frame";
import { expect, waitFor, within } from "storybook/test";
import { ref } from "vue";
import { overlayMotion } from "../../app/utils/overlay-look/motion";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { isLoop, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { picture, restingCard } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_SINGLE_PAGE_WINNIE, OVERLAY_GLOBALS, overlayFrame, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";

// Winniebert on the Overlay (#694, spec #477 stories 26 and 27; frame 29e): small in the card's header, before the
// Winnie's name, at the 1920 × 1080 source over the busy stand-in. Ready before the Winnie starts; Cheer for as long as
// a WON! stamp is on, then his Mood again; Party while Complete. Under Calm he stands still in his Mood. No Boop: he is
// no button and takes no pointer.

const meta = {
  title: "Overlay/Winniebert",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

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
 * @param canvasElement the story's canvas
 * @returns the box
 */
const bertBox = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-overlay-winniebert]")!;
/**
 * Winniebert himself: the wrapper that breathes and hops, and carries his face as `data-mood`.
 * @param canvasElement the story's canvas
 * @returns his outer wrapper
 */
const bertOf = (canvasElement: HTMLElement) => bertBox(canvasElement).querySelector<HTMLElement>("[data-winniebert]")!;

/**
 * Checks his place and size, the same in every Mood: first in the header, the kit's 76 × 77 px at M, poking above the
 * header's line, hidden from assistive technology and taking no pointer.
 * @param canvasElement the story's canvas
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

export const Ready: Story = {
  name: "Ready",
  render: () => overlayFrame(NOT_STARTED_WINNIE, "busy", undefined, {}, "en", WITH_WINNIEBERT)(),
  async play({ canvasElement, step }) {
    await restingCard(canvasElement);
    inTheHeader(canvasElement);
    expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "ready");
    expect(within(canvasElement).getByRole("heading", { name: "Kitty vs. the world" })).toBeVisible();

    await step("under Full he breathes, as in the Workspace", () => withMotion("full", async () => {
      await waitFor(() => expect(bertOf(canvasElement).getAnimations().some(isLoop)).toBe(true));
    }));

    await picture(canvasElement);
  },
};

/** The Cheer story's pages and stamp, which its play moves on: Elden Ring waits for its stamp, its row still open. */
const WAITING: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: null,
  queue: [JUST_WON_ID],
};
const cheerPaging = ref<OverlayFramePaging>(WAITING);
/**
 * Moves the story on to a phase of Elden Ring's stamp, or past it.
 * @param paging the story's pages
 * @param phase the stamp's phase, or null once it has left
 */
function stampPhase(paging: typeof cheerPaging, phase: "show" | "leave" | null) {
  paging.value = {
    page: 0,
    turn: 0,
    fill: null,
    stamp: phase && { id: JUST_WON_ID, phase, until: 0 },
  };
}

export const Cheer: Story = {
  name: "Cheer",
  render: () => {
    cheerPaging.value = WAITING;
    return overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => cheerPaging.value, {}, "en", WITH_WINNIEBERT)();
  },
  async play({ canvasElement, step }) {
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
    cheerPaging.value = WAITING;
    stampPhase(cheerPaging, "show");
    await waitFor(() => expect(bertOf(canvasElement)).toHaveAttribute("data-mood", "cheer"));
    await picture(canvasElement);
  },
};

/** The Party story: every Challenge Won but Elden Ring, whose stamp is still to come. */
const BEFORE_COMPLETE: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: { from: 0.4, ms: 0 },
  queue: [JUST_WON_ID],
};
const partyPaging = ref<OverlayFramePaging>(BEFORE_COMPLETE);

export const Party: Story = {
  name: "Party",
  render: () => {
    partyPaging.value = BEFORE_COMPLETE;
    return overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", () => partyPaging.value, {}, "en", WITH_WINNIEBERT)();
  },
  async play({ canvasElement, step }) {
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
  },
};

const calmPaging = ref<OverlayFramePaging>(WAITING);

export const Calm: Story = {
  name: "Calm",
  // The surface's root carries Calm, as the Overlay's page carries it (#693).
  parameters: {
    motion: {
      rate: 0.000001,
      reducedIsCalm: true,
      rootAttrs: {
        ...overlayMotion(CALM),
      },
    },
  },
  render: () => {
    calmPaging.value = WAITING;
    return overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => calmPaging.value, {}, "en", CALM)();
  },
  async play({ canvasElement, step }) {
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
  },
};
