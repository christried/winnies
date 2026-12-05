import { describe, expect, it } from "vitest";
import { queryMarker, withoutQueryMarker } from "./query-marker";

describe("queryMarker", () => {
  it("reads the marker's value", () => {
    expect(queryMarker({
      query: { winnie: "abc", tab: "2" },
    }, "winnie")).toBe("abc");
  });

  it.each([
    [
      "an address without the marker",
      { tab: "2" },
    ],
    [
      "a marker given twice",
      {
        winnie: ["abc", "def"],
      },
    ],
    [
      "a marker without a value",
      { winnie: null },
    ],
  ])("reads nothing from %s", (_, query) => {
    expect(queryMarker({ query }, "winnie")).toBeUndefined();
  });
});

describe("withoutQueryMarker", () => {
  it("takes only the marker out: the other parameters and the hash stay", () => {
    expect(withoutQueryMarker({
      query: { play: "1", tab: "2" },
      hash: "#top",
    }, "play")).toEqual({
      query: { tab: "2" },
      hash: "#top",
    });
  });

  it("takes out a marker given twice or without a value", () => {
    expect(withoutQueryMarker({
      query: {
        play: ["1", "2"],
      },
      hash: "",
    }, "play")).toEqual({ query: {}, hash: "" });
    expect(withoutQueryMarker({
      query: { play: null },
      hash: "",
    }, "play")).toEqual({ query: {}, hash: "" });
  });

  it("leaves an address without the marker as it is", () => {
    expect(withoutQueryMarker({
      query: { tab: "2" },
      hash: "#top",
    }, "play")).toEqual({
      query: { tab: "2" },
      hash: "#top",
    });
  });
});
