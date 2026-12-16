import type { AdminGame } from "../../../shared/utils/admin-catalog";
import { waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import AdminGames from "../../../app/components/admin/admin-games.vue";
import AdminGenresModal from "../../../app/components/admin/admin-genres-modal.vue";
import { migratedGenreList } from "../../support/genres";
import { adminPage } from "../support/admin-page";
import { expectInsideTheLayout } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { genreName } from "../support/genres";
import { mount } from "../support/mount";
import { t } from "../support/words";

// The Games' rows edit a Game's name and Genres without leaving the list (spec #808 stories 8 to 10, #837): the name in
// a field in place of it, with Save and Cancel, the Genres in the Game page's dialog. A small harness plays the page: a
// moment after Save it refuses a name another Game of the list already reads, as the server does with the advice to
// merge, and keeps the field open; any other name, and any Genres, it saves into the row. Approve and Reject stay as the
// list's own test has them (`catalog.test.ts`). Every name here is made up.

const GAMES: AdminGame[] = [
  {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Elden Rign",
    review: "unreviewed",
    ownerCount: 3,
    challengeCount: 5,
    unreviewedWinConditionCount: 1,
    genres: [],
    fitsNoGenre: false,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Elden Ring",
    review: "approved",
    ownerCount: 41,
    challengeCount: 118,
    unreviewedWinConditionCount: 0,
    genres: ["action", "rpg"],
    fitsNoGenre: false,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "Desert Bus",
    review: "approved",
    ownerCount: 1,
    challengeCount: 1,
    unreviewedWinConditionCount: 0,
    genres: [],
    fitsNoGenre: true,
  },
];

/** The names and Genres the harness saved, in order. */
let saved: { names: string[]; genres: string[][] } = { names: [], genres: [] };

const Harness = defineComponent({
  name: "AdminGamesRowHarness",
  setup() {
    const games = ref(GAMES.map(game => ({ ...game })));
    const naming = ref<string>();
    const namePending = ref(false);
    const nameError = ref<string>();
    const choosing = ref<AdminGame | null>(null);
    const genresPending = ref(false);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);
    saved = { names: [], genres: [] };

    const change = (id: string, part: Partial<AdminGame>) => {
      games.value = games.value.map(one => one.id === id
        ? {
            ...one,
            ...part,
          }
        : one);
    };

    async function saveName(game: AdminGame, name: string) {
      namePending.value = true;
      nameError.value = undefined;
      await new Promise(resolve => setTimeout(resolve, 50));
      namePending.value = false;
      const other = games.value.find(one => one.id !== game.id && one.name.toLowerCase() === name.toLowerCase());
      if (other) {
        nameError.value = t("errors.gameNameTaken", { name: other.name });
        return;
      }
      saved.names = [...saved.names, name];
      change(game.id, { name });
      naming.value = undefined;
    }

    async function saveGenres(genres: string[]) {
      genresPending.value = true;
      await new Promise(resolve => setTimeout(resolve, 50));
      genresPending.value = false;
      saved.genres = [...saved.genres, genres];
      change(choosing.value!.id, { genres, fitsNoGenre: false });
      dialog.value?.close();
    }

    return () => [
      h(AdminGames, {
        games: games.value,
        genreList: migratedGenreList(),
        filter: "all",
        search: "",
        naming: naming.value,
        namePending: namePending.value,
        nameError: nameError.value,
        onFixName: (game: AdminGame) => {
          naming.value = game.id;
          nameError.value = undefined;
        },
        onCancelName: () => {
          naming.value = undefined;
          nameError.value = undefined;
        },
        onSaveName: saveName,
        onSetGenres: async (game: AdminGame) => {
          choosing.value = game;
          await new Promise(resolve => setTimeout(resolve));
          dialog.value?.open();
        },
      }),
      choosing.value && h(AdminGenresModal, {
        ref: dialog,
        name: choosing.value.name,
        list: migratedGenreList(),
        genres: choosing.value.genres,
        pending: genresPending.value,
        onSave: saveGenres,
        onClosed: () => choosing.value = null,
      }),
    ];
  },
});

/**
 * A Game's row in the list.
 * @param canvasElement the part's container
 * @param id the Game's id
 * @returns its row
 */
