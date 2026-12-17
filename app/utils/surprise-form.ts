import type { ComputedRef, Ref } from "vue";
import type { CountedGenre } from "../../shared/utils/genres";
import type { SurpriseDraw, SurpriseEntry, SurpriseReroll } from "../../shared/utils/surprise";
import type { MessageKey, Translate } from "./translate";
import { computed, ref } from "vue";
import { inGenreOrder } from "../../shared/utils/genres";
import { MAX_SURPRISE_HOURS, MIN_SURPRISE_HOURS } from "../../shared/utils/surprise";

// The Surprise in Create Winnie (spec #655, #714; frames 27a–27g): the hours and the Genres an Owner chooses, the
// Challenges Winnies drew for them, and what changes them: a reroll of one, a removal, Reroll all, a new draw. It knows
// no Nuxt and no request of its own: the list of Genres, the draw and the reroll come in (`useCreateWinnie`'s, or a
// component test's), so the unit tests drive it. It never holds a time: the server answers none.

/** The quick picks (spec #655 story 18, #795), each with the hours it sets, in the order they show. */
export const SURPRISE_PICKS = [
  // Half a day, the fewest a Surprise takes
  { key: "halfDay", hours: MIN_SURPRISE_HOURS },
  { key: "day", hours: 12 },
  { key: "marathon", hours: 24 },
] as const;

/** A quick pick's key. */
export type SurprisePick = typeof SURPRISE_PICKS[number]["key"];

/** Each quick pick's words. */
export const SURPRISE_PICK_WORDS = {
  halfDay: "workspace.createModal.surprise.pick.halfDay",
  day: "workspace.createModal.surprise.pick.day",
  marathon: "workspace.createModal.surprise.pick.marathon",
} as const satisfies Record<SurprisePick, MessageKey>;

/** What a draw left: the hours and Genres' keys it was drawn for, its Challenges as they stand now, and its notices. */
export interface SurpriseList {
  hours: number;
  genres: string[];
  entries: SurpriseEntry[];
  /** The Catalog had not enough for the hours: the list shows what it had, with the short notice. */
  short: boolean;
  /** The Catalog had nothing for the choice: no list, the nothing-found notice. */
  empty: boolean;
}

/** What Create Winnie sends of a Surprise: the hours it was drawn for, its list in order and each one's Target. */
export interface SurpriseChoice {
  hours: number;
  winConditionIds: string[];
  /** Each one's Target as the list shows it (#840), in the list's order; 1 for no Counter. */
  targets: number[];
}

/** What the Surprise is built from. The product's are in `useCreateWinnie`. */
export interface SurpriseFormDeps {
  /**
   * The Genres to choose from, those with Games to draw from, with their counts, in the list's order
   * (`GET /api/catalog/genres`, ADR 0014, #858): none until it is read.
   */
  list: Readonly<Ref<readonly CountedGenre[]>>;
  /** Draws for whole hours and the chosen Genres' keys (`POST /api/surprise/draw`). */
  draw: (hours: number, genres: string[]) => Promise<SurpriseDraw>;
  /** Rerolls one of the list (`POST /api/surprise/reroll`). */
  reroll: (body: { hours: number; genres: string[]; listed: string[]; replace: string; target: number }) => Promise<SurpriseReroll>;
  /** The sentence for a failure; the product's is `apiErrorMessage`. */
  failureMessage: (thrown: unknown) => string;
  t: Translate;
}

