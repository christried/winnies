// The Workspace with the Catalog's suggestions (spec #213, boards 24a–d) and the checks of their lists: shared by the
// game's stories (#679) and the Win Condition's (#680). The Catalog is a fixture that answers by the server's rule
// (`catalog-fixture.ts`).

import type { fn } from "storybook/test";
import type { Catalog } from "../../app/composables/use-catalog";
import { expect, waitFor, within } from "storybook/test";
import { h } from "vue";
import LiveRegion from "../../app/components/live-region.vue";
import { fixtureCatalog } from "./catalog-fixture";
import { editCardSlot } from "./edit-card-harness";
import { SAMPLE_WINNIE } from "./run-fixtures";
import { workspaceFrame } from "./run-frame";
import { t } from "./words";

/** The spies of a story with an edit card. */
interface Spied { onCancel: ReturnType<typeof fn>; onClose: ReturnType<typeof fn> }

/**
 * A story's args as the edit card's spies.
 * @param args the story's args
 * @returns Cancel's and Save's spies
 */
export const spied = (args: unknown) => args as Spied;

/**
 * Waits longer than the combobox waits to ask, and its answer takes.
 */
export async function rest() {
  await new Promise(resolve => setTimeout(resolve, 400));
}

/** The accessible names of the two lists. */
export const GAME_LIST = "workspace.fields.gameSuggestions";
export const WIN_CONDITION_LIST = "workspace.fields.winConditionSuggestions";
type ListLabel = typeof GAME_LIST | typeof WIN_CONDITION_LIST;

/**
 * The Workspace of the sample Winnie with the page's live region, its add row asking a Catalog.
 * @param catalog where the add row's suggestions come from
 * @returns the render function
 */
export function addRowFrame(catalog: Catalog = fixtureCatalog()) {
  const frame = workspaceFrame(SAMPLE_WINNIE, {}, { catalog });
  return () => [
    frame(),
    h(LiveRegion),
  ];
}

/**
 * The Workspace with a sample Challenge's edit card open, its fields asking the boards' Catalog.
 * @param game the game of the sample Challenge whose card is open
 * @param on the card's spies
 * @param on.onCancel hears Cancel and Esc
 * @param on.onClose hears a Save
 * @returns the render function
 */
export function editCardFrame(game: string, on: { onCancel: () => void; onClose: () => void }) {
  const challenge = SAMPLE_WINNIE.challenges.find(c => c.game === game)!;
  const card = editCardSlot(challenge, {
    catalog: fixtureCatalog(),
    ...on,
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
export function addRowFields(canvasElement: HTMLElement) {
  const form = within(within(canvasElement).getByRole("form", {
    name: t("workspace.add.label"),
  }));
  return {
    game: form.getByRole("combobox", {
      name: t("workspace.fields.game"),
    }),
    spec: form.getByRole("combobox", {
      name: t("workspace.fields.winCondition"),
    }),
  };
}

/**
 * The edit card's fields.
 * @param canvasElement the story's canvas
 * @returns the card, its Game, its Win Condition and its Save
 */
export function cardFields(canvasElement: HTMLElement) {
  const card = within(canvasElement).getByRole("group", {
    name: t("workspace.edit.label"),
  });
  return {
    card,
    game: within(card).getByRole("combobox", {
      name: t("workspace.fields.game"),
    }),
    spec: within(card).getByRole("combobox", {
      name: t("workspace.fields.winConditionOptional"),
    }),
    save: within(card).getByRole("button", {
      name: t("workspace.edit.save"),
    }),
  };
}

/**
 * The open list of suggestions, once it shows.
 * @param label the list's name: the game's by default
 * @returns the listbox
 */
export async function openList(label: ListLabel = GAME_LIST) {
  return within(document.body).findByRole("listbox", {
    name: t(label),
  });
}

/**
 * Checks that no list of suggestions shows.
 * @param label the list's name: the game's by default
 */
export function expectNoList(label: ListLabel = GAME_LIST) {
  expect(within(document.body).queryByRole("listbox", {
    name: t(label),
  })).toBeNull();
}

/**
 * The options' names, in order.
 * @param list the listbox
 * @returns their accessible names
 */
export function namesOf(list: HTMLElement) {
  return within(list).getAllByRole("option").map(option => option.textContent?.trim());
}

/**
 * Checks which option is highlighted: the field points to it and it alone is selected.
 * @param field the combobox
 * @param list the listbox
 * @param index the highlighted option, -1 for none
 */
export function expectHighlighted(field: HTMLElement, list: HTMLElement, index: number) {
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
export function expectOnTop(list: HTMLElement) {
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
export async function expectAnnounced(canvasElement: HTMLElement, count: number) {
  const region = canvasElement.querySelector<HTMLElement>("[data-live-region]")!;
  await waitFor(() => expect(region).toHaveTextContent(t("ui.combobox.count", { count }, count)), { timeout: 2000 });
}
