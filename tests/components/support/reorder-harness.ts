// The reordering list as the component tests render it (#421): the product's `ChallengeRows` over fixture Challenges, with
// the rows `run-rows.ts` draws. It keeps the order the list asks for, as the store does in the app (`applyChallengeOrder`),
// and takes a fixture for the save. Its container in the app is `ChallengeList`. The pointer below is the tests' own:
// the events a mouse or a finger sends, dispatched where the list listens.

import type { Component } from "vue";
import type { WinnieState } from "../../../shared/utils/winnie-state";
import type { FixtureChallenge } from "./run-fixtures";
import type { RowDrag } from "./run-rows";
import { within } from "@testing-library/dom";
import { defineComponent, h, nextTick, ref } from "vue";
import ChallengeRows from "../../../app/components/challenge/challenge-rows.vue";
import { sortChallenges } from "../../../shared/utils/sort-challenge";
import { winnieState } from "../../../shared/utils/winnie-state";
import { SAMPLE_WINNIE } from "./run-fixtures";
import { challengeRow } from "./run-rows";

/** The server's answer to a new order: it resolves when the order is stored, or throws. */
export type OrderAnswer = (ids: string[]) => Promise<unknown>;

/** What a harness is told: the save's answer and a spy for the failure the list reports. */
export interface ReorderHarnessOptions {
  save?: OrderAnswer;
  onFail?: (error: unknown) => void;
  /** Hears what the keyboard's steps say in the live region (#422) */
  onAnnounce?: (text: string) => void;
}

/**
 * The rows of a fixture Winnie, which a test can reorder.
 * @param challenges the Challenges
 * @param state the Winnie state
 * @param options the save's answer and a spy for its failure
 * @returns the component
 */
export function reorderHarness(challenges: readonly FixtureChallenge[], state: WinnieState, options: ReorderHarnessOptions = {}) {
  return defineComponent({
    name: "ReorderHarness",
    setup() {
      const list = ref(sortChallenges([...challenges]));
      const order = (ids: string[]) => {
        list.value = sortChallenges(list.value.map(c => ({
          ...c,
          position: ids.indexOf(c.id),
        })));
      };
      // `ChallengeRows` is generic, which `h` cannot infer through: the props are the ones its `defineProps` names.
      return () => h(ChallengeRows as Component, {
        challenges: list.value,
        save: options.save ?? (async () => undefined),
        onOrder: order,
        onFail: options.onFail,
        onAnnounce: options.onAnnounce,
      }, {
        default: (row: RowDrag & { challenge: FixtureChallenge }) => challengeRow(row.challenge, state, {}, row),
      });
    },
  });
}

/** The spies a reorder test passes as its props: the save, its failure and, for the keyboard, the live region. */
export interface ReorderSpies {
  onSave: (ids: string[]) => unknown;
  onFail: (error: unknown) => void;
  onAnnounce?: (text: string) => void;
}

/**
 * The sample Winnie's rows, which a test reorders, reporting to the test's spies.
 * @param args the test's props: the spies for the save, its failure and, if given, the live region
 * @returns the list
 */
export function rowsOf(args: unknown) {
  const spies = args as ReorderSpies;
  return reorderHarness(SAMPLE_WINNIE.challenges, winnieState(SAMPLE_WINNIE), {
    save: ids => spies.onSave(ids) as Promise<unknown>,
    onFail: error => spies.onFail(error),
    onAnnounce: spies.onAnnounce && (text => spies.onAnnounce!(text)),
  });
}

/**
 * The games of a test's rows, from the top.
 * @param canvasElement the part's container
 * @returns each row's game
 */
export function gamesIn(canvasElement: HTMLElement): (string | undefined)[] {
  return within(canvasElement).getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
}

/**
 * The grip of a game's row.
 * @param canvasElement the part's container
 * @param game the row's game
 * @returns the control named "Drag to reorder, {game}"
 */
export function gripOf(canvasElement: HTMLElement, game: string): HTMLElement {
  return within(canvasElement).getByRole("button", { name: `Drag to reorder, ${game}` });
}

/**
 * Sends one pointer event of the test's one pointer.
 * @param type the event
 * @param target where it is dispatched: the grip for the press, the window for the rest, as the list listens
 * @param y the pointer's place down the viewport
 */
function pointer(type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel", target: EventTarget, y: number) {
  target.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientY: y,
  }));
}

/** A row held by the pointer: let it go, or have the pointer taken away. */
export interface HeldRow {
  drop: () => void;
  cancel: () => void;
}

/**
 * Picks a game's row up by its grip and carries it.
 * @param canvasElement the part's container
 * @param game the row's game
 * @param dy how far it is carried, in px, down being positive
 * @returns the held row
 */
export async function carry(canvasElement: HTMLElement, game: string, dy: number): Promise<HeldRow> {
  const grip = gripOf(canvasElement, game);
  const box = grip.getBoundingClientRect();
  const y = box.top + box.height / 2;
  pointer("pointerdown", grip, y);
  // The list closes an open edit card before it measures its rows: the row is in the hand a tick later.
  await nextTick();
  await nextTick();
  // Two steps, as a hand moves: the slot opens on the way.
  pointer("pointermove", window, y + dy / 2);
  pointer("pointermove", window, y + dy);
  return {
    drop: () => pointer("pointerup", window, y + dy),
    cancel: () => pointer("pointercancel", window, y + dy),
  };
}