/** The state and the actions of one Surprise. */
export interface SurpriseForm {
  /** The Surprise's disclosure is open. */
  open: Ref<boolean>;
  /** The hours chosen, whole, `MIN_SURPRISE_HOURS` to `MAX_SURPRISE_HOURS`. */
  hours: Readonly<Ref<number>>;
  /** The quick pick whose hours are the hours, if one is. */
  pick: ComputedRef<SurprisePick | null>;
  /** The Genres to choose from, with their counts, in the list's order. */
  list: Readonly<Ref<readonly CountedGenre[]>>;
  /** The Genres chosen, their keys in the list's order; none for a mix of all. */
  genres: Readonly<Ref<string[]>>;
  /** A draw is on its way: the choices, Surprise me and Reroll all wait. */
  drawing: Readonly<Ref<boolean>>;
  /** What the last draw left, or null before the first. */
  drawn: Readonly<Ref<SurpriseList | null>>;
  /** How many draws have answered: a new one is a new list, which rises in. */
  draws: Readonly<Ref<number>>;
  /** The ids of the Challenges whose reroll is on its way. */
  rolling: Readonly<Ref<string[]>>;
  /** The id of the Challenge a reroll just brought, for the change highlight. */
  replaced: Ref<string | null>;
  /** What failed last, said under Surprise me. */
  error: Readonly<Ref<string | undefined>>;
  /** What a screen reader hears of the last change: whole sentences, in order. */
  announcement: Readonly<Ref<string[]>>;
  /** The name the Winnie gets without one typed: "Surprise - 10 h", while there is a list to create from. */
  defaultName: ComputedRef<string | null>;
  /**
   * Asks for hours: rounded to whole ones and kept within `MIN_SURPRISE_HOURS` to `MAX_SURPRISE_HOURS`; no number
   * changes nothing.
   */
  setHours: (hours: number) => void;
  /** Chooses Genres by their keys (the Genre picker's), kept in the list's order; a key the list lacks is left out. */
  setGenres: (keys: readonly string[]) => void;
  /** Draws for the hours and Genres chosen now (Surprise me). */
  draw: () => Promise<void>;
  /** Draws again for the hours and Genres the list was drawn for (Reroll all). */
  rerollAll: () => Promise<void>;
  /** Rerolls one Challenge of the list, in its place. */
  reroll: (id: string) => Promise<void>;
  /** Takes one Challenge out of the list. */
  remove: (id: string) => void;
  /** A Challenge's name as the buttons and the announcements say it: "game, Variant", or the game alone. */
  challengeName: (entry: SurpriseEntry) => string;
  /** What Create Winnie sends: the list, or null while there is none to create from. */
  chosen: () => SurpriseChoice | null;
  /** As when the modal opens. */
  reset: () => void;
}

/**
 * The Surprise of one Create Winnie modal (spec #655, #714).
 * @param deps the draw, the reroll and the words
 * @returns the state and the actions
 */
