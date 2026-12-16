import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS, overlaySettingsPatchSchema, overlaySettingsSchema } from "./overlay-settings";

// An Owner's Overlay settings (spec #477, #688; spec #807, #826): what a new Streamer starts with, and the parse of a
// read and of a write. The Overlay is always the corner card top left, so the settings have no placement, and one stored
// before is dropped.
describe("the Overlay settings' defaults", () => {
  it("show the run: the name, the Total Timer, the progress, the Challenge Timers, Counters, Variants, the Pinned marker and Winniebert", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS).toMatchObject({
      showName: true,
      showTotal: true,
      showProgress: true,
      showTimers: true,
      showCounters: true,
      showConditions: true,
      showPinned: true,
      showWinniebert: true,
    });
  });

  it("start lean: Losses, Faces and Players off", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS).toMatchObject({
      showLosses: false,
      showFaces: false,
      showPlayers: false,
    });
  });

  it("put the Won Challenges at the end", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS.won).toBe("end");
  });

  it("are Normal wide (660 px) at M (100 %)", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS).toMatchObject({ width: 660, size: 100 });
  });

  it("have no placement", () => {
    expect(OVERLAY_SETTINGS_DEFAULTS).not.toHaveProperty("placement");
  });

  it("are settings of their own", () => {
    expect(overlaySettingsSchema.parse(OVERLAY_SETTINGS_DEFAULTS)).toEqual(OVERLAY_SETTINGS_DEFAULTS);
  });
});

describe("the parse of the Overlay settings", () => {
  it("drops a stored placement from settings that have one", () => {
    const parsed = overlaySettingsSchema.parse({ ...OVERLAY_SETTINGS_DEFAULTS, placement: "sidebar-left" });

    expect(parsed).toEqual(OVERLAY_SETTINGS_DEFAULTS);
    expect(parsed).not.toHaveProperty("placement");
  });

  it("saves a write that still carries a placement, without it", () => {
    const parsed = overlaySettingsPatchSchema.parse({ perPage: 4, placement: "bottom-right" });

    expect(parsed).toEqual({ perPage: 4 });
  });

  it("refuses a write of only a placement: there is nothing to save", () => {
    const refused = overlaySettingsPatchSchema.safeParse({ placement: "top-left" });

    expect(refused.success).toBe(false);
    expect(refused.error?.issues[0]?.message).toBe("nothing-to-update");
  });

  it.each([540, 720, 800])("saves a width of %i px", (width) => {
    expect(overlaySettingsPatchSchema.parse({ width })).toEqual({ width });
  });

  it.each([530, 810, 725, 660.5, "660", "normal"])("refuses a width of %s: out of 540 to 800 px or off the step of 10", (width) => {
    expect(overlaySettingsPatchSchema.safeParse({ width }).success).toBe(false);
  });

  it.each([80, 115, 140])("saves a size of %i %%", (size) => {
    expect(overlaySettingsPatchSchema.parse({ size })).toEqual({ size });
  });

  it.each([75, 145, 112, 1.15, "m"])("refuses a size of %s: out of 80 to 140 %% or off the step of 5", (size) => {
    expect(overlaySettingsPatchSchema.safeParse({ size }).success).toBe(false);
  });

  it("still refuses a field the settings never had", () => {
    expect(overlaySettingsPatchSchema.safeParse({ perPage: 4, theme: "dark" }).success).toBe(false);
  });
});
