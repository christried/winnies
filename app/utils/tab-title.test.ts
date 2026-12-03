import { describe, expect, it } from "vitest";
import { tabTitle } from "./tab-title";

const NAME = "Kitty vs. the world";

describe("tabTitle", () => {
  it.each([
    [
      "Running",
      { name: NAME, state: "running", totalSeconds: 125 },
      "▶ 02:05 · Kitty vs. the world",
    ],
    [
      "Running from an hour on",
      { name: NAME, state: "running", totalSeconds: 3725 },
      "▶ 1:02:05 · Kitty vs. the world",
    ],
    [
      "Paused",
      { name: NAME, state: "paused", totalSeconds: 59 },
      "❚❚ 00:59 · Kitty vs. the world",
    ],
    [
      "Complete",
      { name: NAME, state: "complete", totalSeconds: 3725 },
      "✿ Complete · Kitty vs. the world",
    ],
    [
      "Not started",
      { name: NAME, state: "not-started", totalSeconds: 0 },
      "Kitty vs. the world · Winnies",
    ],
  ] as const)("%s reads %s", (_case, winnie, title) => {
    expect(tabTitle(winnie, "Winnies")).toBe(title);
  });

  it("is the product name with no Winnie", () => {
    expect(tabTitle(null, "Winnies")).toBe("Winnies");
  });

  it("names the build's product name, so staging is told apart", () => {
    expect(tabTitle({ name: NAME, state: "not-started", totalSeconds: 0 }, "Winnies Staging")).toBe("Kitty vs. the world · Winnies Staging");
    expect(tabTitle(null, "Winnies Staging")).toBe("Winnies Staging");
  });
});
