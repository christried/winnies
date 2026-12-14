import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Genre } from "../../shared/utils/genres";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminGenresModal from "../../app/components/admin/admin-genres-modal.vue";
import UiButton from "../../app/components/ui/button.vue";
import { GENRES } from "../../shared/utils/genres";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// The admin panel's Genres of a Game (spec #655 stories 9 and 14, #711): every Genre of Winnies' list as a toggle, one
// to three on. A small harness plays the page: it saves what it is given, a moment later, and closes the dialog. Saving
// with none is refused under the toggles before anything is saved. Every name here is made up.

/** What the harness hands out: the dialog's `open`, and the Genres saved. */
interface HarnessApi { open: () => void; saved: () => Genre[][] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "GenresHarness",
  props: {
    genres: {
      type: Array as () => Genre[],
      default: () => [],
    },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const saved = ref<Genre[][]>([]);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    async function save(genres: Genre[]) {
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
      genres: props.genres,
      pending: pending.value,
      onSave: save,
    });
  },
});

/**
 * The Game's page behind the modal's scrim, with the button that opens it.
 * @param genres the Game's Genres now
 * @returns the page
 */
function frame(genres: Genre[]) {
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

const meta = {
  title: "Admin/Genres",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Opens the modal with the page's button and waits for it.
 * @param canvasElement the story's canvas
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
    toggle: (genre: Genre) => within(group).getByRole("button", {
      name: t(`common.genres.${genre}`),
    }),
    save: within(dialog).getByRole("button", {
      name: t("admin.catalog.genres.action"),
    }),
  };
}

// Every Genre of the list is a toggle, none on for a Game without Genres; the ones turned on are saved in the list's
// order.
export const Set: Story = {
  render: () => () => frame([]),
  async play({ canvasElement }) {
    const { dialog, group, toggle, save } = await open(canvasElement);
    expect(dialog).toHaveTextContent(t("admin.catalog.genres.hint"));
    const toggles = within(group).getAllByRole("button");
    expect(toggles.map(one => one.textContent?.trim())).toEqual(GENRES.map(genre => t(`common.genres.${genre}`)));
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
  },
};

// Editing: the Game's Genres open on; with three on the others wait until one is turned off.
export const Editing: Story = {
  render: () => () => frame(["action", "rpg", "soulslike"]),
  async play({ canvasElement }) {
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
  },
};

// None is refused under the toggles, and nothing is saved; turning one on takes the refusal away.
export const NoneRefused: Story = {
  render: () => () => frame(["party"]),
  async play({ canvasElement }) {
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
  },
};
