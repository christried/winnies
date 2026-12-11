import { describe, expect, it } from "vitest";
import { overlayWinniebertFace } from "./overlay-winniebert";

describe("Winniebert's face on the Overlay (#694)", () => {
  it("is the Winnie's Mood while no WON! stamp is on", () => {
    expect(overlayWinniebertFace("ready", false)).toBe("ready");
    expect(overlayWinniebertFace("locked-in", false)).toBe("locked-in");
    expect(overlayWinniebertFace("snooze", false)).toBe("snooze");
  });

  it("is Cheer for as long as a WON! stamp is on", () => {
    expect(overlayWinniebertFace("ready", true)).toBe("cheer");
    expect(overlayWinniebertFace("snooze", true)).toBe("cheer");
  });

  it("is Party while the Winnie is Complete, also under the stamp of the Won that completed it", () => {
    expect(overlayWinniebertFace("party", false)).toBe("party");
    expect(overlayWinniebertFace("party", true)).toBe("party");
  });
});
