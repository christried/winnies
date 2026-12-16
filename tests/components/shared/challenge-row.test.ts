import type { SharedChallenge } from "../../../app/utils/shared-view";
import type { FaceMood } from "../../../shared/utils/mood";
import type { WinnieState } from "../../../shared/utils/winnie-state";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import SharedChallengeRow from "../../../app/components/shared/shared-challenge-row.vue";
import { NOTE_PREVIEW_DELAY_MS } from "../../../app/utils/note-button";
import { expectQuietAfter, finish, parkPointer } from "../support/component-checks";
import { runningLoops, stillLoops, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { noteGone, notePopover, noteShown } from "../support/note-checks";
import { LONG_GAME, LONG_SPEC } from "../support/run-fixtures";
import { expectTapeWord, moodOf, pointerOnHeading, ringGaps, rowOf, spokenStates } from "../support/run-rows";
import { SHARED_COMPLETE, SHARED_NOTES, SHARED_SAMPLE } from "../support/shared-fixtures";
import { step } from "../support/step";
import { expectHidden, expectShown, tooltipOf } from "../support/tooltip";
import { page } from "../support/ui-kit";
import { t } from "../support/words";

// A Challenge's row on the Shared View (#435, frame 17b): read-only, in each state it has. Every state has a colour, a
// shape or icon, and a word: running the pink surface, the ring and the Challenge Timer's spoken "running"; Pinned the
// tape and a visually hidden "Pinned"; Won the Matcha surface, the ★ sticker and the timer's "won". No pill (#499). The Face shows the Mood the Owner's row shows. The clock
// stands still at the fixtures' start, so a running Challenge Timer reads its fixture's time in every picture.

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

// Long content (spec #432): a game and a Variant of 80 characters each wrap to two lines and are then cut with an
// ellipsis, with no tooltip; the Counter and the Challenge Timer keep their size. The rows are 720px wide, so both texts
// run past two lines.
const MARIO = SHARED_SAMPLE.challenges.find(c => c.game === "Super Mario 64")!;

const MARIO_LONG: SharedChallenge = {
  ...MARIO,
  id: "20000000-0000-4000-8000-000000000020",
  game: LONG_GAME,
  spec: LONG_SPEC,
};

// The Note (#582, frame 09b): a row whose Challenge has a Note shows the pill "Note" after its game, named after the
// note. A resting mouse previews it after 300 ms, a click pins it with a close button, and Esc, a press outside, the
// close button or a second click close it, the focus back on the pill. The popover names no Owner (#184): the note is its
// only text. Every note here is test copy.
const noteRow = (game: string) => SHARED_NOTES.challenges.find(c => c.game === game)!;

const ELDEN_NOTE = noteRow("Elden Ring");

const MARIO_NOTE = noteRow("Super Mario 64");

const CELESTE = noteRow("Celeste");

/**
 * The note pill of a row.
 * @param canvasElement the part's container
 * @param challenge the row's Challenge
 * @returns the pill
 */
function pillOf(canvasElement: HTMLElement, challenge: SharedChallenge) {
  return within(rowOf(canvasElement, challenge.game)).getByRole("button", {
    name: t("shared.list.note", { note: challenge.note! }),
  });
}

const LONG_NOTE: SharedChallenge = {
  ...MARIO_NOTE,
  note: "Every star counts, the 120 of them.\nBLJs allowed. Save-state cheese is not.\n"
    + "Chat picks the next level: Supercalifragilisticexpialidocious_and_some_more_letters_without_a_space",
};

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Shared/Challenge row", () => {
  it("states", async () => {
    const canvasElement = await mount(rows("Shared View rows", SHARED_SAMPLE.challenges, "running")(), { motion: MOTION });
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

    await step("a game opens no edit card: no pencil and no \"Click to edit\" on hover (#665)", async () => {
      const game = rowOf(canvasElement, "Celeste").querySelector<HTMLElement>("[data-name]")!;
      expect(getComputedStyle(game).cursor).not.toMatch(/cursor-pencil/);
      await userEvent.hover(game);
      await new Promise(resolve => setTimeout(resolve, 700));
      expect(document.querySelectorAll("[role=tooltip]:popover-open")).toHaveLength(0);
      expect(within(document.body).queryByText(t("workspace.row.clickToEdit"))).toBeNull();
      await userEvent.unhover(game);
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
  });

  it("complete", async () => {
    const canvasElement = await mount(rows("Shared View rows of a Complete Winnie", SHARED_COMPLETE.challenges, "complete")(), { motion: MOTION });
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
  });

  it("long Content", async () => {
    const canvasElement = await mount(rows("Shared View rows with long content", [MARIO, MARIO_LONG], "running", 720)(), { motion: MOTION });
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

    await step("a text that fits is one line and not cut, and has no tooltip", () => {
      for (const selector of ["[data-name]", "[data-spec]"]) {
        const el = part(short, selector);
        expect(lines(el), selector).toBe(1);
        expect(el.scrollHeight, selector).toBe(el.clientHeight);
        expect(tooltipOf(el), selector).toBeNull();
      }
    });

    // #823 (spec #806 story 20): a cut text shows in full in its tooltip, which a Viewer points at.
    await step("a cut text shows its whole on hover", async () => {
      for (const [selector, text] of [
        ["[data-name]", LONG_GAME],
        ["[data-spec]", LONG_SPEC],
      ] as const) {
        const el = part(long, selector);
        await waitFor(() => expect(tooltipOf(el), selector).not.toBeNull());
        expect(tooltipOf(el)).toHaveTextContent(text);
        await userEvent.hover(el);
        await expectShown(el);
        await userEvent.unhover(el);
        await expectHidden(el);
      }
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
  });

  it("note, preview", async () => {
    const canvasElement = await mount(rows("A Shared View row's note, previewed", [ELDEN_NOTE, MARIO_NOTE, CELESTE], "running")(), { motion: MOTION });
    const pill = pillOf(canvasElement, ELDEN_NOTE);

    await step("a row with a note has the pill, named after the note; a row without has none", () => {
      expect(pill).toHaveTextContent(t("shared.list.noteWord"));
      expect(pill).toHaveAttribute("aria-expanded", "false");
      expect(within(rowOf(canvasElement, "Celeste")).queryByRole("button")).toBeNull();
    });

    await step("a resting mouse previews it after the delay, with its line break, and leaving closes it", async () => {
      const resting = getComputedStyle(pill).backgroundColor;
      await userEvent.hover(pill);
      await new Promise(resolve => setTimeout(resolve, NOTE_PREVIEW_DELAY_MS / 2));
      expect(notePopover()).toBeNull();
      const note = await noteShown();
      expect(note).toHaveAttribute("role", "note");
      // The note is the popover's only text: no Owner's name, no heading, and no close button on a preview.
      expect(note.textContent).toBe(ELDEN_NOTE.note);
      expect(getComputedStyle(note.querySelector("[data-note-text]")!).whiteSpace).toBe("pre-line");
      expect(within(note).queryByRole("button")).toBeNull();
      expect(pill).toHaveAttribute("aria-expanded", "true");
      expect(getComputedStyle(pill).backgroundColor).not.toBe(resting);
      await userEvent.unhover(pill);
      await noteGone();
      expect(pill).toHaveAttribute("aria-expanded", "false");
    });

    await userEvent.hover(pill);
    await noteShown();
    await finish(canvasElement);
  });

  it("note, pinned", async () => {
    const canvasElement = await mount(rows("A Shared View row's note, pinned", [MARIO_NOTE, CELESTE], "running")(), { motion: MOTION });
    const canvas = within(canvasElement);
    const pill = pillOf(canvasElement, MARIO_NOTE);
    const heading = canvas.getByRole("heading", { level: 1 });

    await step("under reduced motion the note appears without motion", async () => {
      await expectQuietAfter(() => userEvent.click(pill));
      await noteShown();
      await userEvent.keyboard("{Escape}");
      await noteGone();
    });

    await step("a click pins it: leaving keeps it, a second click closes it", async () => {
      await userEvent.click(pill);
      const note = await noteShown();
      expect(within(note).getByRole("button", {
        name: t("shared.list.closeNote"),
      })).toBeVisible();
      await userEvent.unhover(pill);
      await parkPointer();
      expect(notePopover()).not.toBeNull();
      await userEvent.click(pill);
      await noteGone();
      expect(pill).toHaveFocus();
    });

    await step("Esc, a press outside and the close button close it", async () => {
      await userEvent.click(pill);
      await noteShown();
      await userEvent.keyboard("{Escape}");
      await noteGone();
      expect(pill).toHaveFocus();

      await userEvent.click(pill);
      await noteShown();
      await userEvent.click(heading);
      await noteGone();

      await userEvent.click(pill);
      const note = await noteShown();
      await userEvent.click(within(note).getByRole("button", {
        name: t("shared.list.closeNote"),
      }));
      await noteGone();
      expect(pill).toHaveFocus();
    });

    await step("the keyboard: Enter and Space open it, Esc closes it, the focus stays on the pill", async () => {
      pill.focus();
      await new Promise(resolve => setTimeout(resolve, NOTE_PREVIEW_DELAY_MS * 2));
      expect(notePopover()).toBeNull();
      await userEvent.keyboard("{Enter}");
      await noteShown();
      expect(pill).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await noteGone();
      await userEvent.keyboard(" ");
      await noteShown();
      await userEvent.keyboard("{Escape}");
      await noteGone();
      expect(pill).toHaveFocus();
    });

    await userEvent.click(pill);
    await noteShown();
    await parkPointer();
    await finish(canvasElement);
  });

  it("note, long", async () => {
    const canvasElement = await mount(rows("A Shared View row's long note", [LONG_NOTE], "running", 720)(), { motion: MOTION });
    await userEvent.click(pillOf(canvasElement, LONG_NOTE));
    const note = await noteShown();
    const text = note.querySelector<HTMLElement>("[data-note-text]")!;
    // Its lines stay, and the word without a space wraps inside the popover instead of running out of it.
    expect(text.textContent).toBe(LONG_NOTE.note);
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    expect(note.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  });
});
