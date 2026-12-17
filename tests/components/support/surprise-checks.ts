// The steps of Surprise me's tests (#714), shared by Create Winnie's (`shell/create-winnie.test.ts`) and an empty
// Winnie's Surprise (#859, `winnie/fill-winnie.test.ts`): both show the same panel (`create-winnie-surprise.vue`).

import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import { settled } from "./component-checks";
import { t } from "./words";

/**
 * Draws with Surprise me and waits for the list or the notice.
 * @param panel the Surprise's panel
 */
export async function surpriseMe(panel: HTMLElement) {
  await userEvent.click(within(panel).getByRole("button", {
    name: t("workspace.createModal.surprise.go"),
  }));
  await waitFor(() => expect(panel.querySelector("[data-surprise-said]")).not.toBeEmptyDOMElement());
  // The list has risen in.
  await settled();
}
