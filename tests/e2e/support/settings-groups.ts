import type { Locator } from "@playwright/test";
import { expect } from "../fixtures";

// The Winnie settings' groups fold on their own, folded whenever their dialog opens (#797), in the Winnie settings and
// in Create Winnie alike: a spec opens the group it acts in by its head, named by the group's title and, folded, its
// summary.

/**
 * Opens a folded group of the settings by its head.
 * @param dialog the open dialog
 * @param title the group's heading, e.g. "Losses"
 * @param press how the head is pressed: a click, unless a phone's tap is given
 * @returns the group
 */
export async function unfold(dialog: Locator, title: string, press: (head: Locator) => Promise<void> = head => head.click()): Promise<Locator> {
  const group = dialog.getByRole("region", { name: title, exact: true });
  const head = group.getByRole("button", {
    name: new RegExp(`^${title}\\b`),
  });
  await expect(head).toHaveAttribute("aria-expanded", "false");
  await press(head);
  await expect(head).toHaveAttribute("aria-expanded", "true");
  return group;
}
