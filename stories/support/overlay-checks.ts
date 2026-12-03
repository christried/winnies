// What the plays of the Overlay's stories (`stories/overlay/`) check and do alike.
import { expect, waitFor } from "storybook/test";
import { finish, parkPointer } from "./component-checks";
import { holdStill } from "./winniebert-picture";

/**
 * The card on the page, light, at rest in its corner: its pose (#169) is gone once the surface is ready.
 * @param canvasElement the story's canvas
 * @returns the card that entered
 */
export async function restingCard(canvasElement: HTMLElement) {
  expect(document.documentElement.dataset.theme).toBe("light");
  const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!;
  await waitFor(() => expect(getComputedStyle(card).animationName).toBe("none"));
  // B07 has landed: the bouncy entrance, or under reduced motion its calm fade.
  await Promise.all(card.getAnimations().map(a => a.finished));
  const box = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
  expect(box.width).toBe(660);
  expect(box.right).toBe(1920 - 48);
  expect(box.bottom).toBe(1080 - 48);
  return card;
}

/**
 * Leaves the frame as its picture should find it.
 * @param canvasElement the story's canvas
 */
export async function picture(canvasElement: HTMLElement) {
  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}
