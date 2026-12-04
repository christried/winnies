import { describe, expect, it } from "vitest";
import { namesWinnie, openedWinnie, openWinnieHref } from "./open-winnie";

describe("the Winnie an address names", () => {
  it("is the one \"Open my Winnie\" put into the Workspace's address", () => {
    const [path, search] = openWinnieHref("winnie-1").split("?");

    expect(openedWinnie({
      path: path!,
      query: Object.fromEntries(new URLSearchParams(search)),
    })).toBe("winnie-1");
  });

  it("is none on another page, whatever its query says", () => {
    const route = {
      path: "/changelog",
      query: { winnie: "winnie-1" },
    };

    expect(openedWinnie(route)).toBeUndefined();
    expect(namesWinnie(route)).toBe(false);
  });

  it("is none when the Workspace's address names two, and the address still loses them", () => {
    const route = {
      path: "/",
      query: {
        winnie: ["winnie-1", "winnie-2"],
      },
    };

    expect(openedWinnie(route)).toBeUndefined();
    expect(namesWinnie(route)).toBe(true);
  });

  it("is none on a plain Workspace address", () => {
    const route = { path: "/", query: {} };

    expect(openedWinnie(route)).toBeUndefined();
    expect(namesWinnie(route)).toBe(false);
  });
});
