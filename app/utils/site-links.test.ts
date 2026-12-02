import { describe, expect, it } from "vitest";
import { avatarInitial } from "./site-links";

describe("avatarInitial", () => {
  it("is the name's first letter, upper case", () => {
    expect(avatarInitial("kittyspeedruns")).toBe("K");
  });

  it("skips leading spaces and keeps an accent", () => {
    expect(avatarInitial("  émile")).toBe("É");
  });

  it("keeps a character outside the basic plane whole", () => {
    expect(avatarInitial("🎮gamer")).toBe("🎮");
  });

  it("is empty for an empty name", () => {
    expect(avatarInitial("")).toBe("");
  });
});
