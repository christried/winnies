import { describe, expect, it } from "vitest";
import { winnieCopyName } from "./winnie-copy-name";

describe("winnieCopyName", () => {
  it("adds \" (copy)\" to a name with room for it", () => {
    expect(winnieCopyName("Kitty vs. the world")).toBe("Kitty vs. the world (copy)");
  });

  it("keeps a name that fits exactly", () => {
    expect(winnieCopyName("abcdefghijklmnopqrstuvw")).toBe("abcdefghijklmnopqrstuvw (copy)");
  });

  it("cuts the name part of a 30-character name so the whole is 30 characters", () => {
    const copy = winnieCopyName("abcdefghijklmnopqrstuvwxyz1234");

    expect(copy).toBe("abcdefghijklmnopqrstuvw (copy)");
    expect(copy).toHaveLength(30);
  });

  it("drops the space a cut leaves at the end of the name part", () => {
    expect(winnieCopyName("Kitty vs. the world and her friends")).toBe("Kitty vs. the world and (copy)");
  });

  it("never splits an emoji in two", () => {
    // 22 letters, then an emoji of two UTF-16 units that would end at unit 24
    const copy = winnieCopyName("abcdefghijklmnopqrstuv😺xyz");

    expect(copy).toBe("abcdefghijklmnopqrstuv (copy)");
    expect(copy.length).toBeLessThanOrEqual(30);
  });

  it("copies a copy with a second mark", () => {
    expect(winnieCopyName("Speedrun (copy)")).toBe("Speedrun (copy) (copy)");
  });
});
