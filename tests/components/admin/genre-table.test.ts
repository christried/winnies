import type { GenreBody } from "../../../shared/schemas/genre";
import type { AdminGenre } from "../../../shared/utils/genres";
import { waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import AdminCatalogTabs from "../../../app/components/admin/admin-catalog-tabs.vue";
import AdminDeleteGenreModal from "../../../app/components/admin/admin-delete-genre-modal.vue";
import AdminEditGenreModal from "../../../app/components/admin/admin-edit-genre-modal.vue";
import AdminGenreTable from "../../../app/components/admin/admin-genre-table.vue";
import AdminNav from "../../../app/components/admin/admin-nav.vue";
import { genreFormProblems } from "../../../app/utils/admin-genre";
import { migratedGenre } from "../../support/genres";
import { ADMIN_PAGE_WIDTH } from "../support/admin-page";
import { expectInsideTheLayout, expectNoBareSplit } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { inLanguage, t } from "../support/words";

// The Catalog's Genres tab (ADR 0014, spec #808 stories 39 to 43, #836) under the panel's nav and the Catalog's switch,
// as the page hands it what the admin API answered, with its dialog to add or edit a Genre and its confirm before a
// delete. A small harness plays the page: it checks the dialog's fields as the page does, refuses a name another Genre
// has, and takes an add, an edit and a delete at once. The hand-off has no admin panel: it is built from the kit in the
// Workspace's look (`docs/design-deviations.md`).

/**
 * A migrated Genre as the Genres tab shows it.
 * @param key its key
 * @param gameCount how many Games have it
 * @returns the Genre
 */
function listed(key: string, gameCount: number): AdminGenre {
  const { name, description } = migratedGenre(key);
  return { key, name, description, gameCount };
}

const GENRES: AdminGenre[] = [
  listed("action", 41),
  listed("platformer", 12),
  listed("rhythm", 0),
];

const LONG: AdminGenre[] = [
  {
    key: "a-genre",
    name: {
      en: "x".repeat(40),
      de: "Ein Genre mit einem Namen, der lang ist",
    },
    description: `${"A line of what the Genre covers that goes on and on ".repeat(5)}until it is 300 characters.`.slice(0, 300),
    gameCount: 1234,
  },
];

const Harness = defineComponent({
  name: "AdminGenreTableHarness",
  props: {
    genres: { type: Array as () => AdminGenre[], required: true },
  },
  setup(props) {
    const genres = ref(props.genres.map(genre => ({ ...genre })));
    const editing = ref<AdminGenre | null>(null);
    const errors = ref<Partial<Record<keyof GenreBody, string>>>({});
    const refusal = ref<string>();
    const deleting = ref<AdminGenre | null>(null);
    const editModal = ref<{ open: () => void; close: () => void } | null>(null);
    const deleteModal = ref<{ open: () => void; close: () => void } | null>(null);

    async function openEdit(genre: AdminGenre | null) {
      editing.value = genre;
      errors.value = {};
      refusal.value = undefined;
      await nextTick();
      editModal.value?.open();
    }

    // As the page: the fields checked first, then the server's refusal of a name another Genre has
    function save(body: GenreBody) {
      errors.value = genreFormProblems(t, body);
      refusal.value = undefined;
      if (Object.keys(errors.value).length > 0)
        return;
      const nameEn = body.nameEn.trim();
      if (genres.value.some(one => one.key !== editing.value?.key && one.name.en.toLowerCase() === nameEn.toLowerCase())) {
        refusal.value = t("errors.genreNameTaken");
        return;
      }
      const saved: AdminGenre = {
        key: editing.value?.key ?? nameEn.toLowerCase(),
        name: {
          en: nameEn,
          de: body.nameDe.trim(),
        },
        description: body.description.trim(),
        gameCount: editing.value?.gameCount ?? 0,
      };
      genres.value = editing.value
        ? genres.value.map(one => one.key === saved.key
            ? saved
            : one)
        : [...genres.value, saved];
      editModal.value?.close();
    }

    function askDelete(genre: AdminGenre) {
      deleting.value = genre;
      deleteModal.value?.open();
    }

    function confirmDelete() {
      genres.value = genres.value.filter(one => one.key !== deleting.value?.key);
      deleteModal.value?.close();
    }

    return () => h("div", {}, [
      h(AdminGenreTable, {
        genres: genres.value,
        onAdd: () => openEdit(null),
        onEdit: openEdit,
        onDelete: askDelete,
      }),
      h(AdminEditGenreModal, {
        ref: editModal,
        genre: editing.value,
        errors: errors.value,
        error: refusal.value,
        onSave: save,
      }),
      h(AdminDeleteGenreModal, {
        ref: deleteModal,
        name: deleting.value
          ? inLanguage(deleting.value.name)
          : "",
        gameCount: deleting.value?.gameCount ?? 0,
        onConfirm: confirmDelete,
      }),
    ]);
  },
});

/**
 * The Genres tab as the admin layout shows it: the panel's nav over the Catalog's switch and the list, at a width.
 *
 * @param genres what the admin API answered
 * @param width the page's width
 * @returns the page
 */
function page(genres: AdminGenre[], width = ADMIN_PAGE_WIDTH) {
  return h("div", { style: `box-sizing:border-box;width:100%;max-width:${width};padding:16px;display:flex;flex-direction:column;gap:8px` }, [
    h(AdminNav, { current: "catalog" }),
    h("main", { style: "display:flex;flex-direction:column;gap:16px" }, [
      h(AdminCatalogTabs, {
        current: "genres",
        counts: { "games": 23, "time-checks": 4 },
      }),
      h(Harness, { genres }),
    ]),
  ]);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).queryAllByRole("row").slice(1);
function texts(row: HTMLElement) {
  return [
    ...row.querySelectorAll("th, td"),
  ].slice(0, 4).map(cell => cell.textContent?.trim());
}

/**
 * Presses a button of the page and waits for the dialog it opens.
 * @param canvasElement the part's container
 * @param button the button's name
 * @param title the dialog's title
 * @returns the dialog
 */
async function openDialog(canvasElement: HTMLElement, button: string, title: string) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: button }));
  return within(canvasElement).findByRole("dialog", { name: title });
}

