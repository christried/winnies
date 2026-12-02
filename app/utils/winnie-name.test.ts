import { describe, expect, it } from "vitest";
import { softCounter, winnieNameProblem } from "./winnie-name";

// The soft limit (#172): the field takes any length, the counter `n / max` shows within 10 characters of the limit or
// past it and turns Cherry past it, and a submit past it is refused with a message that counts.
describe("softCounter", () => {
  it("hides the counter further than 10 characters from the limit", () => {
    expect(softCounter("", 30)).toBeNull();
    expect(softCounter("a".repeat(19), 30)).toBeNull();
  });

  it("shows it from 10 characters before the limit, Cherry only past it", () => {
    expect(softCounter("a".repeat(20), 30)).toEqual({ text: "20 / 30", over: false });
    expect(softCounter("a".repeat(30), 30)).toEqual({ text: "30 / 30", over: false });
    expect(softCounter("a".repeat(39), 30)).toEqual({ text: "39 / 30", over: true });
  });

  it("follows the limit it is given", () => {
    expect(softCounter("a".repeat(69), 80)).toBeNull();
    expect(softCounter("a".repeat(70), 80)).toEqual({ text: "70 / 80", over: false });
  });
});

describe("winnieNameProblem", () => {
  it("asks for a name when there is none, also when it is only spaces", () => {
    expect(winnieNameProblem("")).toBe("Give your Winnie a name.");
    expect(winnieNameProblem("   ")).toBe("Give your Winnie a name.");
  });

  it("says how long a name past 30 characters is", () => {
    expect(winnieNameProblem("Kitty vs. the world: Soulsborne edition")).toBe("Keep it to 30 characters. This one has 39.");
  });

  it("counts the name as the server keeps it, without the spaces around it", () => {
    expect(winnieNameProblem(`  ${"a".repeat(30)}  `)).toBeNull();
    expect(winnieNameProblem(` ${"a".repeat(31)} `)).toBe("Keep it to 30 characters. This one has 31.");
  });

  it("takes a name of 1 to 30 characters", () => {
    expect(winnieNameProblem("K")).toBeNull();
    expect(winnieNameProblem("Kitty vs. the world")).toBeNull();
    expect(winnieNameProblem("a".repeat(30))).toBeNull();
  });
});