const rowOf = (canvasElement: HTMLElement, id: string) => canvasElement.querySelector<HTMLElement>(`[data-admin-game="${id}"]`)!;

/**
 * Opens a row's name field with its Fix name.
 * @param canvasElement the part's container
 * @param name the Game's name now
 * @returns the field
 */
async function openName(canvasElement: HTMLElement, name: string) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("admin.catalog.gameList.fixNameLabel", { name }),
  }));
  return within(canvasElement).getByRole("textbox", {
    name: t("admin.catalog.gameList.nameLabel", { name }),
  });
}

describe("Admin/Games row", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("fix name", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness)), { motion: {} });

    // The field takes the name's place in its row, opens with it and takes the focus.
    const field = await openName(canvasElement, "Elden Rign");
    expect(field).toHaveValue("Elden Rign");
    await waitFor(() => expect(field).toHaveFocus());
    const row = rowOf(canvasElement, GAMES[0]!.id);
    expect(within(row).queryByRole("link")).toBeNull();

    // Saved trimmed, with Enter: the row shows it, links the Game's page again, and Fix name has the focus back.
    await userEvent.clear(field);
    await userEvent.type(field, "  Elden Ring Nightreign {Enter}");
    const link = await within(row).findByRole("link", { name: "Elden Ring Nightreign" });
    expect(link).toHaveAttribute("href", `/admin/catalog/games/${GAMES[0]!.id}`);
    expect(saved.names).toEqual(["Elden Ring Nightreign"]);
    await waitFor(() => expect(within(row).getByRole("button", {
      name: t("admin.catalog.gameList.fixNameLabel", { name: "Elden Ring Nightreign" }),
    })).toHaveFocus());

    // Cancel, or Escape, closes the field and keeps the name.
    await userEvent.type(await openName(canvasElement, "Desert Bus"), " 2");
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.catalog.gameList.cancelName", { name: "Desert Bus" }),
    }));
    expect(within(rowOf(canvasElement, GAMES[2]!.id)).getByRole("link", { name: "Desert Bus" })).toBeVisible();
    await userEvent.type(await openName(canvasElement, "Desert Bus"), " 2{Escape}");
    expect(within(rowOf(canvasElement, GAMES[2]!.id)).getByRole("link", { name: "Desert Bus" })).toBeVisible();
    expect(saved.names).toEqual(["Elden Ring Nightreign"]);

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("fix name refused", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness)), { motion: {} });

    const field = await openName(canvasElement, "Elden Rign");
    await userEvent.clear(field);
    await userEvent.type(field, "elden ring");
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.catalog.gameList.saveName", { name: "Elden Rign" }),
    }));

    // The page's refusal, which says to merge instead, under the field, which keeps what was typed.
    const row = rowOf(canvasElement, GAMES[0]!.id);
    expect(await within(row).findByText(t("errors.gameNameTaken", { name: "Elden Ring" }))).toBeVisible();
    expect(field).toHaveValue("elden ring");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(saved.names).toEqual([]);

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("set genres", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness)), { motion: {} });

    // The Game's Genres now, in the Game page's dialog, opened from its row.
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.catalog.gameList.setGenresLabel", { name: "Desert Bus" }),
    }));
    const dialog = await within(canvasElement).findByRole("dialog", {
      name: t("admin.catalog.genres.title", { name: "Desert Bus" }),
    });
    await userEvent.click(within(dialog).getByRole("button", {
      name: genreName("simulation"),
    }));
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.genres.action"),
    }));

    // Saved, and the row shows them in place of "Fits no Genre".
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(saved.genres).toEqual([
      ["simulation"],
    ]);
    const row = rowOf(canvasElement, GAMES[2]!.id);
    expect([
      ...row.querySelectorAll("[data-admin-genres] li"),
    ].map(one => one.textContent?.trim())).toEqual([
      genreName("simulation"),
    ]);
    expect(row.querySelector("[data-admin-genres][data-none]")).toBeNull();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // Below 1280px (spec #654) the table scrolls inside its card, the open field too. At the phone's width the list's
  // filter pills stick out of the card before this ticket: #834 sizes them to their words.
  it("fix name narrow", async () => {
    const canvasElement = await mount(() => adminPage(h(Harness), "640px"), { motion: {} });

    await openName(canvasElement, "Elden Ring");

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});
