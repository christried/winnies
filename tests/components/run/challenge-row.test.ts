import type { Mock } from "vitest";
import type { FaceMood } from "../../../shared/utils/mood";
import type { WinnieState } from "../../../shared/utils/winnie-state";
import type { FixtureChallenge } from "../support/run-fixtures";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { finish, parkPointer } from "../support/component-checks";
import { runningLoops, stillLoops, withDialect, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneRowLines, expectPhoneWidth } from "../support/phone";
import { challenge, LONG_GAME, LONG_SPEC, SAMPLE_CHALLENGES } from "../support/run-fixtures";
import { challengeList, expectTapeWord, moodOf, pointerOnHeading, ringGaps, rowOf, sample, spokenStates } from "../support/run-rows";
import { step } from "../support/step";
import { page } from "../support/ui-kit";
import { control, t } from "../support/words";

// The Challenge row (#416): the handoff's `challenge-row` on the prototype's grid, in each state it has. The rows are the
// app's presentational `ChallengeRow` with its slots filled as the Workspace fills them (`stories/support/run-rows.ts`).
// The clock stands still at the fixtures' start, so a running Challenge Timer reads its fixture's time in every picture.
//
// The words checked below are the product's: the controls' names (06-copy.md `row.labels`, with the game after them as the
// maintainer worded it for #416) and the state words of 07-accessibility.md's non-colour cues.
//
// The pictures: the loops (the running ring, the sticker, the Face's accents) are cancelled after the play, so each
// stands as the server draws it.

