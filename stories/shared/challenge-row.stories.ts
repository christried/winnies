import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedChallenge } from "../../app/utils/shared-view";
import type { FaceMood } from "../../shared/utils/mood";
import type { WinnieState } from "../../shared/utils/winnie-state";
import { expect, waitFor, within } from "storybook/test";
import { h } from "vue";
import SharedChallengeRow from "../../app/components/shared/shared-challenge-row.vue";
import { finish } from "../support/component-checks";
import { runningLoops, stillLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { LONG_GAME, LONG_SPEC } from "../support/run-fixtures";
import { expectTapeWord, moodOf, pointerOnHeading, ringGaps, rowOf, spokenStates } from "../support/run-rows";
import { SHARED_COMPLETE, SHARED_SAMPLE } from "../support/shared-fixtures";
import { page } from "../support/ui-kit";

// A Challenge's row on the Shared View (#435, frame 17b): read-only, in each state it has. Every state has a colour, a
// shape or icon, and a word: running the pink surface, the ring and the Challenge Timer's spoken "running"; Pinned the
// tape and a visually hidden "Pinned"; Won the Matcha surface, the ★ sticker and the timer's "won". No pill (#499). The Face shows the Mood the Owner's row shows. The clock
// stands still at the fixtures' start, so a running Challenge Timer reads its fixture's time in every picture.

const meta = {
  title: "Shared/Challenge row",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A page of read-only rows, as the Shared View lists them.
 * @param title the page's heading
 * @param challenges the rows, in the list's order
 * @param state the Winnie state
 * @param width the list's width, in pixels
 * @returns the render function
 */
function rows(title: string, challenges: readonly SharedChallenge[], state: WinnieState, width = 1280) {
  return () => () => page(
    title,
    h("ul", { style: `max-width:${width}px;padding:12px 0 0;margin:0;list-style:none;display:flex;flex-direction:column;gap:26px` }, challenges.map(challenge => h("li", { key: challenge.id }, [
      h(SharedChallengeRow, { challenge, winnieState: state }),
    ]))),
  );
}

/** What each row of the sample shows: its Face, the states it says without a pill, its tape and its sticker. */
const EXPECTED: { game: string; mood: FaceMood; words: string; tape: boolean; sticker: boolean }[] = [
  {
    game: "Elden Ring",
    mood: "grumpy",
    words: "Pinned, running",
    tape: true,
    sticker: false,
  },
  {
    game: "Super Mario 64",
    mood: "snooze",
    words: "",
    tape: false,
    sticker: false,
  },
  {
    game: "Cuphead",
    mood: "snooze",
    words: "",
    tape: false,
    sticker: false,
  },
  {
    game: "Celeste",
    mood: "ready",
    words: "",
    tape: false,
    sticker: false,
  },
  {
    game: "Dark Souls III",
    mood: "snooze",
    words: "",
    tape: false,
    sticker: false,
  },
  {
    game: "Hollow Knight",
    mood: "won",
    words: "won",
    tape: false,
    sticker: true,
  },
  {
    game: "Hades",
    mood: "too-easy",
    words: "won",
    tape: false,
    sticker: true,
  },
  {
    game: "Tetris Effect",
    mood: "too-easy",
    words: "won",
    tape: false,
    sticker: true,
  },
];

export const States: Story = {
  render: rows("Shared View rows", SHARED_SAMPLE.challenges, "running"),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(EXPECTED.length));

    await step("each row shows its Face, its tape and its sticker, and says its state without a pill", () => {
      for (const e of EXPECTED) {
        const row = rowOf(canvasElement, e.game);
        expect(moodOf(row), e.game).toBe(e.mood);
        expect(spokenStates(row), e.game).toBe(e.words);
        expect(!!row.querySelector("[data-tape]"), e.game).toBe(e.tape);
        expectTapeWord(row);
        expect(!!row.querySelector("[data-sticker]"), e.game).toBe(e.sticker);
        expect(within(row).getByRole("timer", { name: `Challenge Timer, ${e.game}` })).toBeVisible();
      }
      // The running ring hugs the row: 4px out on every side, a third of the 12px it sat before (#500).
      expect(ringGaps(rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-ring]")!)).toEqual([4, 4, 4, 4]);
    });

    await step("no row has a control", () => {
      expect(canvas.queryAllByRole("button")).toHaveLength(0);
      expect(canvas.queryAllByRole("switch")).toHaveLength(0);
      expect(canvas.queryAllByRole("textbox")).toHaveLength(0);
    });

    await step("the timers read the snapshot: running, paused and never started", () => {
      expect(rowOf(canvasElement, "Elden Ring").querySelector("[role=timer]")).toHaveTextContent("3:12:44");
      expect(rowOf(canvasElement, "Super Mario 64").querySelector("[role=timer]")).toHaveTextContent("4:01:10");
      expect(rowOf(canvasElement, "Celeste").querySelector("[role=timer]")).toHaveTextContent("00:00");
    });

    await step("a Counter reads its count over its Target, full when Won", () => {
      expect(rowOf(canvasElement, "Super Mario 64").querySelector("[data-counter]")).toHaveTextContent("87 / 120");
      expect(rowOf(canvasElement, "Tetris Effect").querySelector("[data-counter]")).toHaveTextContent("150 / 150");
      expect(rowOf(canvasElement, "Celeste").querySelector("[data-counter]")).toBeNull();
    });

    await step("full: the running row's ring breathes and the Won rows' stickers wobble", () => withMotion("full", async () => {
      const ring = rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-ring]")!;
      await waitFor(async () => expect(await runningLoops(ring)).toHaveLength(1));
      const sticker = rowOf(canvasElement, "Hades").querySelector<HTMLElement>("[data-sticker]")!;
      await waitFor(async () => expect(await runningLoops(sticker)).toHaveLength(1));
    }));

    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  },
};

