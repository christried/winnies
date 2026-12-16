// The Winnie settings' groups fold on their own (#797), in the Winnie settings dialog and in Create Winnie: the tests
// of both open the groups they act in, and check the fold's head and its summary.

import type { MessageKey } from "../../../app/utils/translate";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import { OUTSIDE_BUBBLES } from "./tooltip";
import { escapeRegExp, t } from "./words";

/** The groups' headings, in the order the dialogs show them. */
export const GROUP_TITLES = [
  "workspace.winnieSettings.gameMode.title",
  "workspace.winnieSettings.losses.title",
  "workspace.winnieSettings.discord.title",
  "workspace.winnieSettings.players.title",
] as const satisfies readonly MessageKey[];

/**
 * A group of the settings and the head that folds it.
 * @param dialog the open dialog
 * @param title the group's heading's key
 * @returns the group's region and its head
 */
export function groupOf(dialog: HTMLElement, title: MessageKey) {
  const region = within(dialog).getByRole("region", {
    name: t(title),
  });
  // Its name is its title and, folded, its summary
  const head = within(region).getByRole("button", {
    name: new RegExp(`^${escapeRegExp(t(title))}`),
  });
  return { region, head };
}

/**
 * Opens a folded group by a press on its head.
 * @param dialog the open dialog
 * @param title the group's heading's key
 * @returns the group's region
 */
export async function unfold(dialog: HTMLElement, title: MessageKey): Promise<HTMLElement> {
  const { region, head } = groupOf(dialog, title);
  expect(head).toHaveAttribute("aria-expanded", "false");
  head.scrollIntoView({ block: "nearest" });
  await userEvent.click(head);
  expect(head).toHaveAttribute("aria-expanded", "true");
  return region;
}

/**
 * Opens every group, in order.
 * @param dialog the open dialog
 */
export async function unfoldAll(dialog: HTMLElement) {
  for (const title of GROUP_TITLES)
    await unfold(dialog, title);
}

/**
 * Checks that every group is folded, and that each head says the summary it is given.
 * @param dialog the open dialog
 * @param summaries each group's summary, by its heading's key
 */
export function expectFolded(dialog: HTMLElement, summaries: Record<(typeof GROUP_TITLES)[number], string>) {
  for (const title of GROUP_TITLES) {
    const { region, head } = groupOf(dialog, title);
    expect(head, t(title)).toHaveAttribute("aria-expanded", "false");
    // Folded, its name is its title, a comma and its summary
    expect(head, t(title)).toHaveAccessibleName(new RegExp(`^${escapeRegExp(t(title))}\\s*, ${escapeRegExp(summaries[title])}$`));
    expect(within(head).getByText(summaries[title], OUTSIDE_BUBBLES)).toBeVisible();
    // Folded, the group shows its head alone: no setting is in reach
    expect(within(region).queryByRole("switch"), t(title)).toBeNull();
    expect(within(region).queryByRole("radio"), t(title)).toBeNull();
  }
}
