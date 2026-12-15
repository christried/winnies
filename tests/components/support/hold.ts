// Holding a hold button (`UiHoldButton`, #507) in a story, where a click only hints. On the real clock: the story's own
// harness answers the confirm, and the hold's second is short enough to wait for.
import { userEvent } from "@testing-library/user-event";
import { HOLD_MS } from "../../../app/utils/hold-to-confirm";

/**
 * Presses the main mouse button on `button`, keeps it down past the hold, and lets go.
 *
 * @param button the hold button
 */
export async function holdButton(button: HTMLElement) {
  // One session, so the button pressed in the first call is still down in the last.
  const user = userEvent.setup();
  await user.pointer({ keys: "[MouseLeft>]", target: button });
  await new Promise(resolve => setTimeout(resolve, HOLD_MS + 100));
  await user.pointer({ keys: "[/MouseLeft]", target: button });
}
