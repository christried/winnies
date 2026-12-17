import type { CountedGenre } from "../../../shared/utils/genres";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import WinnieGenrePicker from "../../../app/components/winnie/genre-picker.vue";
import { migratedGenre } from "../../support/genres";
import { genreName } from "../support/genres";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { page } from "../support/ui-kit";

// The Genre picker (spec #849 stories 27–29 and 35, #858): the Genres the Surprise can draw from, in three bands one
// under another, large first, each chip sized by its band. The Surprise and the Suggestion dialog choose Genres with it.

/**
 * A migrated Genre with a count of Games to draw from.
 * @param key its key
 * @param count its count
 * @returns the Genre
 */
function counted(key: string, count: number): CountedGenre {
  const { name } = migratedGenre(key);
  return { key, name, count };
}

/** Six Genres, in the list's order: two large, two normal, two small. */
const SIX = [
  counted("action", 5),
  counted("adventure", 5),
  counted("puzzle", 7),
  counted("rpg", 9),
  counted("rhythm", 1),
  counted("party", 2),
];

/** What the harness's picker last said is chosen. */
let chosen: string[] = [];

/**
 * The picker on a page, its choice kept as a parent keeps it.
 * @param genres the Genres to offer
 * @param disabled whether it takes no press
 * @returns the component
 */
function harness(genres: CountedGenre[], disabled = false) {
  return defineComponent({
    name: "GenrePickerHarness",
    setup() {
      const selected = ref<string[]>([]);
      chosen = [];
      return () => page("Genre picker", h(WinnieGenrePicker, {
        "genres": genres,
        "modelValue": selected.value,
        disabled,
        "aria-label": "Genres",
        "onUpdate:modelValue": (keys: string[]) => {
          selected.value = keys;
          chosen = keys;
        },
      }));
    },
  });
}

/**
 * The picker's chips, as they read in the page's order.
 * @param canvasElement the part's container
 * @returns the chips
 */
function chips(canvasElement: HTMLElement): HTMLElement[] {
  return within(within(canvasElement).getByRole("group", { name: "Genres" })).getAllByRole("button");
}

/**
 * A chip's height and the top of its line.
 * @param chip the chip
 * @returns the height, rounded, and the top
 */
function boxOf(chip: HTMLElement) {
  const box = chip.getBoundingClientRect();
  return {
    height: Math.round(box.height),
    top: box.top,
  };
}

describe("Winnie/Genre picker", () => {
  it("shows three bands, large first, each by count and then by name, sized one step apart", async () => {
    const canvasElement = await mount(harness(SIX), {
      globals: { locale: "en" },
    });
    const all = chips(canvasElement);

    // Large: RPG 9, Puzzle 7; normal: Action and Adventure, 5 each, by name; small: Party 2, Rhythm 1.
    expect(all.map(chip => chip.textContent!.trim())).toEqual([
      "RPG",
      "Puzzle",
      "Action",
      "Adventure",
      "Party",
      "Rhythm",
    ]);
    const [rpg, puzzle, action, adventure, party, rhythm] = all.map(boxOf);
    expect([rpg!.height, puzzle!.height]).toEqual([42, 42]);
    expect([action!.height, adventure!.height]).toEqual([38, 38]);
    expect([party!.height, rhythm!.height]).toEqual([34, 34]);
    // One band under another: a band starts below the last one's chips.
    expect(action!.top).toBeGreaterThanOrEqual(puzzle!.top + puzzle!.height);
    expect(party!.top).toBeGreaterThanOrEqual(adventure!.top + adventure!.height);
  });

  it("sorts a band by the names in the page's language", async () => {
    const canvasElement = await mount(harness(SIX), {
      globals: { locale: "de" },
    });
    expect(chips(canvasElement).map(chip => chip.textContent!.trim())).toEqual([
      "Rollenspiel",
      "Puzzle",
      "Abenteuer",
      "Action",
      "Party",
      "Rhythmus",
    ]);
  });

  it("hands the chosen Genres' keys out in the list's order, and takes a press off again", async () => {
    const canvasElement = await mount(harness(SIX), {
      globals: { locale: "en" },
    });
    const chip = (key: string) => within(canvasElement).getByRole("button", {
      name: genreName(key),
    });

    await userEvent.click(chip("rpg"));
    await userEvent.click(chip("action"));
    expect(chosen).toEqual(["action", "rpg"]);
    expect(chip("rpg")).toHaveAttribute("aria-pressed", "true");
    expect(chip("puzzle")).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip("rpg"));
    expect(chosen).toEqual(["action"]);
    expect(chip("rpg")).toHaveAttribute("aria-pressed", "false");
  });

  it("makes fewer than three Genres all normal", async () => {
    const canvasElement = await mount(harness([
      counted("rpg", 9),
      counted("party", 1),
    ]), {
      globals: { locale: "en" },
    });
    expect(chips(canvasElement).map(boxOf).map(box => box.height)).toEqual([38, 38]);
  });

  it("takes no press while disabled", async () => {
    const canvasElement = await mount(harness(SIX, true), {
      globals: { locale: "en" },
    });
    for (const chip of chips(canvasElement))
      expect(chip).toBeDisabled();
  });

  it("on a phone: every chip 44px or more, and nothing scrolls sideways", async () => {
    const canvasElement = await mount(harness(SIX), {
      viewport: "phone",
      globals: { locale: "en" },
    });
    expectPhoneWidth();
    const heights = chips(canvasElement).map(boxOf).map(box => box.height);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(heights[0]).toBeGreaterThan(heights.at(-1)!);
  });
});
