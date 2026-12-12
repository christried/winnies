import type { WinnieState } from "#shared/utils/winnie-state";
import { describe, expect, it } from "vitest";
import { briefingOpen } from "./briefing-fold";

describe("briefingOpen", () => {
  it("opens the Briefing while the Winnie is Not started and nobody has chosen", () => {
    expect(briefingOpen("not-started", null)).toBe(true);
  });

  it.each<WinnieState>([
    "running",
    "paused",
    "given-up",
    "complete",
  ])("folds it once the Winnie has started: %s", (state) => {
    expect(briefingOpen(state, null)).toBe(false);
  });

  it.each<WinnieState>([
    "not-started",
    "running",
    "paused",
    "given-up",
    "complete",
  ])("keeps it as the person opened or folded it: %s", (state) => {
    expect(briefingOpen(state, "open")).toBe(true);
    expect(briefingOpen(state, "folded")).toBe(false);
  });
});
