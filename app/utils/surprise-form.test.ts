import type { SurpriseDraw, SurpriseEntry, SurpriseReroll } from "../../shared/utils/surprise";
import type { SurpriseFormDeps } from "./surprise-form";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { deferred } from "../../tests/support/deferred";
import { countedGenreList } from "../../tests/support/genres";
import { translatorFor } from "../../tests/support/translator";
import { SURPRISE_PICK_WORDS, SURPRISE_PICKS, surpriseForm } from "./surprise-form";

// The Surprise in Create Winnie (spec #655 stories 16–24, 30–32, 35–37, 42, 51; #714): what an Owner chooses, what
// Winnies drew for it and what a screen reader hears. The list of Genres, the draw and the reroll are the test's own, in
// the shapes `/api/catalog/genres`, `/api/surprise/draw` and `/api/surprise/reroll` answer.

const ELDEN: SurpriseEntry = {
  id: "a1",
  game: "Elden Ring",
  winCondition: "No hits",
  genres: ["soulslike"],
  target: 1,
};
const TETRIS: SurpriseEntry = {
  id: "a2",
  game: "Tetris Effect: Connected",
  winCondition: "",
  genres: ["puzzle"],
  target: 3,
};
const CELESTE: SurpriseEntry = {
  id: "a3",
  game: "Celeste",
  winCondition: "Every B-side",
  genres: ["platformer"],
  target: 1,
};
const HADES: SurpriseEntry = {
  id: "a4",
  game: "Hades",
  winCondition: "32 Heat",
  genres: ["roguelike"],
  target: 1,
};

function form(more: Partial<SurpriseFormDeps> = {}, language: "en" | "de" = "en") {
  const draw = vi.fn(async (): Promise<SurpriseDraw> => ({
    entries: [ELDEN, TETRIS, CELESTE],
    short: false,
  }));
  const reroll = vi.fn(async (): Promise<SurpriseReroll> => ({ entry: HADES }));
  const f = surpriseForm({
    list: ref(countedGenreList()),
    draw,
    reroll,
    failureMessage: () => "Something went wrong.",
    t: translatorFor(language),
    ...more,
  });
  return { f, draw, reroll };
}

