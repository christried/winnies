import { waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import AdminGenresModal from "../../../app/components/admin/admin-genres-modal.vue";
import UiButton from "../../../app/components/ui/button.vue";
import { MIGRATED_GENRES, migratedGenreList } from "../../support/genres";
import { finish, parkPointer } from "../support/component-checks";
import { genreName } from "../support/genres";
import { mount } from "../support/mount";
import { t } from "../support/words";

// The admin panel's Genres of a Game (spec #655 stories 9 and 14, #711): every Genre of Winnies' list as a toggle, one
// to three on, named as the list names them (ADR 0014, #835), here the migrated Genres. A small harness plays the page:
// it saves what it is given, a moment later, and closes the dialog. Saving with none is refused under the toggles before
// anything is saved. Every Game's name here is made up.

/** What the harness hands out: the dialog's `open`, and the Genres saved. */
interface HarnessApi { open: () => void; saved: () => string[][] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "GenresHarness",
  props: {
    genres: {
      type: Array as () => string[],
      default: () => [],
    },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const saved = ref<string[][]>([]);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    async function save(genres: string[]) {
      pending.value = true;
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      saved.value = [...saved.value, genres];
      dialog.value?.close();
    }

    expose({
      open: () => dialog.value?.open(),
      saved: () => saved.value,
    });
    return () => h(AdminGenresModal, {
      ref: dialog,
      name: "Elden Ring",
      list: migratedGenreList(),
      genres: props.genres,
      pending: pending.value,
      onSave: save,
    });
  },
});

/**
 * The Game's page behind the modal's scrim, with the button that opens it.
 * @param genres the Game's Genres' keys now
 * @returns the page
 */
function frame(genres: string[]) {
  return h("main", { style: "min-height:100vh;display:flex;flex-direction:column;gap:16px;padding:24px" }, [
    h(UiButton, {
      onClick: () => current?.open(),
    }, () => "Open"),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      genres,
    }),
  ]);
}

/**
 * Opens the modal with the page's button and waits for it.
 * @param canvasElement the part's container
 * @returns the dialog, a Genre's toggle and Save
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Open" }));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("admin.catalog.genres.title", { name: "Elden Ring" }),
  });
  const group = within(dialog).getByRole("group", {
    name: t("admin.catalog.genres.group"),
  });
  return {
    dialog,
    group,
    toggle: (genre: string) => within(group).getByRole("button", {
      name: genreName(genre),
    }),
    save: within(dialog).getByRole("button", {
      name: t("admin.catalog.genres.action"),
    }),
  };
}

describe("Admin/Genres", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
// Every Genre of the list is a toggle, in its order and named in the page's language, none on for a Game without
// Genres; the ones turned on are saved in the list's order.
  it("set", async () => {
    const canvasElement = await mount(() => frame([]), { motion: {} });

    const { dialog, group, toggle, save } = await open(canvasElement);
    expect(dialog).toHaveTextContent(t("admin.catalog.genres.hint"));
    const toggles = within(group).getAllByRole("button");
    expect(toggles.map(one => one.textContent?.trim())).toEqual(MIGRATED_GENRES.map(genre => genreName(genre.key)));
    expect(toggles.every(one => one.getAttribute("aria-pressed") === "false")).toBe(true);

    await userEvent.click(toggle("soulslike"));
    await userEvent.click(toggle("action"));
    expect(toggle("soulslike")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(save);

    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual([
      ["action", "soulslike"],
    ]);

    await parkPointer();
    await finish(canvasElement);
  });

  // Editing: the Game's Genres open on; with three on the others wait until one is turned off.
  it("editing", async () => {
    const canvasElement = await mount(() => frame(["action", "rpg", "soulslike"]), { motion: {} });

    const { toggle, save } = await open(canvasElement);
    for (const genre of ["action", "rpg", "soulslike"] as const)
      expect(toggle(genre)).toHaveAttribute("aria-pressed", "true");
    expect(toggle("horror")).toBeDisabled();

    await userEvent.click(toggle("rpg"));
    expect(toggle("horror")).toBeEnabled();
    await userEvent.click(toggle("horror"));
    expect(toggle("puzzle")).toBeDisabled();
    await userEvent.click(save);

    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual([
      ["action", "soulslike", "horror"],
    ]);

    await parkPointer();
    await finish(canvasElement);
  });

  // None is refused under the toggles, and nothing is saved; turning one on takes the refusal away.
  it("none refused", async () => {
    const canvasElement = await mount(() => frame(["party"]), { motion: {} });

    const { dialog, toggle, save } = await open(canvasElement);
    await userEvent.click(toggle("party"));
    await userEvent.click(save);
    // Visible once the dialog has finished entering
    await waitFor(async () => expect(await within(dialog).findByText(t("errors.fields.genresOutOfRange"))).toBeVisible());
    expect(current?.saved()).toEqual([]);

    await userEvent.click(toggle("rhythm"));
    expect(within(dialog).queryByText(t("errors.fields.genresOutOfRange"))).toBeNull();
    await userEvent.click(save);
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.saved()).toEqual([
      ["rhythm"],
    ]);

    await parkPointer();
    await finish(canvasElement);
  });
});
