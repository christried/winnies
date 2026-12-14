// The fixtures of Surprise me's stories (#714, frames 27c–27f): what `/api/surprise/draw` and `/api/surprise/reroll`
// answer, invented in their shapes (`shared/utils/surprise.ts`). The form under the stories is the product's
// (`surpriseForm`); only its requests are the stories' own.

import type { SurpriseFormDeps } from "../../app/utils/surprise-form";
import type { SurpriseDraw, SurpriseEntry, SurpriseReroll } from "../../shared/utils/surprise";

/** Frame 27c's six: an 80-character game, one without a Win Condition. */
export const SIX: SurpriseEntry[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    game: "Elden Ring",
    winCondition: "No hits",
    genres: ["soulslike", "rpg"],
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    game: "The Legend of Heroes: Trails of Cold Steel IV · The End of Saga · Definitive Cut",
    winCondition: "Nightmare, no deaths",
    genres: ["rpg"],
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    game: "Celeste",
    winCondition: "Every B-side",
    genres: ["platformer"],
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    game: "Tetris Effect: Connected",
    winCondition: "",
    genres: ["puzzle"],
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    game: "Hollow Knight",
    winCondition: "Pantheon of Hallownest",
    genres: ["metroidvania"],
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    game: "Super Mario Odyssey",
    winCondition: "Every moon in the Cap Kingdom",
    genres: ["platformer"],
  },
];

/** What a reroll brings: frame 27c's row 5. */
export const HADES: SurpriseEntry = {
  id: "00000000-0000-4000-8000-000000000007",
  game: "Hades",
  winCondition: "32 Heat",
  genres: ["roguelike"],
};

/** Frame 27d's marathon of fifty. */
export const FIFTY: SurpriseEntry[] = Array.from({ length: 50 }, (_, i) => ({
  id: `00000000-0000-4000-8000-1000000000${String(i).padStart(2, "0")}`,
  game: `Marathon game ${i + 1}`,
  winCondition: i % 7 === 3
    ? ""
    : `Win Condition ${i + 1}`,
  genres: [],
}));

/**
 * The draw answers with a list.
 * @param entries what it drew
 * @param short whether the Catalog had not enough
 * @returns the draw
 */
export function draws(entries: SurpriseEntry[], short = false): SurpriseFormDeps["draw"] {
  return async (): Promise<SurpriseDraw> => ({ entries, short });
}

/**
 * The draw answers each press with the next of `answers`, the last one again once they are used up.
 * @param answers each draw's list and whether it fell short
 * @returns the draw
 */
export function drawsInTurn(...answers: [SurpriseEntry[], boolean][]): SurpriseFormDeps["draw"] {
  let next = 0;
  return async (): Promise<SurpriseDraw> => {
    const [entries, short] = answers[Math.min(next++, answers.length - 1)]!;
    return { entries, short };
  };
}

/**
 * The reroll answers each press with the next of `answers`, then with nothing to swap.
 * @param answers what each reroll brings, in turn; null for nothing to swap
 * @returns the reroll
 */
export function rerolls(...answers: (SurpriseEntry | null)[]): SurpriseFormDeps["reroll"] {
  let next = 0;
  return async (): Promise<SurpriseReroll> => ({ entry: answers[next++] ?? null });
}

/** What a second reroll brings, where the first brought Hades. */
export const CUPHEAD: SurpriseEntry = {
  id: "00000000-0000-4000-8000-000000000008",
  game: "Cuphead",
  winCondition: "Expert, every boss",
  genres: ["action"],
};

/**
 * A reroll that waits until the story lets it answer: the row's rolling state is the point.
 * @param entries what each reroll brings once let go, in turn
 * @returns the reroll, and `answer`, which lets every waiting reroll answer
 */
export function heldReroll(...entries: SurpriseEntry[]) {
  const waiting: (() => void)[] = [];
  let next = 0;
  return {
    reroll: (): Promise<SurpriseReroll> => {
      const entry = entries[next++] ?? null;
      return new Promise((resolve) => {
        waiting.push(() => resolve({ entry }));
      });
    },
    answer: () => waiting.splice(0).forEach(go => go()),
  };
}
