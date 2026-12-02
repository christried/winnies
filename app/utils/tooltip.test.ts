import { describe, expect, it } from "vitest";
import { joinAnchorNames } from "./tooltip";

describe("joinAnchorNames", () => {
  it("gives the own name alone when the caller has no style", () => {
    expect(joinAnchorNames(undefined, "--tip-a")).toEqual({ "anchor-name": "--tip-a" });
  });

  it("appends the own name to the list of a string style and keeps the other properties", () => {
    expect(joinAnchorNames("anchor-name: --a; color: red", "--own")).toEqual({
      "anchor-name": "--a, --own",
      "color": "red",
    });
  });

  it("folds a camelCase and a dashed key of an object into one", () => {
    expect(joinAnchorNames({ anchorName: "--a" }, "--own")).toEqual({ "anchor-name": "--a, --own" });
    expect(joinAnchorNames({ "anchor-name": "--a", "color": "red" }, "--own")).toEqual({
      "anchor-name": "--a, --own",
      "color": "red",
    });
  });

  it("merges an array of styles", () => {
    expect(joinAnchorNames([
      "anchor-name: --a",
      { color: "red" },
    ], "--own")).toEqual({
      "anchor-name": "--a, --own",
      "color": "red",
    });
  });

  it("does not add the own name twice", () => {
    expect(joinAnchorNames("anchor-name: --a, --own", "--own")).toEqual({ "anchor-name": "--a, --own" });
  });
});
