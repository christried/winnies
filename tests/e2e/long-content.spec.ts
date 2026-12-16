import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { entranceInView } from "./support/entrance";

// Long content in the built app (#427, frame 12): a game of 80 characters is cut on its row and shows itself whole in a
// tooltip, with "Click to edit" under it on hover (#665) and alone on the keyboard's focus, where Enter edits nothing; a
// game that fits shows "Click to edit" alone on hover. The Winnie's name of 30 characters wraps in the summary. The rows' columns and the look are pinned in the component tests (`tests/components/run/challenge-row.test.ts`,
// `tests/components/run/long-content.test.ts`).

const LONG_GAME = "The Legend of Heroes: Trails of Cold Steel IV – The End of Saga (Nightmare Mode)";
const LONG_NAME = "The Neverending Soulslike Saga";

test("a cut game shows itself whole, with \"Click to edit\" on hover only, a game that fits only that, and the name wraps", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: LONG_NAME,
    challenges: [
      { game: "Celeste" },
      { game: LONG_GAME },
    ],
  });
  await visit(ownerPage, "/");
  // The entrance (#729) has played: the name's height is read from its box, and a part still coming in is scaled.
  await entranceInView(ownerPage);
  // The bubble repeats the text the line already holds, so it is hidden from the accessibility tree: found by its role
  // attribute. Every tooltip is in the page all along; a shown one has a box.
  const tooltipOf = (...lines: string[]) => ownerPage.locator("[role=tooltip]", {
    hasText: new RegExp(`^${lines.join("").replace(/[()]/g, String.raw`\$&`)}$`),
  });

  const name = ownerPage.getByRole("heading", { level: 1, name: LONG_NAME });
  await expect(name).toBeVisible();
  const lineHeight = await name.evaluate(el => Number.parseFloat(getComputedStyle(el).lineHeight));
  expect((await name.boundingBox())!.height).toBeGreaterThan(lineHeight * 1.5);

  const celeste = ownerPage.locator("li [data-name]", { hasText: "Celeste" });
  await celeste.hover();
  await expect(tooltipOf("Click to edit")).toBeVisible();
  await expect(celeste).not.toHaveAttribute("tabindex");
  // A text that fits is not in its bubble, so its text is found once.
  await expect(ownerPage.getByText("Celeste", { exact: true })).toHaveCount(1);
  await ownerPage.mouse.move(0, 0);
  await expect(tooltipOf("Click to edit")).toBeHidden();

  const game = ownerPage.locator("li [data-name]", { hasText: LONG_GAME });
  await expect(game).toHaveAttribute("tabindex", "0");
  await game.hover();
  await expect(tooltipOf(LONG_GAME, "Click to edit")).toBeVisible();
  await ownerPage.mouse.move(0, 0);
  await expect(tooltipOf(LONG_GAME, "Click to edit")).toBeHidden();

  // The keyboard reaches the cut line, and its focus shows the bubble: the whole game, without "Click to edit".
  await ownerPage.getByRole("button", { name: "More options for Celeste" }).focus();
  // The row's grip is a Tab stop before its game.
  await ownerPage.keyboard.press("Tab");
  await expect(ownerPage.getByRole("button", { name: `Drag to reorder, ${LONG_GAME}` })).toBeFocused();
  await ownerPage.keyboard.press("Tab");
  await expect(game).toBeFocused();
  await expect(tooltipOf(LONG_GAME)).toBeVisible();
});
