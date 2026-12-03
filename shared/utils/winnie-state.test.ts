import type { ChallengeStatus } from "../constants";
import type { StateWinnie } from "./winnie-state";
import { describe, expect, it } from "vitest";
import { winnieState } from "./winnie-state";

const HOUR = 3600;
const NOW = Date.parse("2026-12-02T20:00:00Z");

// A Winnie whose Total Timer is running (since a minute ago), paused, or never ran, with Challenges of these statuses
function winnie(total: "running" | "paused" | "never", statuses: ChallengeStatus[]): StateWinnie {
  return {
    totalAccumulatedSeconds: total === "never"
      ? 0
      : HOUR,
    totalRunningSince: total === "running"
      ? new Date(NOW - 60 * 1000)
      : null,
    challenges: statuses.map(status => ({ status })),
  };
}

describe("winnieState", () => {
  it.each([
    [
      "Not started",
      winnie("never", ["todo"]),
      "not-started",
    ],
    [
      "Running",
      winnie("running", ["todo"]),
      "running",
    ],
    [
      "Paused",
      winnie("paused", ["todo"]),
      "paused",
    ],
    [
      "Complete over Running",
      winnie("running", ["won"]),
      "complete",
    ],
    [
      "Complete over Paused",
      winnie("paused", ["won"]),
      "complete",
    ],
    [
      "Not started without Challenges",
      winnie("never", []),
      "not-started",
    ],
  ])("is %s", (_, subject, state) => {
    expect(winnieState(subject)).toBe(state);
  });
});
