import type { SurpriseEntry } from "../../../shared/utils/surprise";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import ChallengeSuggestionModal from "../../../app/components/challenge/suggestion-modal.vue";
import { countedGenreList } from "../../support/genres";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer } from "../support/component-checks";
import { genreName } from "../support/genres";
import { mount } from "../support/mount";
import { added } from "../support/run-fixtures";
import { page } from "../support/ui-kit";
import { t } from "../support/words";

// The Suggestion dialog (spec #849 stories 33–41, #860): beside Add, the die opens a dialog that draws one Challenge
// from the Catalog as it opens, shows it as the Challenge row it would become, rerolls it with the chosen Genres and
// takes it into the Winnie. Here a harness plays `ChallengeList`: the add row's die opens the dialog, the draw is a
// fixture that answers the test's entries in turn, and taking one records it.

/** A Variant of the pool, as the server answers it. */
function entry(id: string, game: string, more: Partial<SurpriseEntry> = {}): SurpriseEntry {
  return {
    id,
    game,
    winCondition: "",
    genres: [],
    target: 1,
    ...more,
  };
}

const CELESTE = entry("1", "Celeste", {
  winCondition: "Any%",
  genres: ["platformer"],
});
const HOLLOW_KNIGHT = entry("2", "Hollow Knight", {
  winCondition: "Pantheon of Hallownest",
  genres: ["metroidvania"],
});
const CUPHEAD = entry("3", "Cuphead", { winCondition: "Wins", target: 3 });

/** What the harness records: each draw asked for, and each entry taken. */
interface Asked {
  draws: { genres: string[]; last?: string }[];
  taken: SurpriseEntry[];
}

/**
 * The add row and the dialog, as `ChallengeList` has them.
 * @param answers what each draw answers, in turn; the last one again after them
 * @param asked where the harness records what it was asked
 * @param options what differs from a Winnie with room
 * @param options.full the Winnie holds 50 Challenges: the row is locked
 * @param options.refuse taking is refused, as the server refuses one over the Quota
 * @returns the render function
 */
function suggesting(answers: (SurpriseEntry | null)[], asked: Asked, options: { full?: boolean; refuse?: boolean } = {}) {
  const Harness = defineComponent({
    name: "SuggestionHarness",
    setup() {
      const dialog = ref<{ open: () => void } | null>(null);
      const Row = addRowHarness(added, {
        empty: false,
        full: options.full,
        onSuggest: () => dialog.value?.open(),
      });
      return () => page(
        "Suggestion",
        h("div", { style: "box-sizing:border-box;width:100%;max-width:1080px" }, [
          h(Row),
        ]),
        h(ChallengeSuggestionModal, {
          ref: dialog,
          genres: countedGenreList(),
          suggest: async (genres: string[], last?: string) => {
            asked.draws.push({
              genres,
              ...(last && { last }),
            });
            return answers[Math.min(asked.draws.length - 1, answers.length - 1)] ?? null;
          },
          take: async (taken: SurpriseEntry) => {
            asked.taken.push(taken);
            return !options.refuse;
          },
        }),
      );
    },
  });
  return () => h(Harness);
}

/** A fresh record. */
function record(): Asked {
  return { draws: [], taken: [] };
}

const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;

/**
 * Presses the add row's die and waits for the dialog's first Suggestion, or its none-left line.
 * @param canvasElement the part's container
 * @returns the dialog
 */
async function openDialog(canvasElement: HTMLElement): Promise<HTMLElement> {
  const form = within(canvasElement).getByRole("form", {
    name: t("workspace.add.label"),
  });
  await userEvent.click(within(form).getByRole("button", {
    name: t("workspace.add.suggest"),
  }));
  return within(canvasElement).findByRole("dialog", {
    name: t("workspace.suggestion.title"),
  });
}

/**
 * The preview: the Challenge row the Suggestion would become.
 * @param dialog the dialog
 * @returns the preview's group
 */
function previewOf(dialog: HTMLElement): HTMLElement {
  return within(dialog).getByRole("group", {
    name: t("workspace.suggestion.preview"),
  });
}

const MOTION = { rate: 0.000001 };

