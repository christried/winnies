import type { MoodChallenge, MoodWinnie } from "./mood";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { faceMood, FATIGUE_THRESHOLDS, fatigueStage, winniebertMood } from "./mood";

const MINUTE = 60;
const HOUR = 3600;
const NOW = Date.parse("2026-12-02T20:00:00Z");
const TOKEN_FILE = readFileSync(new URL("../../app/assets/css/winnies-tokens.css", import.meta.url), "utf8");

// A Challenge that started `secondsAgo` before NOW and banked `banked` seconds before that
function running(banked: number, secondsAgo: number): MoodChallenge {
  return {
    status: "todo",
    accumulatedSeconds: banked,
    runningSince: new Date(NOW - secondsAgo * 1000),
  };
}

// A Challenge that is not running and banked `banked` seconds
function stopped(banked: number, status: MoodChallenge["status"] = "todo"): MoodChallenge {
  return { status, accumulatedSeconds: banked, runningSince: null };
}

describe("fATIGUE_THRESHOLDS", () => {
  it("are the tokens --fatigue-threshold-1…5 of winnies-tokens.css, in seconds", () => {
    const declared = [
      ...TOKEN_FILE.matchAll(/--fatigue-threshold-(\d):\s*(\d+)s;/g),
    ]
      .map(([, , seconds]) => Number(seconds));

    expect(declared).toEqual([1200, 3600, 7200, 10800, 14400]);
    expect(FATIGUE_THRESHOLDS).toEqual(declared);
  });
});

describe("fatigueStage", () => {
  it.each([
    [0, "fired-up"],
    [20 * MINUTE - 1, "fired-up"],
    [20 * MINUTE, "locked-in"],
    [HOUR - 1, "locked-in"],
    [HOUR, "sweating"],
    [2 * HOUR - 1, "sweating"],
    [2 * HOUR, "fumes"],
    [3 * HOUR - 1, "fumes"],
    [3 * HOUR, "grumpy"],
    [4 * HOUR - 1, "grumpy"],
    [4 * HOUR, "fuming"],
    [40 * HOUR, "fuming"],
  ])("is at %i seconds %s", (seconds, stage) => {
    expect(fatigueStage(seconds)).toBe(stage);
  });
});

describe("faceMood", () => {
  it("is Ready for a Challenge never started, which is also what a reset timer leaves", () => {
    expect(faceMood(stopped(0), { state: "running", now: NOW })).toBe("ready");
  });

  it("is Snooze for a Challenge with time that is not running", () => {
    expect(faceMood(stopped(5 * HOUR), { state: "running", now: NOW })).toBe("snooze");
  });

  it("is Fired up for a Challenge started a moment ago", () => {
    expect(faceMood(running(0, 0), { state: "running", now: NOW })).toBe("fired-up");
  });

  it("reads the Fatigue stage off accumulated time, not time since the last start", () => {
    // restarted 10 seconds ago at 3:12
    expect(faceMood(running(3 * HOUR + 12 * MINUTE, 10), { state: "running", now: NOW })).toBe("grumpy");
  });

  it("counts the current run into the Fatigue stage", () => {
    expect(faceMood(running(50 * MINUTE, 10 * MINUTE), { state: "running", now: NOW })).toBe("sweating");
  });

  it.each([
    [0, "too-easy"],
    [HOUR - 1, "too-easy"],
    [HOUR, "won"],
    [3 * HOUR - 1, "won"],
    [3 * HOUR, "finally"],
    [30 * HOUR, "finally"],
  ])("is, once Won after %i seconds, %s", (seconds, mood) => {
    expect(faceMood(stopped(seconds, "won"), { state: "running", now: NOW })).toBe(mood);
  });

  it.each([
    [
      "never started",
      stopped(0),
    ],
    [
      "Snooze",
      stopped(HOUR),
    ],
    [
      "running",
      running(HOUR, 60),
    ],
    [
      "Won",
      stopped(2 * HOUR, "won"),
    ],
  ])("is Party for a %s Challenge while the Winnie is Complete", (_, challenge) => {
    expect(faceMood(challenge, { state: "complete", now: NOW })).toBe("party");
  });

  // Spec #763 (frame 32a): a Given up Winnie is Glum, every Face of it, whatever its Challenge was
  it.each([
    [
      "never started",
      stopped(0),
    ],
    [
      "stopped",
      stopped(HOUR),
    ],
    [
      "running",
      running(HOUR, 60),
    ],
    [
      "Won",
      stopped(2 * HOUR, "won"),
    ],
  ])("is Glum for a %s Challenge while the Winnie is Given up", (_, challenge) => {
    expect(faceMood(challenge, { state: "given-up", now: NOW })).toBe("glum");
  });

  it("is Snooze again for a stopped Challenge once the Winnie is picked up again, which leaves it Paused", () => {
    expect(faceMood(stopped(HOUR), { state: "paused", now: NOW })).toBe("snooze");
  });
});