/**
 * The dialog's three fields.
 * @param dialog the open dialog
 * @returns the English and German names and the line Winnies sorts by
 */
function fieldsOf(dialog: HTMLElement) {
  return {
    nameEn: within(dialog).getByRole("textbox", {
      name: t("admin.catalog.editGenre.nameEn"),
    }),
    nameDe: within(dialog).getByRole("textbox", {
      name: t("admin.catalog.editGenre.nameDe"),
    }),
    description: within(dialog).getByRole("textbox", {
      name: t("admin.catalog.editGenre.description"),
    }),
  };
}

/** The confirm's accessible name: it is held, and says so. */
const held = (label: string) => t("ui.hold.label", { label });

describe("Admin/Genres", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("default", async () => {
    const canvasElement = await mount(() => page(GENRES), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 1,
      name: t("admin.catalog.genreList.heading"),
    })).toBeVisible();

    // The third of the Catalog's lists, beside the Games and the Time checks, and the one shown.
    const lists = canvas.getByRole("navigation", {
      name: t("admin.catalog.lists"),
    });
    const links = within(lists).getAllByRole("link");
    expect(links).toHaveLength(3);
    expect(links[2]).toHaveAccessibleName(t("admin.catalog.genreTab"));
    expect(links[2]).toHaveAttribute("href", "/admin/catalog/genres");
    expect(links[2]).toHaveAttribute("aria-current", "page");

    // Each Genre with both names, its line and how many Games have it, in the list's order.
    const rows = rowsOf(canvasElement);
    expect(rows).toHaveLength(3);
    expect(texts(rows[0]!)).toEqual([
      "Action",
      "Action",
      migratedGenre("action").description,
      "41",
    ]);
    expect(texts(rows[1]!)).toEqual([
      "Platformer",
      "Jump ’n’ Run",
      migratedGenre("platformer").description,
      "12",
    ]);
    expect(texts(rows[2]!)).toEqual([
      "Rhythm",
      "Rhythmus",
      migratedGenre("rhythm").description,
      "0",
    ]);
    // Edit and Delete name the Genre in the Admin's language.
    const platformer = inLanguage(migratedGenre("platformer").name);
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.genreList.edit", { name: platformer }),
    })).toBeVisible();
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.genreList.delete", { name: platformer }),
    })).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("add", async () => {
    const canvasElement = await mount(() => page(GENRES), { motion: {} });

    const dialog = await openDialog(canvasElement, t("admin.catalog.genreList.add"), t("admin.catalog.editGenre.addTitle"));
    const fields = fieldsOf(dialog);
    // The fields open empty, the English name with the focus and the word on its key.
    expect(fields.nameEn).toHaveValue("");
    await waitFor(() => expect(fields.nameEn).toHaveFocus());
    expect(dialog).toHaveTextContent(t("admin.catalog.editGenre.keyHint"));

    // Nothing typed: each field asks for itself, and nothing is added.
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.editGenre.add"),
    }));
    await waitFor(() => expect(fields.nameEn).toBeInvalid());
    expect(fields.nameEn).toHaveAccessibleDescription(expect.stringContaining(t("errors.fields.nameRequired")));
    expect(fields.nameDe).toHaveAccessibleDescription(expect.stringContaining(t("errors.fields.nameRequired")));
    expect(fields.description).toBeInvalid();
    expect(fields.description).toHaveAccessibleDescription(expect.stringContaining(t("errors.fields.descriptionRequired")));
    expect(rowsOf(canvasElement)).toHaveLength(3);

    await userEvent.type(fields.nameEn, "Visual Novel");
    await userEvent.type(fields.nameDe, "Visual Novel");
    await userEvent.type(fields.description, "Games told mostly through text and still pictures, with choices.");
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.editGenre.add"),
    }));

    // Added at the end of the list, and the dialog closes.
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(texts(rowsOf(canvasElement).at(-1)!)).toEqual([
      "Visual Novel",
      "Visual Novel",
      "Games told mostly through text and still pictures, with choices.",
      "0",
    ]);

    await parkPointer();
    await finish(canvasElement);
  });

  it("edit", async () => {
    const canvasElement = await mount(() => page(GENRES), { motion: {} });

    const name = inLanguage(migratedGenre("platformer").name);
    const dialog = await openDialog(
      canvasElement,
      t("admin.catalog.genreList.edit", { name }),
      t("admin.catalog.editGenre.editTitle", { name }),
    );
    // The fields open with the Genre's names and line; a key never changes, so nothing is said of it.
    const fields = fieldsOf(dialog);
    expect(fields.nameEn).toHaveValue("Platformer");
    expect(fields.nameDe).toHaveValue("Jump ’n’ Run");
    expect(fields.description).toHaveValue(migratedGenre("platformer").description);
    expect(dialog).not.toHaveTextContent(t("admin.catalog.editGenre.keyHint"));

    await userEvent.clear(fields.description);
    await userEvent.type(fields.description, "Games about running and jumping.");
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.editGenre.save"),
    }));

    // Saved in its place, its Games kept.
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(texts(rowsOf(canvasElement)[1]!)).toEqual([
      "Platformer",
      "Jump ’n’ Run",
      "Games about running and jumping.",
      "12",
    ]);

    await parkPointer();
    await finish(canvasElement);
  });

  it("name taken", async () => {
    const canvasElement = await mount(() => page(GENRES), { motion: {} });

    const name = inLanguage(migratedGenre("rhythm").name);
    const dialog = await openDialog(
      canvasElement,
      t("admin.catalog.genreList.edit", { name }),
      t("admin.catalog.editGenre.editTitle", { name }),
    );
    const { nameEn } = fieldsOf(dialog);
    await userEvent.clear(nameEn);
    await userEvent.type(nameEn, "action");
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.catalog.editGenre.save"),
    }));

    // The refusal is announced in the dialog, which keeps what was typed.
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("errors.genreNameTaken"));
    expect(nameEn).toHaveValue("action");
    expect(texts(rowsOf(canvasElement)[2]!)[0]).toBe("Rhythm");

    await parkPointer();
    await finish(canvasElement);
  });

  it("delete", async () => {
    const canvasElement = await mount(() => page(GENRES), { motion: {} });

    const name = inLanguage(migratedGenre("platformer").name);
    const dialog = await openDialog(
      canvasElement,
      t("admin.catalog.genreList.delete", { name }),
      t("admin.catalog.deleteGenre.title", { name }),
    );
    // It names how many Games lose it.
    expect(dialog).toHaveTextContent(t("admin.catalog.deleteGenre.body", { count: 12 }, 12));
    expect(dialog).toHaveTextContent("12");
    // The safe action takes the first focus, and a click deletes nothing: the delete is held.
    await waitFor(() => expect(within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    })).toHaveFocus());
    const confirm = within(dialog).getByRole("button", {
      name: held(t("admin.catalog.deleteGenre.action")),
    });
    await userEvent.click(confirm);
    expect(rowsOf(canvasElement)).toHaveLength(3);

    await holdButton(confirm);

    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(rowsOf(canvasElement).map(row => texts(row)[0])).toEqual(["Action", "Rhythm"]);

    await parkPointer();
    await finish(canvasElement);
  });

  it("delete no Games", async () => {
    const canvasElement = await mount(() => page(GENRES), { motion: {} });

    const name = inLanguage(migratedGenre("rhythm").name);
    const dialog = await openDialog(
      canvasElement,
      t("admin.catalog.genreList.delete", { name }),
      t("admin.catalog.deleteGenre.title", { name }),
    );
    expect(dialog).toHaveTextContent(t("admin.catalog.deleteGenre.body", { count: 0 }, 0));

    await parkPointer();
    await finish(canvasElement);
  });

  it("long names", async () => {
    const canvasElement = await mount(() => page(LONG), { motion: {} });

    expect(within(canvasElement).getByText("x".repeat(40))).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    // A word with no place to break keeps its column wide rather than split bare, and the table still fits.
    await expectNoBareSplit(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("empty", async () => {
    const canvasElement = await mount(() => page([]), { motion: {} });

    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.catalog.genreList.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();
    expect(canvas.getByRole("button", {
      name: t("admin.catalog.genreList.add"),
    })).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone the table scrolls inside its card, and the dialog fits the screen.
  it("phone", async () => {
    const canvasElement = await mount(() => page(LONG, "100%"), { motion: {}, viewport: "phone" });

    expectPhoneWidth();
    await expectInsideTheLayout(canvasElement);

    const name = inLanguage(LONG[0]!.name);
    const dialog = await openDialog(
      canvasElement,
      t("admin.catalog.genreList.edit", { name }),
      t("admin.catalog.editGenre.editTitle", { name }),
    );
    const { description } = fieldsOf(dialog);
    expect(description.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    expectPhoneWidth();

    await parkPointer();
    await finish(canvasElement);
  });
});
