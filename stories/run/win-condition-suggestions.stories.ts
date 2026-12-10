import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { addRowFields, addRowFrame, cardFields, editCardFrame, expectAnnounced, expectHighlighted, expectNoList, expectOnTop, namesOf, openList, spied, WIN_CONDITION_LIST } from "../support/suggestion-checks";

// Boards 24b and 24c of the Workspace (spec #213, #680; 03-components.md `combobox`): once the game matches a Game of
// the Catalog, its Win Conditions under the Win Condition field of the add row and of the edit card, at desktop and
// phone width. The Catalog is a fixture that answers by the server's rule (`catalog-fixture.ts`). The plays go through
// the keys and the pointer as an Owner does; a story that ends on an open list leaves it open for the a11y check.

const meta = {
  title: "Run/Win Condition suggestions",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onCancel: fn(),
    onClose: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Celeste's Win Conditions, the most played first: the first 8 of the board's. */
const CELESTE_TOP = [
  "Any%",
  "100%",
  "Farewell, golden strawberry",
  "All B-Sides",
  "All C-Sides",
  "All Red Berries",
  "Golden Strawberry, Chapter 1",
  "Deathless Summit",
];

/** Dark Souls III's Win Conditions, the most played first. */
const DARK_SOULS_TOP = [
  "Soul Level 1",
  "No hits",
  "All bosses",
  "Soul Level 1 Nameless King",
  "Hitless, all bosses",
  "Any%",
  "No rolling",
  "Deathless",
];

const openWinConditions = () => openList(WIN_CONDITION_LIST);
const expectNoWinConditions = () => expectNoList(WIN_CONDITION_LIST);

/**
 * Waits longer than the combobox waits to ask, and its answer takes.
 */
async function rest() {
  await new Promise(resolve => setTimeout(resolve, 400));
}

// 24b: with "celeste" in the game field (any case), Tab into the Win Condition opens Celeste's eight most played at once;
// "gol" filters them, the typed part marked; the arrows and Enter pick one, and nothing is added.
export const Frame24bWinConditionSuggestions: Story = {
  name: "24b Win Condition suggestions in the add row",
  render: () => addRowFrame(),
  async play({ canvasElement }) {
    await parkPointer();
    const f = addRowFields(canvasElement);
    await userEvent.type(f.game, "celeste");
    await userEvent.tab();
    expect(f.spec).toHaveFocus();
    const list = await openWinConditions();
    expect(namesOf(list)).toEqual(CELESTE_TOP);
    expect(f.spec).toHaveAttribute("aria-expanded", "true");
    expect(f.spec).toHaveAttribute("aria-controls", list.id);
    expect(list.querySelector("mark")).toBeNull();
    // The body face, as on a row
    expect(getComputedStyle(within(list).getAllByRole("option")[0]!.firstElementChild!).fontWeight).toBe("700");
    await settled();
    const field = f.spec.getBoundingClientRect();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(Math.round(panel.top - field.bottom)).toBe(10);
    expect(Math.round(panel.left)).toBe(Math.round(field.left));
    expectHighlighted(f.spec, list, -1);
    await expectAnnounced(canvasElement, 8);

    await userEvent.keyboard("gol");
    await waitFor(() => expect(namesOf(list)).toEqual([
      "Farewell, golden strawberry",
      "Golden Strawberry, Chapter 1",
      "All Golden Strawberries",
    ]));
    expect(within(list).getAllByRole("option")[1]!.querySelector("mark")).toHaveTextContent("Gol");
    await expectAnnounced(canvasElement, 3);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(expectNoWinConditions);
    expect(f.spec).toHaveValue("Golden Strawberry, Chapter 1");
    expect(f.spec).toHaveFocus();
    expect(f.game).toHaveValue("celeste");

    // Typed empty, the list shows the unfiltered ones again
    await userEvent.clear(f.spec);
    const again = await openWinConditions();
    await waitFor(() => expect(namesOf(again)).toEqual(CELESTE_TOP));
    await userEvent.keyboard("{ArrowUp}");
    expectHighlighted(f.spec, again, 7);
    await settled();
    expectOnTop(again);
  },
};

// None for a game the Catalog doesn't know; the list follows a changed game.
export const UnknownAndChangedGame: Story = {
  name: "An unknown game, then a changed one",
  render: () => addRowFrame(),
  async play({ canvasElement }) {
    const f = addRowFields(canvasElement);
    await userEvent.type(f.game, "Celestial");
    await userEvent.tab();
    await rest();
    expectNoWinConditions();
    expect(f.spec).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("hits");
    await rest();
    expectNoWinConditions();

    await userEvent.click(f.game);
    await userEvent.clear(f.game);
    await userEvent.type(f.game, "Dark Souls 3");
    await userEvent.keyboard("{Escape}");
    await userEvent.tab();
    await rest();
    expectNoWinConditions();

    await userEvent.click(f.game);
    await userEvent.clear(f.game);
    await userEvent.type(f.game, "dark souls iii");
    await userEvent.keyboard("{Escape}");
    await userEvent.tab();
    // The field holds "hits": the list opens unfiltered and filters from the first key typed
    const list = await openWinConditions();
    expect(namesOf(list)).toEqual(DARK_SOULS_TOP);
    expect(f.spec).toHaveValue("hits");
    await userEvent.keyboard("{End}{Backspace}");
    await waitFor(() => expect(namesOf(list)).toEqual(["No hits", "Hitless, all bosses"]));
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
    await userEvent.type(f.game, "Celeste");
    await userEvent.keyboard("{Escape}");
    await userEvent.tab();
    await openWinConditions();
    await userEvent.keyboard("{Escape}");
    await waitFor(expectNoWinConditions);
    expect(f.spec).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expectHighlighted(f.spec, await openWinConditions(), 0);

    await userEvent.tab();
    await waitFor(expectNoWinConditions);
    expect(f.spec).not.toHaveFocus();
    expect(f.spec).toHaveValue("");

    await userEvent.click(f.spec);
    const list = await openWinConditions();
    await userEvent.click(within(list).getByRole("option", { name: "All B-Sides" }));
    await waitFor(expectNoWinConditions);
    expect(f.spec).toHaveValue("All B-Sides");
    expect(f.spec).toHaveFocus();

    // Nothing highlighted: Enter adds what is typed, and the row is empty again
    await userEvent.type(f.spec, " and more");
    await waitFor(() => expect(f.spec).toHaveValue("All B-Sides and more"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(f.game).toHaveValue(""));
    expect(f.spec).toHaveValue("");
    expectNoWinConditions();
  },
};

// 24b on a phone: the keyboard's Next in the game moves into the Win Condition, whose list opens at once, as wide as
// the field, 8px under it, its options a thumb's height, ending above the bottom edge; a tap picks.
export const Frame24bPhone: Story = {
  name: "24b Win Condition suggestions in the add row, on a phone",
  parameters: PHONE,
  render: () => addRowFrame(),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const f = addRowFields(canvasElement);
    await userEvent.type(f.game, "Celeste{Enter}");
    expect(f.spec).toHaveFocus();
    const list = await openWinConditions();
    expect(namesOf(list)).toEqual(CELESTE_TOP);
    await settled();
    const field = f.spec.getBoundingClientRect();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(Math.round(panel.top - field.bottom)).toBe(8);
    expect(Math.round(panel.width)).toBe(Math.round(field.width));
    expect(panel.bottom).toBeLessThanOrEqual(window.innerHeight - 12 + 1);
    for (const option of within(list).getAllByRole("option"))
      expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(52);
    await userEvent.click(within(list).getByRole("option", { name: "Any%" }));
    await waitFor(expectNoWinConditions);
    expect(f.spec).toHaveValue("Any%");
    expectPhoneWidth();
  },
};

// 24c: the edit card's Win Condition holds text; on focus its list opens unfiltered over the Note, and filters from the
// first key typed. Esc closes the list and keeps the card open; a second Esc cancels. Enter picks without saving.
export const Frame24cEditCard: Story = {
  name: "24c Win Condition suggestions in the edit card",
  render: args => editCardFrame("Dark Souls III", spied(args)),
  async play({ canvasElement, args }) {
    const { onCancel, onClose } = spied(args);
    await parkPointer();
    const f = cardFields(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    // The card is the sample's fourth row: at its top the list has room for all eight under it
    f.card.scrollIntoView({ block: "start", behavior: "instant" });
    await userEvent.tab();
    expect(f.spec).toHaveFocus();
    const list = await openWinConditions();
    expect(namesOf(list)).toEqual(DARK_SOULS_TOP);
    expect(f.spec).toHaveValue("Soul Level 1 Nameless King");
    await settled();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(panel.width).toBeGreaterThanOrEqual(Math.max(f.spec.getBoundingClientRect().width, 360) - 1);
    expectOnTop(list);

    await userEvent.keyboard("{Escape}");
    await waitFor(expectNoWinConditions);
    expect(onCancel).not.toHaveBeenCalled();
    expect(f.spec).toHaveValue("Soul Level 1 Nameless King");
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();

    await userEvent.clear(f.spec);
    await userEvent.type(f.spec, "hit");
    const hits = await openWinConditions();
    await waitFor(() => expect(namesOf(hits)).toEqual(["No hits", "Hitless, all bosses"]));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(expectNoWinConditions);
    expect(f.spec).toHaveValue("No hits");
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard("{Backspace}");
    const again = await openWinConditions();
    await waitFor(() => expect(namesOf(again)).toEqual(["No hits"]));
    await userEvent.keyboard("{ArrowDown}");
    expectHighlighted(f.spec, again, 0);
  },
};

// 24c on a phone: the list ends above Cancel and Save, which ride on the keyboard.
export const Frame24cPhone: Story = {
  name: "24c Win Condition suggestions in the edit card, on a phone",
  parameters: PHONE,
  render: args => editCardFrame("Dark Souls III", spied(args)),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const f = cardFields(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    await userEvent.click(f.spec);
    const list = await openWinConditions();
    await settled();
    const panel = list.closest<HTMLElement>("[data-suggestions]")!.getBoundingClientRect();
    expect(Math.round(panel.width)).toBe(Math.round(f.spec.getBoundingClientRect().width));
    expect(panel.bottom).toBeLessThanOrEqual(Math.min(f.save.getBoundingClientRect().top, window.innerHeight) - 12 + 1);
    expectPhoneWidth();
  },
};