describe("faceMood in a Gauntlet's Run (spec #698)", () => {
  /**
   * A Gauntlet's Challenge whose Run began when its timer had `runStart` seconds.
   * @param challenge the Challenge's status and timer
   * @param runStart its time when the Run began
   * @returns the Challenge as the Face reads it
   */
  function inRun(challenge: MoodChallenge, runStart: number): MoodChallenge {
    return { ...challenge, runStartSeconds: runStart };
  }

  it("is Ready while the Challenge has no time in the Run and does not run, whatever its total", () => {
    expect(faceMood(inRun(stopped(2 * HOUR, "active"), 2 * HOUR), { state: "running", now: NOW })).toBe("ready");
  });

  it("is Snooze once the Challenge has time in the Run and is paused", () => {
    expect(faceMood(inRun(stopped(2 * HOUR + 1, "active"), 2 * HOUR), { state: "paused", now: NOW })).toBe("snooze");
  });

  it("reads its Fatigue from the Run's time, not the total", () => {
    // 3 hours in total, 10 minutes of them in this Run: Fired up, not Grumpy
    expect(faceMood(inRun(running(2 * HOUR + 50 * MINUTE, 10 * MINUTE), 2 * HOUR + 50 * MINUTE), { state: "running", now: NOW })).toBe("fired-up");
    expect(faceMood(inRun(running(3 * HOUR, 30 * MINUTE), 0), { state: "running", now: NOW })).toBe("grumpy");
  });

  it("reads a Won Challenge's Mood from the Run's time", () => {
    // Won after 20 minutes in the Run, 4 hours in total: Too easy
    expect(faceMood(inRun(stopped(4 * HOUR, "won"), 4 * HOUR - 20 * MINUTE), { state: "running", now: NOW })).toBe("too-easy");
  });

  it("reads the whole timer without a Run's start, as a Standard Winnie's", () => {
    expect(faceMood(stopped(2 * HOUR, "active"), { state: "paused", now: NOW })).toBe("snooze");
  });
});

// A Winnie whose Total Timer is running (since a minute ago), paused, or never ran, with these Challenges, given up a
// minute ago or not
function winnie(total: "running" | "paused" | "never", challenges: MoodChallenge[], givenUp = false): MoodWinnie {
  return {
    givenUpAt: givenUp
      ? new Date(NOW - 60 * 1000)
      : null,
    totalAccumulatedSeconds: total === "never"
      ? 0
      : HOUR,
    totalRunningSince: total === "running"
      ? new Date(NOW - 60 * 1000)
      : null,
    challenges,
  };
}

describe("winniebertMood", () => {
  it("is Ready when the Winnie is Not started", () => {
    expect(winniebertMood(winnie("never", [
      stopped(0),
      stopped(0),
    ]), NOW)).toBe("ready");
  });

  it("is Fired up when the Winnie is Running with no Challenge running", () => {
    expect(winniebertMood(winnie("running", [
      stopped(5 * HOUR),
      stopped(0),
    ]), NOW)).toBe("fired-up");
  });

  it("is the Fatigue stage of the one running Challenge", () => {
    expect(winniebertMood(winnie("running", [
      running(HOUR, 60),
      stopped(5 * HOUR),
    ]), NOW)).toBe("sweating");
  });

  it("is the Fatigue stage of the running Challenge with the most accumulated time, not the latest start", () => {
    const longest = running(4 * HOUR, 5);
    const startedFirst = running(30 * MINUTE, 20 * MINUTE);

    expect(winniebertMood(winnie("running", [
      startedFirst,
      longest,
      running(0, 10),
    ]), NOW)).toBe("fuming");
  });

  it("is Snooze when the Winnie is Paused", () => {
    expect(winniebertMood(winnie("paused", [
      stopped(3 * HOUR),
      stopped(0),
    ]), NOW)).toBe("snooze");
  });

  it("is Glum when the Winnie is Given up, also with a Challenge that never started", () => {
    expect(winniebertMood(winnie("paused", [
      stopped(3 * HOUR),
      stopped(0),
    ], true), NOW)).toBe("glum");
  });

  it("is Glum when the Winnie is Given up with a Won Challenge", () => {
    expect(winniebertMood(winnie("paused", [
      stopped(3 * HOUR, "won"),
      stopped(HOUR),
    ], true), NOW)).toBe("glum");
  });

  it.each([
    ["Running", "running"],
    ["Paused", "paused"],
  ] as const)("is Party when the Winnie is Complete, its Total Timer %s", (_, total) => {
    expect(winniebertMood(winnie(total, [
      stopped(HOUR, "won"),
      stopped(0, "won"),
    ]), NOW)).toBe("party");
  });
});