export const Complete: Story = {
  render: rows("Shared View rows of a Complete Winnie", SHARED_COMPLETE.challenges, "complete"),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_COMPLETE.challenges.length));
    for (const c of SHARED_COMPLETE.challenges) {
      const row = rowOf(canvasElement, c.game);
      expect(moodOf(row), c.game).toBe("party");
      expect(spokenStates(row), c.game).toBe(c.pinned
        ? "Pinned, won"
        : "won");
    }
    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  },
};

// Long content (spec #432): a game and a Win Condition of 80 characters each wrap to two lines and are then cut with an
// ellipsis, with no tooltip; the Counter and the Challenge Timer keep their size. The rows are 720px wide, so both texts
// run past two lines.
const MARIO = SHARED_SAMPLE.challenges.find(c => c.game === "Super Mario 64")!;
const MARIO_LONG: SharedChallenge = {
  ...MARIO,
  id: "20000000-0000-4000-8000-000000000020",
  game: LONG_GAME,
  spec: LONG_SPEC,
};

export const LongContent: Story = {
  render: rows("Shared View rows with long content", [MARIO, MARIO_LONG], "running", 720),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(2));
    const [short, long] = canvas.getAllByRole("listitem") as [HTMLElement, HTMLElement];
    const part = (row: HTMLElement, selector: string) => row.querySelector<HTMLElement>(selector)!;
    const lines = (el: HTMLElement) => Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight));

    await step("each 80-character text takes two lines and is cut", () => {
      expect(LONG_GAME).toHaveLength(80);
      expect(LONG_SPEC).toHaveLength(80);
      for (const selector of ["[data-name]", "[data-spec]"]) {
        const el = part(long, selector);
        expect(lines(el), selector).toBe(2);
        expect(el.scrollHeight, selector).toBeGreaterThan(el.clientHeight);
        expect(getComputedStyle(el).webkitLineClamp, selector).toBe("2");
      }
    });

    await step("a text that fits is one line and not cut, and no text has a tooltip", () => {
      for (const selector of ["[data-name]", "[data-spec]"]) {
        const el = part(short, selector);
        expect(lines(el), selector).toBe(1);
        expect(el.scrollHeight, selector).toBe(el.clientHeight);
      }
      expect(document.querySelectorAll("[role=tooltip]")).toHaveLength(0);
    });

    await step("the Counter and the Challenge Timer never shrink", () => {
      for (const selector of ["[data-counter]", "[role=timer]"]) {
        expect(part(long, selector).getBoundingClientRect().width, selector).toBe(part(short, selector).getBoundingClientRect().width);
        expect(part(long, selector).getBoundingClientRect().height, selector).toBe(part(short, selector).getBoundingClientRect().height);
      }
      expect(part(long, "[data-counter]")).toHaveTextContent("87 / 120");
    });

    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  },
};
