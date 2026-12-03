import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FaceMood, WinnieState } from "../../shared/utils/mood";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import { finish } from "../support/component-checks";
import { runningLoops, stillLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { realPointer } from "../support/real-pointer";
import { challenge, SAMPLE_CHALLENGES } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { page } from "../support/ui-kit";

// The Challenge row (#416): the handoff's `challenge-row` on the prototype's grid, in each state it has. The rows are the
// app's presentational `ChallengeRow` with its slots filled as the Workspace fills them (`stories/support/run-rows.ts`).
// The clock stands still at the fixtures' start, so a running Challenge Timer reads its fixture's time in every picture.
//
// The words checked below are the product's: the controls' names (06-copy.md `row.labels`, with the game after them as the
// maintainer worded it for #416) and the state words of 07-accessibility.md's non-colour cues.
//
// The pictures: the loops (the running ring, the sticker, the Face's accents) are cancelled after the play, so each
// stands as the server draws it.

interface Spied { onPlay: ReturnType<typeof fn>; onWin: ReturnType<typeof fn> }
const spied = (args: unknown) => args as Spied;

const meta = {
  title: "Run/Challenge row",
  decorators: [withMotionSurface],
  // The clock barely moves: the running rows show their fixtures' time.
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onPlay: fn(),
    onWin: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A Challenge of the sample Winnie.
 * @param game its game
 * @returns the fixture
 */
function sample(game: string): FixtureChallenge {
  const found = SAMPLE_CHALLENGES.find(c => c.game === game);
  if (!found)
    throw new Error(`No sample Challenge "${game}".`);
  return found;
}

const ELDEN_RING = sample("Elden Ring");
const CELESTE = sample("Celeste");
const HADES = sample("Hades");

// A running Challenge that is not Pinned, 12 minutes in.
const SUPER_METROID = challenge(10, ELDEN_RING.winnieId, {
  game: "Super Metroid",
  spec: "Any% under an hour",
  status: "active",
  accumulatedSeconds: 12 * 60,
  runningSince: ELDEN_RING.runningSince,
});
// A Won Challenge that was Pinned: it keeps its pin, not its tape (#181).
const HADES_PINNED: FixtureChallenge = { ...HADES, pinned: true };

/** Every state of a row, in the list's order: Pinned, Open, Won. */
const STATES: readonly FixtureChallenge[] = [
  ELDEN_RING,
  SUPER_METROID,
  sample("Super Mario 64"),
  CELESTE,
  sample("Dark Souls III"),
  sample("Hollow Knight"),
  HADES_PINNED,
  sample("Tetris Effect"),
];

/**
 * A page of rows.
 * @param title the page's heading
 * @param challenges the rows
 * @param state the Winnie state
 * @returns the render function
 */
function rows(title: string, challenges: readonly FixtureChallenge[], state: WinnieState) {
  return (args: unknown) => () => page(
    title,
    h("div", { style: "max-width:1080px;padding-top:12px" }, [
      challengeList(challenges, state, {
        onPlay: spied(args).onPlay,
        onWin: spied(args).onWin,
      }),
    ]),
  );
}

/**
 * The row of a game.
 * @param canvasElement the story's canvas
 * @param game the row's game
 * @returns its list item
 */
function rowOf(canvasElement: HTMLElement, game: string): HTMLElement {
  const item = within(canvasElement).getAllByRole("listitem").find(li => li.querySelector("[data-name]")?.textContent === game);
  expect(item, game).toBeDefined();
  return item!;
}

/**
 * Rests the runner's real mouse on the page's heading. `parkPointer` leaves it in the middle of the body, which here can
 * be the edge of a row: the row lifts away from it on hover (the Showcase lifts by 8px) and comes back under it, and the
 * picture never settles.
 * @param canvasElement the story's canvas
 */
async function pointerOnHeading(canvasElement: HTMLElement) {
  const pointer = await realPointer();
  await pointer?.hover(within(canvasElement).getByRole("heading", { level: 1 }));
}

const moodOf = (row: HTMLElement) => row.querySelector("[data-face]")?.getAttribute("data-mood");

/** What each row of `States` shows: its Face, its words, its pin and tape, and its controls' state. */
const EXPECTED: { game: string; mood: FaceMood; words: string; pin: boolean; tape: boolean; play: string; win: string }[] = [
  {
    game: "Elden Ring",
    mood: "grumpy",
    words: "Pinned, Running",
    pin: true,
    tape: true,
    play: "Pause",
    win: "Mark Won",
  },
  {
    game: "Super Metroid",
    mood: "fired-up",
    words: "Running",
    pin: false,
    tape: false,
    play: "Pause",
    win: "Mark Won",
  },
  {
    game: "Super Mario 64",
    mood: "snooze",
    words: "",
    pin: false,
    tape: false,
    play: "Start",
    win: "Mark Won",
  },
  {
    game: "Celeste",
    mood: "ready",
    words: "",
    pin: false,
    tape: false,
    play: "Start",
    win: "Mark Won",
  },
  {
    game: "Dark Souls III",
    mood: "snooze",
    words: "",
    pin: false,
    tape: false,
    play: "Start",
    win: "Mark Won",
  },
  {
    game: "Hollow Knight",
    mood: "won",
    words: "Won",
    pin: false,
    tape: false,
    play: "Won",
    win: "Won · undo",
  },
  {
    game: "Hades",
    mood: "too-easy",
    words: "Pinned, Won",
    pin: true,
    tape: false,
    play: "Won",
    win: "Won · undo",
  },
  {
    game: "Tetris Effect",
    mood: "too-easy",
    words: "Won",
    pin: false,
    tape: false,
    play: "Won",
    win: "Won · undo",
  },
];

export const States: Story = {
  render: rows("Challenge row states", STATES, "running"),
  async play({ canvasElement, args, step }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(STATES.length));

    await step("each row shows its Face, its words and its controls, named after its game", () => {
      for (const e of EXPECTED) {
        const row = rowOf(canvasElement, e.game);
        const inRow = within(row);
        expect(moodOf(row), e.game).toBe(e.mood);
        expect(row.querySelector("[data-words]")?.textContent ?? "", e.game).toBe(e.words);
        expect(!!row.querySelector("[data-pin]"), e.game).toBe(e.pin);
        expect(!!row.querySelector("[data-tape]"), e.game).toBe(e.tape);
        expect(!!row.querySelector("[data-sticker]"), e.game).toBe(e.win === "Won · undo");

        const play = inRow.getByRole("button", { name: `${e.play}, ${e.game}` });
        // A Won Challenge cannot start.
        expect((play as HTMLButtonElement).disabled, e.game).toBe(e.play === "Won");
        const win = inRow.getByRole("switch", { name: `${e.win}, ${e.game}` });
        expect(win).toHaveAttribute("aria-checked", String(e.win === "Won · undo"));
        expect(inRow.getByRole("button", { name: `More options for ${e.game}` })).toBeVisible();
        expect(inRow.getByRole("timer", { name: `Challenge Timer, ${e.game}` })).toBeVisible();
      }
      // The running Challenge Timers read their fixtures' time, the untouched one 00:00.
      expect(rowOf(canvasElement, "Elden Ring").querySelector("[role=timer]")).toHaveTextContent("3:12:44");
      expect(rowOf(canvasElement, "Celeste").querySelector("[role=timer]")).toHaveTextContent("00:00");
      // The Counter sits on the rows with a Target only.
      expect(within(rowOf(canvasElement, "Super Mario 64")).getByRole("button", { name: "Increase Super Mario 64" })).toBeVisible();
      expect(within(rowOf(canvasElement, "Celeste")).queryByRole("button", { name: /^Increase/ })).toBeNull();
    });

    await step("the toggles ask the container, and change nothing themselves", async () => {
      const celeste = within(rowOf(canvasElement, "Celeste"));
      await userEvent.click(celeste.getByRole("button", { name: "Start, Celeste" }));
      expect(spied(args).onPlay).toHaveBeenLastCalledWith(CELESTE.id, true);
      await userEvent.click(celeste.getByRole("switch", { name: "Mark Won, Celeste" }));
      expect(spied(args).onWin).toHaveBeenLastCalledWith(CELESTE.id, true);

      const elden = within(rowOf(canvasElement, "Elden Ring"));
      await userEvent.click(elden.getByRole("button", { name: "Pause, Elden Ring" }));
      expect(spied(args).onPlay).toHaveBeenLastCalledWith(ELDEN_RING.id, false);
      await userEvent.click(within(rowOf(canvasElement, "Hades")).getByRole("switch", { name: "Won · undo, Hades" }));
      expect(spied(args).onWin).toHaveBeenLastCalledWith(HADES.id, false);
      expect(moodOf(rowOf(canvasElement, "Celeste"))).toBe("ready");
    });

    await step("full: the running rows' rings breathe and the Won rows' stickers wobble", () => withMotion("full", async () => {
      for (const game of ["Elden Ring", "Super Metroid"]) {
        const ring = rowOf(canvasElement, game).querySelector<HTMLElement>(":scope [data-mid] > div > [data-ring]")!;
        await waitFor(async () => expect(await runningLoops(ring)).toHaveLength(1));
      }
      for (const game of ["Hollow Knight", "Hades", "Tetris Effect"]) {
        const sticker = rowOf(canvasElement, game).querySelector<HTMLElement>("[data-sticker]")!;
        await waitFor(async () => expect(await runningLoops(sticker)).toHaveLength(1));
      }
    }));

    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  },
};

// Every Challenge Won: the Winnie is Complete, and every Face is in Party.
const ALL_WON: readonly FixtureChallenge[] = SAMPLE_CHALLENGES.map(c => ({
  ...c,
  status: "won",
  runningSince: null,
  count: c.target,
}));

export const Complete: Story = {
  render: rows("Challenge rows of a Complete Winnie", ALL_WON, "complete"),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(ALL_WON.length));
    for (const c of ALL_WON) {
      const row = rowOf(canvasElement, c.game);
      expect(moodOf(row), c.game).toBe("party");
      expect(within(row).getByRole("switch", { name: `Won · undo, ${c.game}` })).toHaveAttribute("aria-checked", "true");
      expect(within(row).getByRole("button", { name: `Won, ${c.game}` })).toBeDisabled();
    }
    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  },
};
