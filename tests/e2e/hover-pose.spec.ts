import { seedWinnie } from "../support/owner-api";
import { expect, test, visit } from "./fixtures";
import { entranceInView } from "./support/entrance";

// The row's hover pose (R01: the lift and the tilt) follows the pointer without moving away from it (spec #791). The
// lift carries the row's bottom edge up, so a pointer resting just inside that edge would be left behind, the pose
// would drop, the row would come back under it and lift again: the row would shake for as long as the pointer stays,
// and a Loss button in it would never stand still to be pressed (the Gauntlet journey's CI failure on #804).

test("a Challenge row hovered at its bottom edge holds its pose and stands still", async ({ ownerPage }) => {
  await seedWinnie(ownerPage.request, {
    name: "Hover edge Winnie",
    challenges: [
      { game: "Celeste" },
      { game: "Hades" },
    ],
  });
  await visit(ownerPage, "/");
  await entranceInView(ownerPage);

  const row = ownerPage.locator("li", {
    has: ownerPage.locator("[data-name]", { hasText: "Celeste" }),
  })
    .locator("[data-mid] > div");
  const rest = (await row.boundingBox())!;
  // 1px inside the bottom edge, where the lift takes the row out from under the pointer
  await ownerPage.mouse.move(rest.x + rest.width / 2, rest.y + rest.height - 1);
  await expect.poll(() => row.evaluate(el => getComputedStyle(el).rotate)).not.toBe("none");

  // Once the lift has played, the row's box is the same in every frame for a second
  const boxes = await row.evaluate(async (el) => {
    const seen = new Set<string>();
    await new Promise(resolve => setTimeout(resolve, 600));
    const end = performance.now() + 1000;
    while (performance.now() < end) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const { x, y, width, height } = el.getBoundingClientRect();
      seen.add([x, y, width, height].map(n => n.toFixed(1)).join(" "));
    }
    return [...seen];
  });
  expect(boxes).toHaveLength(1);
});
