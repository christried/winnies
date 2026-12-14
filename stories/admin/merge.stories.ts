import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { CatalogChoice } from "../../app/utils/admin-catalog-merge";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminMergeModal from "../../app/components/admin/admin-merge-modal.vue";
import UiButton from "../../app/components/ui/button.vue";
import { catalogKey } from "../../shared/utils/catalog-key";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { withMotionSurface } from "../support/motion-surface";
import { namesOf, rest } from "../support/suggestion-checks";
import { t } from "../support/words";

// The admin panel's merge (spec #654 stories 23, 24 and 35, #707): a Game into another found by a search of the
// Games, or a Win Condition into another of its Game chosen among them, and the merge held for a second, as the panel's
// delete of an Owner (#507). A small harness plays the page: it finds the choices by the suggestions' word-start rule,
// and refuses a merge into the Game named `GONE`, as the server does when another Admin merged it away meanwhile. Every
// name here is made up.

const GAMES: CatalogChoice[] = [
  { id: "00000000-0000-4000-8000-0000000000e1", name: "Counter-Strike 2" },
  { id: "00000000-0000-4000-8000-0000000000e2", name: "Counter-Strike" },
  { id: "00000000-0000-4000-8000-0000000000e3", name: "Count Lucanor" },
  { id: "00000000-0000-4000-8000-0000000000e4", name: "Gone Home" },
];

const WIN_CONDITIONS: CatalogChoice[] = [
  { id: "00000000-0000-4000-8000-0000000000f1", name: "Hitless" },
  { id: "00000000-0000-4000-8000-0000000000f2", name: "All bosses" },
];

/** The Game the harness refuses to merge into: gone meanwhile. */
const GONE = "Gone Home";

const LONG_NAME = "A game with a name so long that somebody must have typed the whole subtitle and the edition";

/**
 * The choices that answer a typed text, as the suggestions match: a word starts with each typed word.
 * @param all every choice
 * @param text what is typed
 * @returns those that answer, all of them for no text
 */
function answering(all: CatalogChoice[], text: string): CatalogChoice[] {
  const words = catalogKey(text).split(" ").filter(Boolean);
  return all.filter(choice => words.every(word => ` ${catalogKey(choice.name)}`.includes(` ${word}`)));
}

/** What the harness hands out: the dialog's `open`, and what was merged into. */
interface HarnessApi { open: () => void; merged: () => string[] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "MergeHarness",
  props: {
    kind: { type: String as () => "game" | "win-condition", required: true },
    name: { type: String, required: true },
    choices: { type: Array as () => CatalogChoice[], required: true },
  },
  setup(props, { expose }) {
    const pending = ref(false);
    const error = ref<string>();
    const merged = ref<string[]>([]);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    async function confirm(into: CatalogChoice) {
      pending.value = true;
      error.value = undefined;
      await new Promise(resolve => setTimeout(resolve, 50));
      pending.value = false;
      if (into.name === GONE) {
        error.value = t("errors.gameNotFound");
        return;
      }
      merged.value = [...merged.value, into.name];
      dialog.value?.close();
    }

    expose({
      open: () => dialog.value?.open(),
      merged: () => merged.value,
    });
    return () => h(AdminMergeModal, {
      ref: dialog,
      kind: props.kind,
      name: props.name,
      choices: async (text: string) => answering(props.choices, text),
      pending: pending.value,
      error: error.value,
      onConfirm: confirm,
    });
  },
});

/**
 * The Game's page behind the modal's scrim, with the button that opens it.
 * @param kind a Game's merge or a Win Condition's
 * @param name the name of the one merged away
 * @param choices what it can be merged into
 * @returns the page
 */
function frame(kind: "game" | "win-condition", name: string, choices: CatalogChoice[]) {
  return h("main", { style: "min-height:100vh;display:flex;flex-direction:column;gap:16px;padding:24px" }, [
    h(UiButton, {
      onClick: () => current?.open(),
    }, () => t("admin.catalog.game.merge")),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      kind,
      name,
      choices,
    }),
  ]);
}

const meta = {
  title: "Admin/Merge",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The confirm's accessible name: it is held, and says so. */
const held = (label: string) => t("ui.hold.label", { label });

/**
 * Opens the modal with the page's button and waits for it.
 * @param canvasElement the story's canvas
 * @param title the dialog's title
 * @param label the field's label
 * @returns the dialog and its field
 */
async function open(canvasElement: HTMLElement, title: string, label: string) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("admin.catalog.game.merge"),
  }));
  const dialog = await within(canvasElement).findByRole("dialog", { name: title });
  const field = within(dialog).getByRole("combobox", { name: label });
  return { dialog, field };
}

/**
 * The list of choices, once it shows.
 * @param label its accessible name
 * @returns the listbox
 */
function listOf(label: string) {
  return within(document.body).findByRole("listbox", { name: label });
}