describe("surpriseForm", () => {
  it("opens at Half a day's 6 h with no Genres and nothing drawn", () => {
    const { f } = form();

    expect(f.hours.value).toBe(6);
    expect(f.pick.value).toBe("halfDay");
    expect(f.genres.value).toEqual([]);
    expect(f.drawn.value).toBeNull();
    expect(f.chosen()).toBeNull();
    expect(f.defaultName.value).toBeNull();
  });

  it("offers Half a day, A day and A marathon, in that order", () => {
    expect(SURPRISE_PICKS).toEqual([
      { key: "halfDay", hours: 6 },
      { key: "day", hours: 12 },
      { key: "marathon", hours: 24 },
    ]);
    const t = translatorFor("de");
    expect(SURPRISE_PICKS.map(one => t(SURPRISE_PICK_WORDS[one.key]))).toEqual(["Ein halber Tag", "Ein Tag", "Ein Marathon"]);
  });

  it("takes whole hours from 6 to 99, and a quick pick only where its hours are the hours", () => {
    const { f } = form();

    f.setHours(12);
    expect(f.pick.value).toBe("day");
    f.setHours(7);
    expect(f.pick.value).toBeNull();
    f.setHours(5);
    expect(f.hours.value).toBe(6);
    expect(f.pick.value).toBe("halfDay");
    f.setHours(0);
    expect(f.hours.value).toBe(6);
    f.setHours(100);
    expect(f.hours.value).toBe(99);
    expect(f.pick.value).toBeNull();
    f.setHours(23.6);
    expect(f.hours.value).toBe(24);
    expect(f.pick.value).toBe("marathon");
    f.setHours(Number.NaN);
    expect(f.hours.value).toBe(24);
  });

  it("chooses Genres in the list's order, and only Genres of the list", () => {
    const { f } = form();

    f.setGenres(["rpg", "nope", "action"]);
    expect(f.genres.value).toEqual(["action", "rpg"]);
    f.setGenres(["action"]);
    expect(f.genres.value).toEqual(["action"]);
  });

  it("offers the list it is given, and keeps the chosen in that list's order", () => {
    const list = ref([
      {
        key: "rpg",
        name: { en: "RPG", de: "Rollenspiel" },
        count: 1,
      },
      {
        key: "action",
        name: { en: "Action", de: "Action" },
        count: 2,
      },
    ]);
    const { f } = form({ list });

    expect(f.list.value.map(genre => genre.key)).toEqual(["rpg", "action"]);
    f.setGenres(["action", "rpg"]);
    expect(f.genres.value).toEqual(["rpg", "action"]);
  });

  it("draws for the hours and Genres chosen, and announces it without a count", async () => {
    const { f, draw } = form();
    f.setHours(10);
    f.setGenres(["puzzle"]);

    await f.draw();

    expect(draw).toHaveBeenCalledWith(10, ["puzzle"]);
    expect(f.draws.value).toBe(1);
    expect(f.drawn.value).toMatchObject({
      hours: 10,
      entries: [ELDEN, TETRIS, CELESTE],
      short: false,
    });
    expect(f.announcement.value).toEqual(["Drawn for about 10 h."]);
    expect(f.chosen()).toEqual({
      hours: 10,
      winConditionIds: ["a1", "a2", "a3"],
      targets: [1, 3, 1],
    });
    expect(f.defaultName.value).toBe("Surprise - 10 h");
  });

  it("is busy while the draw is on its way", async () => {
    const answer = deferred<SurpriseDraw>();
    const { f } = form({
      draw: () => answer.promise,
    });

    const drawing = f.draw();
    expect(f.drawing.value).toBe(true);
    answer.resolve({
      entries: [ELDEN],
      short: false,
    });
    await drawing;
    expect(f.drawing.value).toBe(false);
  });

  it("says when the Catalog had not enough, and keeps what it had", async () => {
    const { f } = form({
      draw: async () => ({
        entries: [ELDEN],
        short: true,
      }),
    });
    f.setHours(24);

    await f.draw();

    expect(f.drawn.value).toMatchObject({
      entries: [ELDEN],
      short: true,
      empty: false,
    });
    expect(f.announcement.value).toEqual(["Drawn for about 24 h.", "That’s all the Catalog has for this so far."]);
    expect(f.chosen()).toEqual({
      hours: 24,
      winConditionIds: ["a1"],
      targets: [1],
    });
  });

  it("says when the Catalog had nothing, and has nothing to create from", async () => {
    const { f } = form({
      draw: async () => ({ entries: [], short: true }),
    });

    await f.draw();

    expect(f.drawn.value).toMatchObject({ entries: [], empty: true });
    expect(f.announcement.value).toEqual(["Nothing in the Catalog fits this yet", "Try more hours or other Genres."]);
    expect(f.chosen()).toBeNull();
    expect(f.defaultName.value).toBeNull();
  });

  it("keeps the list and its hours when the hours or Genres change, until the next draw", async () => {
    const { f, draw } = form();
    f.setHours(10);
    await f.draw();

    f.setHours(8);
    f.setGenres(["horror"]);
    expect(f.drawn.value?.hours).toBe(10);
    expect(f.chosen()).toEqual({
      hours: 10,
      winConditionIds: ["a1", "a2", "a3"],
      targets: [1, 3, 1],
    });

    draw.mockResolvedValueOnce({
      entries: [HADES],
      short: false,
    });
    await f.draw();
    expect(draw).toHaveBeenLastCalledWith(8, ["horror"]);
    expect(f.chosen()).toEqual({
      hours: 8,
      winConditionIds: ["a4"],
      targets: [1],
    });
  });

  it("rerolls all for the hours and Genres the list was drawn for", async () => {
    const { f, draw } = form();
    f.setHours(10);
    f.setGenres(["puzzle"]);
    await f.draw();
    f.setHours(7);

    await f.rerollAll();

    expect(draw).toHaveBeenLastCalledWith(10, ["puzzle"]);
    expect(f.drawn.value?.hours).toBe(10);
  });

  it("rerolls one Challenge in its place, marks it new and announces it", async () => {
    const answer = deferred<SurpriseReroll>();
    const reroll = vi.fn(() => answer.promise);
    const { f } = form({ reroll });
    f.setHours(10);
    await f.draw();

    const rolling = f.reroll("a2");
    expect(f.rolling.value).toEqual(["a2"]);
    expect(reroll).toHaveBeenCalledWith({
      hours: 10,
      genres: [],
      listed: ["a1", "a2", "a3"],
      replace: "a2",
      target: 3,
    });
    answer.resolve({ entry: HADES });
    await rolling;

    expect(f.rolling.value).toEqual([]);
    expect(f.drawn.value?.entries).toEqual([ELDEN, HADES, CELESTE]);
    expect(f.replaced.value).toBe("a4");
    expect(f.announcement.value).toEqual(["Now Hades, 32 Heat."]);
  });

  it("keeps a Challenge with nothing to swap, and says so only to a screen reader", async () => {
    const { f } = form({
      reroll: async () => ({ entry: null }),
    });
    await f.draw();

    await f.reroll("a1");

    expect(f.drawn.value?.entries).toEqual([ELDEN, TETRIS, CELESTE]);
    expect(f.replaced.value).toBeNull();
    expect(f.announcement.value).toEqual(["Nothing else fits, Elden Ring, No hits stays."]);
  });

  it("names a Challenge without a Variant by its game alone", async () => {
    const { f } = form({
      reroll: async () => ({ entry: TETRIS }),
    });
    await f.draw();
    f.remove("a2");

    await f.reroll("a1");

    expect(f.announcement.value).toEqual(["Now Tetris Effect: Connected."]);
    expect(f.challengeName(TETRIS)).toBe("Tetris Effect: Connected");
    expect(f.challengeName(ELDEN)).toBe("Elden Ring, No hits");
  });

  it("drops a reroll's answer for a list drawn anew in the meantime", async () => {
    const answer = deferred<SurpriseReroll>();
    const { f, draw } = form({
      reroll: () => answer.promise,
    });
    await f.draw();
    const rolling = f.reroll("a1");
    draw.mockResolvedValueOnce({
      entries: [CELESTE],
      short: false,
    });
    await f.draw();

    answer.resolve({ entry: HADES });
    await rolling;

    expect(f.drawn.value?.entries).toEqual([CELESTE]);
    expect(f.rolling.value).toEqual([]);
  });

  it("removes a Challenge and announces it; with none left, there is nothing to create from", async () => {
    const { f } = form();
    await f.draw();

    f.remove("a1");
    expect(f.announcement.value).toEqual(["Removed Elden Ring, No hits."]);
    expect(f.chosen()).toEqual({
      hours: 6,
      winConditionIds: ["a2", "a3"],
      targets: [3, 1],
    });

    f.remove("a2");
    f.remove("a3");
    expect(f.drawn.value).toMatchObject({ entries: [], empty: false });
    expect(f.chosen()).toBeNull();
    expect(f.defaultName.value).toBeNull();
  });

  it("says what failed, and keeps what was there", async () => {
    const { f } = form({
      reroll: async () => Promise.reject(new Error("offline")),
    });
    await f.draw();

    await f.reroll("a1");

    expect(f.error.value).toBe("Something went wrong.");
    expect(f.drawn.value?.entries).toEqual([ELDEN, TETRIS, CELESTE]);
    expect(f.rolling.value).toEqual([]);

    await f.draw();
    expect(f.error.value).toBeUndefined();
  });

  it("speaks German", async () => {
    const { f } = form({}, "de");
    f.setHours(10);
    await f.draw();

    expect(f.announcement.value).toEqual(["Gezogen für etwa 10 Std."]);
    expect(f.defaultName.value).toBe("Überraschung - 10 Std.");
  });

  it("starts over on reset", async () => {
    const { f } = form();
    f.setHours(10);
    f.setGenres(["rpg"]);
    await f.draw();

    f.reset();

    expect(f.hours.value).toBe(6);
    expect(f.genres.value).toEqual([]);
    expect(f.drawn.value).toBeNull();
    expect(f.announcement.value).toEqual([]);
    expect(f.open.value).toBe(false);
  });
});