describe("Run/Suggestion", () => {
  it("first roll", async () => {
    const asked = record();
    const canvasElement = await mount(suggesting([CELESTE], asked), { motion: MOTION });
    const dialog = await openDialog(canvasElement);

    // Drawn from all Genres as it opens, with no last one
    await waitFor(() => expect(previewOf(dialog)).toHaveTextContent("Celeste"));
    expect(asked.draws).toEqual([
      { genres: [] },
    ]);
    const preview = previewOf(dialog);
    expect(preview).toHaveTextContent("Any%");
    // Never a time, and nothing in the row to press
    expect(within(preview).queryByRole("timer")).toBeNull();
    expect(within(preview).queryAllByRole("button")).toEqual([]);
    // The Genre picker, nothing chosen
    const genres = within(dialog).getByRole("group", {
      name: t("common.genresOptional"),
    });
    expect(within(genres).getByRole("button", {
      name: genreName("platformer"),
    })).toHaveAttribute("aria-pressed", "false");
    expect(within(dialog).getByRole("button", {
      name: t("common.addToWinnie"),
    })).toBeEnabled();
    expect(within(dialog).getByRole("button", {
      name: t("workspace.suggestion.reroll"),
    })).toBeEnabled();

    await parkPointer();
    await finish(canvasElement);
  });

  it("reroll", async () => {
    const asked = record();
    const canvasElement = await mount(suggesting([CELESTE, HOLLOW_KNIGHT, CUPHEAD], asked), { motion: MOTION });
    const dialog = await openDialog(canvasElement);
    await waitFor(() => expect(previewOf(dialog)).toHaveTextContent("Celeste"));

    // The die rerolls with the chosen Genres, naming the one shown last
    const genres = within(dialog).getByRole("group", {
      name: t("common.genresOptional"),
    });
    await userEvent.click(within(genres).getByRole("button", {
      name: genreName("metroidvania"),
    }));
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("workspace.suggestion.reroll"),
    }));
    await waitFor(() => expect(previewOf(dialog)).toHaveTextContent("Hollow Knight"));
    expect(asked.draws.at(-1)).toEqual({
      genres: ["metroidvania"],
      last: CELESTE.id,
    });

    // A Countable one shows its Counter with the Target
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("workspace.suggestion.reroll"),
    }));
    await waitFor(() => expect(previewOf(dialog)).toHaveTextContent("Cuphead"));
    expect(asked.draws.at(-1)).toEqual({
      genres: ["metroidvania"],
      last: HOLLOW_KNIGHT.id,
    });
    expect(previewOf(dialog)).toHaveTextContent("/ 3");

    await parkPointer();
    await finish(canvasElement);
  });

  it("take", async () => {
    const asked = record();
    const canvasElement = await mount(suggesting([CELESTE], asked), { motion: MOTION });
    const dialog = await openDialog(canvasElement);
    await waitFor(() => expect(previewOf(dialog)).toHaveTextContent("Celeste"));

    await userEvent.click(within(dialog).getByRole("button", {
      name: t("common.addToWinnie"),
    }));

    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(asked.taken).toEqual([CELESTE]);

    // Opened again, it starts anew from all Genres
    const again = await openDialog(canvasElement);
    await waitFor(() => expect(previewOf(again)).toHaveTextContent("Celeste"));
    expect(asked.draws.at(-1)).toEqual({ genres: [] });

    await parkPointer();
    await finish(canvasElement);
  });

  it("refused take", async () => {
    const asked = record();
    const canvasElement = await mount(suggesting([CELESTE], asked, { refuse: true }), { motion: MOTION });
    const dialog = await openDialog(canvasElement);
    await waitFor(() => expect(previewOf(dialog)).toHaveTextContent("Celeste"));

    // A refusal (the Quota, the 50) leaves the dialog open with its Suggestion: the container says why
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("common.addToWinnie"),
    }));
    await waitFor(() => expect(asked.taken).toEqual([CELESTE]));
    expect(dialogOf(canvasElement).open).toBe(true);
    expect(previewOf(dialog)).toHaveTextContent("Celeste");

    await parkPointer();
    await finish(canvasElement);
  });

  it("none left", async () => {
    const asked = record();
    const canvasElement = await mount(suggesting([null], asked), { motion: MOTION });
    const dialog = await openDialog(canvasElement);

    await waitFor(() => expect(dialog).toHaveTextContent(t("workspace.suggestion.none")));
    expect(within(dialog).queryByRole("group", {
      name: t("workspace.suggestion.preview"),
    })).toBeNull();
    expect(within(dialog).getByRole("button", {
      name: t("common.addToWinnie"),
    })).toBeDisabled();
    // Other Genres may still have one: the die stays
    expect(within(dialog).getByRole("button", {
      name: t("workspace.suggestion.reroll"),
    })).toBeEnabled();

    await parkPointer();
    await finish(canvasElement);
  });

  it("die while an add is on its way", async () => {
    let opened = 0;
    // An add that never answers: Add stays busy.
    const Row = addRowHarness(() => new Promise(() => {}), {
      empty: false,
      onSuggest: () => {
        opened += 1;
      },
    });
    const canvasElement = await mount(() => page("Suggestion", h(Row)), { motion: MOTION });
    const form = within(canvasElement).getByRole("form", {
      name: t("workspace.add.label"),
    });
    await userEvent.type(within(form).getByRole("combobox", {
      name: t("workspace.fields.game"),
    }), "Celeste{Enter}");
    const add = within(form).getByRole("button", {
      name: t("workspace.add.submit"),
    });
    await waitFor(() => expect(add).toHaveAttribute("aria-busy", "true"));

    // Add is busy, not locked, and the die is locked only when Add is
    expect(add).toBeEnabled();
    const die = within(form).getByRole("button", {
      name: t("workspace.add.suggest"),
    });
    expect(die).toBeEnabled();
    await userEvent.click(die);
    expect(opened).toBe(1);

    await parkPointer();
    await finish(canvasElement);
  });

  it("locked die", async () => {
    const asked = record();
    const canvasElement = await mount(suggesting([CELESTE], asked, { full: true }), { motion: MOTION });
    const form = within(canvasElement).getByRole("form", {
      name: t("workspace.add.label"),
    });

    // Locked whenever Add is: at 50 Challenges
    expect(within(form).getByRole("button", {
      name: t("workspace.add.submit"),
    })).toBeDisabled();
    expect(within(form).getByRole("button", {
      name: t("workspace.add.suggest"),
    })).toBeDisabled();
    expect(asked.draws).toEqual([]);

    await parkPointer();
    await finish(canvasElement);
  });
});