// A Game: "count" finds three Games, one is picked, and the body says what the merge does to both; the held merge goes
// to the page, which closes the dialog.
export const SearchedGame: Story = {
  render: () => () => frame("game", "CS2", GAMES),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("admin.catalog.merge.gameTitle", { name: "CS2" }), t("admin.catalog.merge.gameLabel"));
    await waitFor(() => expect(field).toHaveFocus());
    expect(dialog).toHaveTextContent(t("admin.catalog.merge.gameHint"));
    // Nothing picked, nothing said of the merge yet
    expect(dialog.querySelector("[data-admin-merge-body]")).toBeNull();

    await userEvent.type(field, "count");
    const list = await listOf(t("admin.catalog.merge.gameList"));
    expect(namesOf(list)).toEqual(["Counter-Strike 2", "Counter-Strike", "Count Lucanor"]);
    await userEvent.click(within(list).getByRole("option", { name: "Counter-Strike 2" }));

    expect(field).toHaveValue("Counter-Strike 2");
    expect(await within(dialog).findByText(t("admin.catalog.merge.gameBody", { name: "CS2", into: "Counter-Strike 2" }))).toBeVisible();
    await holdButton(within(dialog).getByRole("button", {
      name: held(t("admin.catalog.merge.action")),
    }));

    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.merged()).toEqual(["Counter-Strike 2"]);

    await parkPointer();
    await finish(canvasElement);
  },
};

// A held merge with nothing picked merges nothing: the field says to pick one first.
export const NothingPicked: Story = {
  render: () => () => frame("game", "CS2", GAMES),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("admin.catalog.merge.gameTitle", { name: "CS2" }), t("admin.catalog.merge.gameLabel"));
    // A name typed but not one of the Catalog's is no pick either
    await userEvent.type(field, "Counter Strike 3");
    await rest();
    await holdButton(within(dialog).getByRole("button", {
      name: held(t("admin.catalog.merge.action")),
    }));

    expect(await within(dialog).findByText(t("admin.catalog.merge.gameMissing"))).toBeVisible();
    expect(dialog.querySelector("[data-admin-merge-body]")).toBeNull();
    expect(current?.merged()).toEqual([]);

    await parkPointer();
    await finish(canvasElement);
  },
};

// A Win Condition: the field lists the Game's others as it takes the focus, and typing narrows them.
export const ChosenWinCondition: Story = {
  render: () => () => frame("win-condition", "No hit", WIN_CONDITIONS),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("admin.catalog.merge.winConditionTitle", { name: "No hit" }), t("admin.catalog.merge.winConditionLabel"));
    const list = await listOf(t("admin.catalog.merge.winConditionList"));
    expect(namesOf(list)).toEqual(["Hitless", "All bosses"]);

    await userEvent.type(field, "hit");
    await waitFor(() => expect(namesOf(list)).toEqual(["Hitless"]));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(field).toHaveValue("Hitless");
    expect(await within(dialog).findByText(t("admin.catalog.merge.winConditionBody", { name: "No hit", into: "Hitless" }))).toBeVisible();

    await holdButton(within(dialog).getByRole("button", {
      name: held(t("admin.catalog.merge.action")),
    }));
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(current?.merged()).toEqual(["Hitless"]);

    await parkPointer();
    await finish(canvasElement);
  },
};

// The page refuses the merge: the error box says why, the pick stays, and the action reads Try again.
export const Refused: Story = {
  render: () => () => frame("game", "Gone Hom", GAMES),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("admin.catalog.merge.gameTitle", { name: "Gone Hom" }), t("admin.catalog.merge.gameLabel"));
    await userEvent.type(field, "gone");
    await userEvent.click(within(await listOf(t("admin.catalog.merge.gameList"))).getByRole("option", { name: GONE }));
    await holdButton(within(dialog).getByRole("button", {
      name: held(t("admin.catalog.merge.action")),
    }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("errors.gameNotFound"));
    expect(field).toHaveValue(GONE);
    expect(within(dialog).getByRole("button", {
      name: held(t("common.tryAgain")),
    })).toBeInTheDocument();
    expect(current?.merged()).toEqual([]);

    await parkPointer();
    await finish(canvasElement);
  },
};

// Long names wrap inside the card.
export const LongNames: Story = {
  render: () => () => frame("game", LONG_NAME, [
    { id: "00000000-0000-4000-8000-0000000000e9", name: `${LONG_NAME}, Remastered` },
  ]),
  async play({ canvasElement }) {
    const { dialog, field } = await open(canvasElement, t("admin.catalog.merge.gameTitle", { name: LONG_NAME }), t("admin.catalog.merge.gameLabel"));
    await userEvent.type(field, "remastered");
    await userEvent.click(within(await listOf(t("admin.catalog.merge.gameList"))).getByRole("option"));
    const body = await within(dialog).findByText(t("admin.catalog.merge.gameBody", { name: LONG_NAME, into: `${LONG_NAME}, Remastered` }));

    const card = dialog.querySelector("[data-card]")!.getBoundingClientRect();
    expect(body.getBoundingClientRect().right).toBeLessThanOrEqual(card.right);
    expect(within(dialog).getByRole("heading").getBoundingClientRect().right).toBeLessThanOrEqual(card.right);

    await parkPointer();
    await finish(canvasElement);
  },
};
