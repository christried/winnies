import { describe, expect, it } from "vitest";
import { lossRefusal } from "./losses";

const TRACKING = { trackLosses: true };

describe("lossRefusal", () => {
  it("lets an Open Challenge of a tracking Winnie record a Loss and take one back", () => {
    expect(lossRefusal(TRACKING, { status: "todo", losses: 0 }, 1)).toBeNull();
    expect(lossRefusal(TRACKING, { status: "active", losses: 3 }, 1)).toBeNull();
    expect(lossRefusal(TRACKING, { status: "active", losses: 3 }, -1)).toBeNull();
  });

  it("refuses both ways while the Winnie does not track Losses", () => {
    expect(lossRefusal({ trackLosses: false }, { status: "todo", losses: 2 }, 1)).toBe("losses-not-tracked");
    expect(lossRefusal({ trackLosses: false }, { status: "todo", losses: 2 }, -1)).toBe("losses-not-tracked");
  });

  it("locks a Won Challenge's Losses both ways", () => {
    expect(lossRefusal(TRACKING, { status: "won", losses: 2 }, 1)).toBe("losses-locked");
    expect(lossRefusal(TRACKING, { status: "won", losses: 2 }, -1)).toBe("losses-locked");
  });

  it("refuses a Loss above 9999", () => {
    expect(lossRefusal(TRACKING, { status: "todo", losses: 9998 }, 1)).toBeNull();
    expect(lossRefusal(TRACKING, { status: "todo", losses: 9999 }, 1)).toBe("losses-at-most");
    expect(lossRefusal(TRACKING, { status: "todo", losses: 9999 }, -1)).toBeNull();
  });

  it("refuses an undo below 0", () => {
    expect(lossRefusal(TRACKING, { status: "todo", losses: 1 }, -1)).toBeNull();
    expect(lossRefusal(TRACKING, { status: "todo", losses: 0 }, -1)).toBe("no-loss-to-undo");
  });

  it("says first that the Winnie does not track Losses, then that the Challenge is Won", () => {
    expect(lossRefusal({ trackLosses: false }, { status: "won", losses: 9999 }, 1)).toBe("losses-not-tracked");
    expect(lossRefusal(TRACKING, { status: "won", losses: 0 }, -1)).toBe("losses-locked");
  });
});
