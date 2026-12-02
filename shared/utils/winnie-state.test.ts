import { describe, expect, it } from "vitest";
import { winnieState } from "./winnie-state";

const SINCE = "2026-12-02T10:00:00.000Z";

describe("winnieState", () => {
  it.each([
    [
      "a Total Timer that never ran",
      { accumulatedSeconds: 0, runningSince: null },
      false,
      "notStarted",
    ],
    [
      "a running Total Timer",
      { accumulatedSeconds: 0, runningSince: SINCE },
      false,
      "running",
    ],
    [
      "a stopped Total Timer that ran",
      { accumulatedSeconds: 125, runningSince: null },
      false,
      "paused",
    ],
    [
      "a Complete Winnie that never ran",
      { accumulatedSeconds: 0, runningSince: null },
      true,
      "complete",
    ],
    [
      "a Complete Winnie whose Total runs",
      { accumulatedSeconds: 30, runningSince: SINCE },
      true,
      "complete",
    ],
    [
      "a Complete Winnie that ran",
      { accumulatedSeconds: 125, runningSince: null },
      true,
      "complete",
    ],
  ] as const)("%s is %s", (_case, total, complete, state) => {
    expect(winnieState(total, complete)).toBe(state);
  });
});
