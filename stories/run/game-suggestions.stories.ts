import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Catalog } from "../../app/composables/use-catalog";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import LiveRegion from "../../app/components/live-region.vue";
import { fixtureCatalog, suggestedGames } from "../support/catalog-fixture";
import { parkPointer, settled } from "../support/component-checks";
import { editCardSlot } from "../support/edit-card-harness";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { t } from "../support/words";

// Boards 24a and 24c of the Workspace (spec #213, #679; 03-components.md `combobox`): the Catalog's games under the game
// field of the add row and of the edit card, at desktop and phone width. The Catalog is a fixture that answers by the
// server's rule (`catalog-fixture.ts`). The plays go through the keys and the pointer as an Owner does; a story that ends
// on an open list leaves it open for the a11y check.

const meta = {
  title: "Run/Game suggestions",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onCancel: fn(),
    onClose: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Spied { onCancel: ReturnType<typeof fn>; onClose: ReturnType<typeof fn> }
const spied = (args: unknown) => args as Spied;

/**
 * The Workspace of the sample Winnie with the page's live region, its add row asking a Catalog.
 * @param catalog where the add row's suggestions come from
 * @returns the render function
 */
function addRowFrame(catalog: Catalog = fixtureCatalog()) {
  const frame = workspaceFrame(SAMPLE_WINNIE, {}, { catalog });
  return () => [
    frame(),
    h(LiveRegion),
  ];
}

/**
 * The Workspace with Cuphead's edit card open, its game field asking the boards' Catalog.
 * @param onCancel hears Cancel and Esc
 * @param onClose hears a Save
 * @returns the render function
 */
function editCardFrame(onCancel: () => void, onClose: () => void) {
  const challenge = SAMPLE_WINNIE.challenges.find(c => c.game === "Cuphead")!;
  const card = editCardSlot(challenge, {
    catalog: fixtureCatalog(),
    onCancel,
    onClose,
  });
  const frame = workspaceFrame(SAMPLE_WINNIE, {
    editor: c => c.id === challenge.id
      ? card
      : undefined,
  });
  return () => [
    frame(),
    h(LiveRegion),
  ];
}

/**
 * The add row's fields.
 * @param canvasElement the story's canvas
 * @returns Game and Win Condition
 */
function addRowFields(canvasElement: HTMLElement) {
  const form = within(within(canvasElement).getByRole("form", {
    name: t("workspace.add.label"),
  }));
  return {
    game: form.getByRole("combobox", {
      name: t("workspace.fields.game"),
    }),
    spec: form.getByRole("textbox", {
      name: t("workspace.fields.winCondition"),
    }),
  };
}

/**
 * The edit card's fields.
 * @param canvasElement the story's canvas
 * @returns the card, its Game and its Save
 */
function cardFields(canvasElement: HTMLElement) {
  const card = within(canvasElement).getByRole("group", {
    name: t("workspace.edit.label"),
  });
  return {
    card,
    game: within(card).getByRole("combobox", {
      name: t("workspace.fields.game"),
    }),
    save: within(card).getByRole("button", {
      name: t("workspace.edit.save"),
    }),
  };
}

/**
 * The open list of game suggestions, once it shows.
 * @returns the listbox
 */
async function openList() {
  return within(document.body).findByRole("listbox", {
    name: t("workspace.fields.gameSuggestions"),
  });
}

/**
 * Checks that no list of suggestions shows.
 */
function expectNoList() {
  expect(within(document.body).queryByRole("listbox", {
    name: t("workspace.fields.gameSuggestions"),
  })).toBeNull();
}

/**
 * The options' names, in order.
 * @param list the listbox
 * @returns their accessible names
 */
function namesOf(list: HTMLElement) {
  return within(list).getAllByRole("option").map(option => option.textContent?.trim());
}

/**
 * Checks which option is highlighted: the field points to it and it alone is selected.
 * @param field the combobox
 * @param list the listbox
 * @param index the highlighted option, -1 for none
 */
function expectHighlighted(field: HTMLElement, list: HTMLElement, index: number) {
  const options = within(list).getAllByRole("option");
  options.forEach((option, i) => expect(option).toHaveAttribute("aria-selected", String(i === index)));
  if (index < 0)
    expect(field).not.toHaveAttribute("aria-activedescendant");
  else
    expect(field).toHaveAttribute("aria-activedescendant", options[index]!.id);
}

/**
 * Checks that the list lies over whatever is below the field: its last option is what the pointer would hit there.
 * @param list the listbox
 */
function expectOnTop(list: HTMLElement) {
  const last = within(list).getAllByRole("option").at(-1)!;
  last.scrollIntoView({ block: "nearest" });
  const box = last.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  expect(last.contains(hit), "the list lies over the page").toBe(true);
}

/**
 * Checks what the page's live region says, once it has said it.
 * @param canvasElement the story's canvas
 * @param count the list's size
 */
async function expectAnnounced(canvasElement: HTMLElement, count: number) {
  const region = canvasElement.querySelector<HTMLElement>("[data-live-region]")!;
  await waitFor(() => expect(region).toHaveTextContent(t("ui.combobox.count", { count }, count)), { timeout: 2000 });
}

// 24a: "count" opens three games, the typed part marked; the arrows walk them, wrapping, and Enter takes one. Then
// "dark" opens eight, the second highlighted.
export const Frame24aGameSuggestions: Story = {
  name: "24a Game suggestions in the add row",
  render: () => addRowFrame(),
  async play({ canvasElement }) {
    await parkPointer();
    const f = addRowFields(canvasElement);
    expect(f.game).toHaveAttribute("aria-expanded", "false");
    expect(f.game).toHaveAttribute("aria-autocomplete", "list");

    await userEvent.type(f.game, "count");
    const list = await openList();
    expect(f.game).toHaveAttribute("aria-expanded", "true");
    expect(f.game).toHaveAttribute("aria-controls", list.id);
    expect(namesOf(list)).toEqual(["Counter-Strike 2", "Counter-Strike", "Count Lucanor"]);
    expect(within(list).getAllByRole("option")[0]!.querySelector("mark")).toHaveTextContent("Count");
    await settled();
    // Under the field, its left edge, at least 360px wide; nothing highlighted while typing
    const field = f.game.getBoundingClientRect();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(Math.round(panel.top - field.bottom)).toBe(10);
    expect(Math.round(panel.left)).toBe(Math.round(field.left));
    expect(panel.width).toBeGreaterThanOrEqual(Math.max(field.width, 360) - 1);
    expectHighlighted(f.game, list, -1);
    await expectAnnounced(canvasElement, 3);

    await userEvent.keyboard("{ArrowDown}");
    expectHighlighted(f.game, list, 0);
    await userEvent.keyboard("{ArrowUp}");
    expectHighlighted(f.game, list, 2);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expectHighlighted(f.game, list, 1);
    // Typing takes the highlight away
    await userEvent.keyboard("e");
    await waitFor(() => expectHighlighted(f.game, list, -1));
    await waitFor(() => expect(namesOf(list)).toEqual(["Counter-Strike 2", "Counter-Strike"]));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    // Picking puts the name in the field and closes the list; the focus stays and nothing is added
    await waitFor(expectNoList);
    expect(f.game).toHaveValue("Counter-Strike 2");
    expect(f.game).toHaveFocus();
    expect(f.game).toHaveAttribute("aria-expanded", "false");
    expect(f.spec).toHaveValue("");

    await userEvent.clear(f.game);
    await userEvent.type(f.game, "dark");
    const dark = await openList();
    expect(namesOf(dark)).toHaveLength(8);
    await expectAnnounced(canvasElement, 8);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expectHighlighted(f.game, dark, 1);
    await settled();
    expectOnTop(dark);
  },
};

// Esc closes the list and keeps the text, the arrows bring it back; Tab moves on without picking; a click picks; Enter
// with nothing highlighted adds the Challenge as typed.
export const KeysAndPointer: Story = {
  name: "Esc, Tab, a click and Enter",
  render: () => addRowFrame(),
  async play({ canvasElement }) {
    await parkPointer();
    const f = addRowFields(canvasElement);

    await userEvent.type(f.game, "dark s");
    await openList();
    await userEvent.keyboard("{Escape}");
    await waitFor(expectNoList);
    expect(f.game).toHaveValue("dark s");
    expect(f.game).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expectHighlighted(f.game, await openList(), 0);

    await userEvent.tab();
    await waitFor(expectNoList);
    expect(f.spec).toHaveFocus();
    expect(f.game).toHaveValue("dark s");

    await userEvent.click(f.game);
    await userEvent.type(f.game, "{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}celes");
    const list = await openList();
    await userEvent.click(within(list).getByRole("option", { name: "Celeste" }));
    await waitFor(expectNoList);
    expect(f.game).toHaveValue("Celeste");
    expect(f.game).toHaveFocus();

    // Nothing highlighted: Enter adds what is typed, and the row is empty again
    await userEvent.type(f.game, " Classic");
    await waitFor(() => expect(f.game).toHaveValue("Celeste Classic"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(f.game).toHaveValue(""));
    expectNoList();
  },
};

// An answer for a text typed over since never replaces the newer one; a failed answer shows nothing and the field works.
export const LateAndFailedAnswers: Story = {
  name: "A late and a failed answer",
  render: () => addRowFrame({
    games: async (text) => {
      if (text === "d")
        return new Promise(resolve => setTimeout(() => resolve(suggestedGames("dark")), 700));
      if (text.startsWith("x"))
        throw new Error("offline");
      return suggestedGames(text);
    },
  }),
  async play({ canvasElement }) {
    const f = addRowFields(canvasElement);
    await userEvent.type(f.game, "d");
    // The slow answer is asked for, then the text changes under it
    await new Promise(resolve => setTimeout(resolve, 300));
    await userEvent.type(f.game, "arks");
    const list = await openList();
    expect(namesOf(list)).toEqual(["Darksiders"]);
    await new Promise(resolve => setTimeout(resolve, 800));
    expect(namesOf(await openList())).toEqual(["Darksiders"]);

    await userEvent.clear(f.game);
    await userEvent.type(f.game, "xcom");
    await new Promise(resolve => setTimeout(resolve, 400));
    expectNoList();
    expect(f.game).toHaveValue("xcom");
    expect(f.game).toHaveAttribute("aria-expanded", "false");
  },
};

// 24a on a phone: the list as wide as the field, 8px under it, its options a thumb's height, ending above the bottom
// edge; a tap picks.
export const Frame24aPhone: Story = {
  name: "24a Game suggestions in the add row, on a phone",
  parameters: PHONE,
  render: () => addRowFrame(),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const f = addRowFields(canvasElement);
    await userEvent.type(f.game, "dark");
    const list = await openList();
    await settled();
    const field = f.game.getBoundingClientRect();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(Math.round(panel.top - field.bottom)).toBe(8);
    expect(Math.round(panel.width)).toBe(Math.round(field.width));
    expect(panel.bottom).toBeLessThanOrEqual(window.innerHeight - 12 + 1);
    for (const option of within(list).getAllByRole("option"))
      expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(52);
    await userEvent.click(within(list).getByRole("option", { name: "Darkwood" }));
    await waitFor(expectNoList);
    expect(f.game).toHaveValue("Darkwood");
    expectPhoneWidth();
  },
};

// 24c: the edit card's game field. Esc closes the list and keeps the card open; a second Esc cancels. Enter picks the
// highlighted option without saving.
export const Frame24cEditCard: Story = {
  name: "24c Game suggestions in the edit card",
  render: args => editCardFrame(spied(args).onCancel, spied(args).onClose),
  async play({ canvasElement, args }) {
    const { onCancel, onClose } = spied(args);
    await parkPointer();
    const f = cardFields(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    await userEvent.keyboard("Dark S");
    const list = await openList();
    expect(namesOf(list)).toEqual([
      "Dark Souls III",
      "Dark Souls",
      "Dark Souls II",
      "Dark Souls Remastered",
    ]);
    await userEvent.keyboard("{Escape}");
    await waitFor(expectNoList);
    expect(onCancel).not.toHaveBeenCalled();
    expect(f.game).toHaveValue("Dark S");
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();

    await userEvent.keyboard("o");
    await openList();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(expectNoList);
    expect(f.game).toHaveValue("Dark Souls");
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard(" I");
    const over = await openList();
    await userEvent.keyboard("{ArrowDown}");
    await settled();
    expectOnTop(over);
  },
};

// 24c on a phone: the list ends above Cancel and Save, which ride on the keyboard.
export const Frame24cPhone: Story = {
  name: "24c Game suggestions in the edit card, on a phone",
  parameters: PHONE,
  render: args => editCardFrame(spied(args).onCancel, spied(args).onClose),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const f = cardFields(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    await userEvent.keyboard("dark");
    const list = await openList();
    await settled();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(Math.round(panel.width)).toBe(Math.round(f.game.getBoundingClientRect().width));
    expect(panel.bottom).toBeLessThanOrEqual(Math.min(f.save.getBoundingClientRect().top, window.innerHeight) - 12 + 1);
    expectPhoneWidth();
  },
};