export function surpriseForm(deps: SurpriseFormDeps): SurpriseForm {
  const { t } = deps;
  const open = ref(false);
  // It opens at Half a day, the fewest it takes (#795)
  const hours = ref<number>(MIN_SURPRISE_HOURS);
  const { list } = deps;
  const genres = ref<string[]>([]);
  const drawing = ref(false);
  const drawn = ref<SurpriseList | null>(null);
  const draws = ref(0);
  const rolling = ref<string[]>([]);
  const replaced = ref<string | null>(null);
  const error = ref<string>();
  const announcement = ref<string[]>([]);
  // Each draw replaces the list; a reroll that answers for an older list is dropped.
  let generation = 0;

  const pick = computed(() => SURPRISE_PICKS.find(one => one.hours === hours.value)?.key ?? null);
  const listed = computed(() => drawn.value?.entries ?? []);
  const defaultName = computed(() => listed.value.length > 0
    ? t("workspace.createModal.surprise.defaultName", { hours: drawn.value!.hours })
    : null);

  function challengeName(entry: SurpriseEntry) {
    return entry.winCondition
      ? t("workspace.createModal.surprise.challenge", { game: entry.game, winCondition: entry.winCondition })
      : entry.game;
  }

  function setHours(asked: number) {
    if (Number.isNaN(asked))
      return;
    hours.value = Math.min(MAX_SURPRISE_HOURS, Math.max(MIN_SURPRISE_HOURS, Math.round(asked)));
  }

  function setGenres(keys: readonly string[]) {
    genres.value = inGenreOrder(list.value.map(one => one.key), keys);
  }

  async function drawFor(forHours: number, forGenres: string[]) {
    if (drawing.value)
      return;
    drawing.value = true;
    error.value = undefined;
    const mine = ++generation;
    try {
      const answer = await deps.draw(forHours, forGenres);
      const empty = answer.entries.length === 0;
      drawn.value = {
        hours: forHours,
        genres: forGenres,
        entries: answer.entries,
        short: answer.short,
        empty,
      };
      draws.value++;
      rolling.value = [];
      replaced.value = null;
      announcement.value = empty
        ? [
            t("workspace.createModal.surprise.emptyTitle"),
            t("workspace.createModal.surprise.emptyHelp"),
          ]
        : [
            t("workspace.createModal.surprise.announce.drawn", { hours: forHours }),
            ...answer.short
              ? [
                  t("workspace.createModal.surprise.short"),
                ]
              : [],
          ];
    }
    catch (thrown) {
      if (mine === generation)
        error.value = deps.failureMessage(thrown);
    }
    finally {
      drawing.value = false;
    }
  }

  async function reroll(id: string) {
    const list = drawn.value;
    const old = list?.entries.find(entry => entry.id === id);
    if (!list || !old || rolling.value.includes(id))
      return;
    const mine = generation;
    error.value = undefined;
    rolling.value = [...rolling.value, id];
    try {
      const { entry } = await deps.reroll({
        hours: list.hours,
        genres: list.genres,
        listed: list.entries.map(one => one.id),
        replace: id,
        target: old.target,
      });
      if (mine !== generation || !drawn.value)
        return;
      if (!entry) {
        announcement.value = [
          t("workspace.createModal.surprise.announce.nothingToSwap", {
            challenge: challengeName(old),
          }),
        ];
        return;
      }
      drawn.value = {
        ...drawn.value,
        entries: drawn.value.entries.map(one => one.id === id
          ? entry
          : one),
      };
      replaced.value = entry.id;
      announcement.value = [
        t("workspace.createModal.surprise.announce.replaced", {
          challenge: challengeName(entry),
        }),
      ];
    }
    catch (thrown) {
      if (mine === generation)
        error.value = deps.failureMessage(thrown);
    }
    finally {
      rolling.value = rolling.value.filter(one => one !== id);
    }
  }

  function remove(id: string) {
    const list = drawn.value;
    const old = list?.entries.find(entry => entry.id === id);
    if (!list || !old)
      return;
    drawn.value = {
      ...list,
      entries: list.entries.filter(one => one.id !== id),
    };
    if (replaced.value === id)
      replaced.value = null;
    announcement.value = [
      t("workspace.createModal.surprise.announce.removed", {
        challenge: challengeName(old),
      }),
    ];
  }

  function chosen(): SurpriseChoice | null {
    return listed.value.length > 0
      ? {
          hours: drawn.value!.hours,
          winConditionIds: listed.value.map(entry => entry.id),
          targets: listed.value.map(entry => entry.target),
        }
      : null;
  }

  function reset() {
    generation++;
    open.value = false;
    hours.value = MIN_SURPRISE_HOURS;
    genres.value = [];
    drawing.value = false;
    drawn.value = null;
    rolling.value = [];
    replaced.value = null;
    error.value = undefined;
    announcement.value = [];
  }

  return {
    open,
    hours,
    pick,
    list,
    genres,
    drawing,
    drawn,
    draws,
    rolling,
    replaced,
    error,
    announcement,
    defaultName,
    setHours,
    setGenres,
    draw: () => drawFor(hours.value, genres.value),
    rerollAll: () => drawn.value
      ? drawFor(drawn.value.hours, drawn.value.genres)
      : Promise.resolve(),
    reroll,
    remove,
    challengeName,
    chosen,
    reset,
  };
}