interface Spied { onPlay: Mock<(...args: unknown[]) => void>; onWin: Mock<(...args: unknown[]) => void> }
const spied = (args: unknown) => args as Spied;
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
/** What each row of `States` shows: its Face, the states it says without a pill (#499), its tape, and its controls' state. */
const EXPECTED: { game: string; mood: FaceMood; words: string; tape: boolean; play: string; win: string }[] = [
  {
    game: "Elden Ring",
    mood: "grumpy",
    words: "Pinned, running",
    tape: true,
    play: "Pause",
    win: "Mark Won",
  },
  {
    game: "Super Metroid",
    mood: "fired-up",
    words: "running",
    tape: false,
    play: "Pause",
    win: "Mark Won",
  },
  {
    game: "Super Mario 64",
    mood: "snooze",
    words: "",
    tape: false,
    play: "Start",
    win: "Mark Won",
  },
  {
    game: "Celeste",
    mood: "ready",
    words: "",
    tape: false,
    play: "Start",
    win: "Mark Won",
  },
  {
    game: "Dark Souls III",
    mood: "snooze",
    words: "",
    tape: false,
    play: "Start",
    win: "Mark Won",
  },
  {
    game: "Hollow Knight",
    mood: "won",
    words: "won",
    tape: false,
    play: "Won",
    win: "Won · undo",
  },
  {
    game: "Hades",
    mood: "too-easy",
    words: "Pinned, won",
    tape: false,
    play: "Won",
    win: "Won · undo",
  },
  {
    game: "Tetris Effect",
    mood: "too-easy",
    words: "won",
    tape: false,
    play: "Won",
    win: "Won · undo",
  },
];
// Every Challenge Won: the Winnie is Complete, and every Face is in Party.
const ALL_WON: readonly FixtureChallenge[] = SAMPLE_CHALLENGES.map(c => ({
  ...c,
  status: "won",
  runningSince: null,
  count: c.target,
}));
// Frame 12's rows (#427): a Challenge with a Counter, twice, with a short game and Variant and with 80 characters
// each. The long one keeps the short one's height and columns, its texts are cut, and only a cut text has a tooltip, but for
// the game's "Click to edit" (#665), which the game always has, under the whole game when it is cut.
const MARIO = sample("Super Mario 64");
const MARIO_LONG: FixtureChallenge = {
  ...MARIO,
  id: "20000000-0000-4000-8000-000000000020",
  game: LONG_GAME,
  spec: LONG_SPEC,
};
const LONG_PAIR = [MARIO, MARIO_LONG];
/** The popovers of the tooltips that are open now. */
function openTooltips() {
  return [
    ...document.querySelectorAll<HTMLElement>("[role=\"tooltip\"]"),
  ].filter(tip => tip.matches(":popover-open"));
}
/** Every control and the Challenge Timer of a row, in the grid's order, with where each sits. */
function placed(row: HTMLElement) {
  return [
    ...row.querySelectorAll<HTMLElement>("button, [role=switch], [role=timer], input"),
  ].map((el) => {
    const { left, width, height, top } = el.getBoundingClientRect();
    return [
      left,
      width,
      height,
      top - row.getBoundingClientRect().top,
    ];
  });
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Challenge row", () => {
  it("states", async () => {
    const args = {
      onPlay: vi.fn(),
      onWin: vi.fn(),
    };
    const canvasElement = await mount(rows("Challenge row states", STATES, "running")(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(STATES.length));

    await step("each row shows its Face and its controls, named after its game, and says its state without a pill", () => {
      for (const e of EXPECTED) {
        const row = rowOf(canvasElement, e.game);
        const inRow = within(row);
        expect(moodOf(row), e.game).toBe(e.mood);
        expect(spokenStates(row), e.game).toBe(e.words);
        expect(!!row.querySelector("[data-tape]"), e.game).toBe(e.tape);
        expectTapeWord(row);
        expect(!!row.querySelector("[data-sticker]"), e.game).toBe(e.win === "Won · undo");

        const play = inRow.getByRole("button", { name: `${e.play}, ${e.game}` });
        // A Won Challenge cannot start. It keeps its focus, so its tooltip can say why (#510): `aria-disabled`, not `disabled`.
        expect(play.getAttribute("aria-disabled") === "true", e.game).toBe(e.play === "Won");
        expect((play as HTMLButtonElement).disabled, e.game).toBe(false);
        const win = inRow.getByRole("switch", { name: `${e.win}, ${e.game}` });
        expect(win).toHaveAttribute("aria-checked", String(e.win === "Won · undo"));
        expect(inRow.getByRole("button", { name: `More options for ${e.game}` })).toBeVisible();
        expect(inRow.getByRole("timer", { name: `Challenge Timer, ${e.game}` })).toBeVisible();
      }
      // The running ring hugs the row and its play toggle: 2px out on every side, a third of the prototype's 6px (#500).
      for (const game of ["Elden Ring", "Super Metroid"]) {
        const row = rowOf(canvasElement, game);
        expect(ringGaps(row.querySelector<HTMLElement>(":scope [data-mid] > div > [data-ring]")!), game).toEqual([2, 2, 2, 2]);
        expect(ringGaps(within(row).getByRole("button", { name: `Pause, ${game}` }).querySelector<HTMLElement>("[data-ring]")!), game).toEqual([2, 2, 2, 2]);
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
      await userEvent.click(celeste.getByRole("button", {
        name: control("ui.playToggle.start", "Celeste"),
      }));
      expect(spied(args).onPlay).toHaveBeenLastCalledWith(CELESTE.id, true);
      await userEvent.click(celeste.getByRole("switch", {
        name: control("ui.winToggle.markWon", "Celeste"),
      }));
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
  });

  // Every state on a phone (#673, frame 04-phone): each row in its three lines, the grip always in sight, the toggles by a
  // press as on a desktop.
  it("states, on a phone", async () => {
    const args = {
      onPlay: vi.fn(),
      onWin: vi.fn(),
    };
    const canvasElement = await mount(rows("Challenge row states on a phone", STATES, "running")(args), { motion: MOTION, viewport: "phone" });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(STATES.length));
    expectPhoneWidth();
    for (const row of canvas.getAllByRole("listitem")) {
      expectPhoneRowLines(row);
      expect(getComputedStyle(row.querySelector("[data-grip]")!).opacity, "the grip in sight").toBe("1");
    }
    const celeste = within(rowOf(canvasElement, "Celeste"));
    await userEvent.click(celeste.getByRole("button", { name: "Start, Celeste" }));
    expect(spied(args).onPlay).toHaveBeenLastCalledWith(CELESTE.id, true);
    await userEvent.click(celeste.getByRole("switch", { name: "Mark Won, Celeste" }));
    expect(spied(args).onWin).toHaveBeenLastCalledWith(CELESTE.id, true);
    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  });

  it("complete", async () => {
    const args = {
      onPlay: vi.fn(),
      onWin: vi.fn(),
    };
    const canvasElement = await mount(rows("Challenge rows of a Complete Winnie", ALL_WON, "complete")(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(ALL_WON.length));
    for (const c of ALL_WON) {
      const row = rowOf(canvasElement, c.game);
      expect(moodOf(row), c.game).toBe("party");
      expect(within(row).getByRole("switch", { name: `Won · undo, ${c.game}` })).toHaveAttribute("aria-checked", "true");
      expect(within(row).getByRole("button", { name: `Won, ${c.game}` })).toHaveAttribute("aria-disabled", "true");
    }
    stillLoops(canvasElement);
    await pointerOnHeading(canvasElement);
    await finish(canvasElement);
  });

  it("long content", async () => {
    const args = {
      onPlay: vi.fn(),
      onWin: vi.fn(),
    };
    const canvasElement = await mount(rows("Challenge rows with long content", LONG_PAIR, "running")(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(LONG_PAIR.length));
    const [short, long] = canvas.getAllByRole("listitem") as [HTMLElement, HTMLElement];
    const lineOf = (row: HTMLElement, selector: string) => row.querySelector<HTMLElement>(selector)!;
    const isCut = (el: HTMLElement) => el.scrollWidth > el.clientWidth;

    await step("an 80-character row keeps its height and its columns", () => {
      expect(LONG_GAME).toHaveLength(80);
      expect(LONG_SPEC).toHaveLength(80);
      expect(long.getBoundingClientRect().height).toBe(short.getBoundingClientRect().height);
      expect(placed(long)).toEqual(placed(short));
      // The Counter and the Challenge Timer read in full, whatever the text beside them.
      expect(within(long).getByRole("timer", { name: `Challenge Timer, ${LONG_GAME}` })).toBeVisible();
      expect(within(long).getByRole("button", { name: `Increase ${LONG_GAME}` })).toBeVisible();
    });

    await step("each text is on one line and cut; the text that fits is not", async () => {
      for (const el of [
        lineOf(long, "[data-name]"),
        lineOf(long, "[data-spec]"),
      ]) {
        await waitFor(() => expect(isCut(el)).toBe(true));
        expect(el.getBoundingClientRect().height).toBeLessThan(Number.parseFloat(getComputedStyle(el).lineHeight) * 1.5);
        expect(getComputedStyle(el).textOverflow).toBe("ellipsis");
      }
      expect(isCut(lineOf(short, "[data-name]"))).toBe(false);
      expect(isCut(lineOf(short, "[data-spec]"))).toBe(false);
    });

    // Under Broadcast no tooltip ever shows (the Overlay has none); the Workspace's dialect is none.
    await withDialect(null, async () => {
      const clickToEdit = t("workspace.row.clickToEdit");
      /** The lines of the one bubble that is up. */
      const bubbleLines = () => [
        ...openTooltips()[0]!.querySelectorAll("[data-bubble] > span"),
      ].map(line => line.textContent);

      await step("a Variant that fits has no tooltip and no Tab stop", async () => {
        const spec = lineOf(short, "[data-spec]");
        expect(spec).not.toHaveAttribute("tabindex");
        await userEvent.hover(spec);
        await new Promise(resolve => setTimeout(resolve, 700));
        expect(openTooltips()).toHaveLength(0);
        await userEvent.unhover(spec);
      });

      await step("a game that fits shows the pencil and says \"Click to edit\" on hover, and brings no Tab stop", async () => {
        const game = lineOf(short, "[data-name]");
        expect(game).not.toHaveAttribute("tabindex");
        // The clay pencil, over the row's open hand (#665).
        expect(getComputedStyle(game).cursor).toMatch(/cursor-pencil\.png.* pointer$/);
        expect(getComputedStyle(short.querySelector("[data-mid] > div")!).cursor).toMatch(/cursor-grab\.png.* grab$/);
        await userEvent.hover(game);
        await waitFor(() => expect(openTooltips()).toHaveLength(1));
        expect(bubbleLines()).toEqual([clickToEdit]);
        await userEvent.unhover(game);
        await waitFor(() => expect(openTooltips()).toHaveLength(0));
      });

      await step("a cut text shows itself whole in a tooltip on hover, the game with \"Click to edit\" under it", async () => {
        for (const [selector, lines] of [
          [
            "[data-name]",
            [LONG_GAME, clickToEdit],
          ],
          [
            "[data-spec]",
            [LONG_SPEC],
          ],
        ] as const) {
          const line = lineOf(long, selector);
          await userEvent.hover(line);
          await waitFor(() => expect(openTooltips()).toHaveLength(1));
          expect(bubbleLines()).toEqual(lines);
          await userEvent.unhover(line);
          await waitFor(() => expect(openTooltips()).toHaveLength(0));
        }
      });

      await step("and on the keyboard's focus, which a Tab reaches, the game without \"Click to edit\": Enter edits nothing", async () => {
        // From the row above, whose last control is its menu.
        within(short).getByRole("button", { name: `More options for ${MARIO.game}` }).focus();
        await userEvent.tab();
        // The row's grip is a Tab stop (#421), and comes before the game.
        expect(within(long).getByRole("button", { name: `Drag to reorder, ${LONG_GAME}` })).toHaveFocus();
        await userEvent.tab();
        expect(lineOf(long, "[data-name]")).toHaveFocus();
        await waitFor(() => expect(openTooltips()).toHaveLength(1));
        expect(bubbleLines()).toEqual([LONG_GAME]);
        await userEvent.tab();
        expect(lineOf(long, "[data-spec]")).toHaveFocus();
        await waitFor(() => expect(openTooltips()).toHaveLength(1));
        expect(openTooltips()[0]).toHaveTextContent(LONG_SPEC);
        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(openTooltips()).toHaveLength(0));
      });
    });

    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});
