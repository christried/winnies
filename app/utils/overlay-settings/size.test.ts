import { describe, expect, it } from "vitest";
import { OVERLAY_SIZE_PRESETS, OVERLAY_WIDTH_PRESETS } from "../../../shared/schemas/overlay-settings";
import { tileAt } from "./size";

// The Size group's tiles (spec #807 story 12, #827): a tile is marked exactly when its slider stands on it, and none
// otherwise, so the tiles and the slider never disagree.

describe("the tile a width or size stands on", () => {
  it("is the width's tile at its px", () => {
    expect(tileAt(OVERLAY_WIDTH_PRESETS, 540)).toBe("narrow");
    expect(tileAt(OVERLAY_WIDTH_PRESETS, 660)).toBe("normal");
    expect(tileAt(OVERLAY_WIDTH_PRESETS, 800)).toBe("wide");
  });

  it("is the size's tile at its percent", () => {
    expect(tileAt(OVERLAY_SIZE_PRESETS, 80)).toBe("s");
    expect(tileAt(OVERLAY_SIZE_PRESETS, 100)).toBe("m");
    expect(tileAt(OVERLAY_SIZE_PRESETS, 120)).toBe("l");
    expect(tileAt(OVERLAY_SIZE_PRESETS, 140)).toBe("xl");
  });

  it("is none between the tiles, even next to one", () => {
    expect(tileAt(OVERLAY_WIDTH_PRESETS, 720)).toBeUndefined();
    expect(tileAt(OVERLAY_WIDTH_PRESETS, 670)).toBeUndefined();
    expect(tileAt(OVERLAY_SIZE_PRESETS, 115)).toBeUndefined();
    expect(tileAt(OVERLAY_SIZE_PRESETS, 105)).toBeUndefined();
  });
});
