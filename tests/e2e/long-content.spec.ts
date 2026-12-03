import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";

// Long content in the built app (#427, frame 12): a game of 80 characters is cut on its row and shows itself whole in a
// tooltip, on hover and on the keyboard's focus; a game that fits shows none. The Winnie's name of 30 characters wraps in
// the summary. The rows' columns and the look are pinned in the stories (`stories/run/challenge-row.stories.ts`,
// `stories/run/long-content.stories.ts`).

const LONG_GAME = "The Legend of Heroes: Trails of Cold Steel IV – The End of Saga (Nightmare Mode)";
const LONG_NAME = "The Neverending Soulslike Saga";

test("a cut game shows its tooltip on hover and focus, a game that fits shows none, and the name wraps", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: LONG_NAME,
    challenges: [
      { game: "Celeste" },
      { game: LONG_GAME },
    ],
  });
  await visit(ownerPage, "/");
  // The bubble repeats the text the line already holds, so it is hidden from the accessibility tree: found by its role
  // attribute. Every tooltip is in the page all along; a shown one has a box.
  const tooltipOf = (text: string) => ownerPage.locator("[role=tooltip]", {
    hasText: new RegExp(`^${text.replace(/[()]/g, String.raw`\$&`)}$`),
  });

  const name = ownerPage.getByRole("heading", { level: 1, name: LONG_NAME });
  await expect(name).toBeVisible();
  const lineHeight = await name.evaluate(el => Number.parseFloat(getComputedStyle(el).lineHeight));
  expect((await name.boundingBox())!.height).toBeGreaterThan(lineHeight * 1.5);

  const celeste = ownerPage.locator("li [data-name]", { hasText: "Celeste" });
  await celeste.hover();
  await ownerPage.waitForTimeout(700);
  await expect(tooltipOf("Celeste")).toBeHidden();
  await expect(celeste).not.toHaveAttribute("tabindex");
  // A text that fits has no bubble in the page, so its text is found once.
  await expect(ownerPage.getByText("Celeste", { exact: true })).toHaveCount(1);

  const game = ownerPage.locator("li [data-name]", { hasText: LONG_GAME });
  await expect(game).toHaveAttribute("tabindex", "0");
  await game.hover();
  await expect(tooltipOf(LONG_GAME)).toBeVisible();
  await ownerPage.mouse.move(0, 0);
  await expect(tooltipOf(LONG_GAME)).toBeHidden();

  // The keyboard reaches the cut line, and its focus shows the bubble.
  await ownerPage.getByRole("button", { name: "More options for Celeste" }).focus();
  // The row's grip is a Tab stop before its game.
  await ownerPage.keyboard.press("Tab");
  await expect(ownerPage.getByRole("button", { name: `Drag to reorder, ${LONG_GAME}` })).toBeFocused();
  await ownerPage.keyboard.press("Tab");
  await expect(game).toBeFocused();
  await expect(tooltipOf(LONG_GAME)).toBeVisible();
});
