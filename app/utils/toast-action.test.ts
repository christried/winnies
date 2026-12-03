import { describe, expect, it } from "vitest";
import { actionTook } from "./toast-action";

describe("actionTook", () => {
  it("takes an action that answers anything but false, at once or later", async () => {
    expect(await actionTook({
      run: () => undefined,
    })).toBe(true);
    expect(await actionTook({
      run: () => true,
    })).toBe(true);
    expect(await actionTook({
      run: async () => true,
    })).toBe(true);
  });

  it("does not take one that answers false, at once or later", async () => {
    expect(await actionTook({
      run: () => false,
    })).toBe(false);
    expect(await actionTook({
      run: async () => false,
    })).toBe(false);
  });

  it("does not take one that fails", async () => {
    expect(await actionTook({
      run: () => {
        throw new Error("Clipboard unavailable");
      },
    })).toBe(false);
    expect(await actionTook({
      run: async () => Promise.reject(new Error("Clipboard unavailable")),
    })).toBe(false);
  });
});
