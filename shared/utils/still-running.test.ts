import { describe, expect, it } from "vitest";
import { aloneSinceAfter, asksStillRunning } from "./still-running";

// Still running? (#622, spec #603): when the Workspace asks, and since when a Total Timer runs alone.

const NOW = Date.parse("2026-12-08T20:00:00.000Z");
const MINUTE = 60_000;

/**
 * A moment before `NOW`, as the payload carries it.
 * @param minutes how long before
 * @returns the ISO string
 */
function ago(minutes: number): string {
  return new Date(NOW - minutes * MINUTE).toISOString();
}

describe("asking Still running?", () => {
  it("asks once the Total Timer has run alone for 30 minutes", () => {
    const winnie = {
      totalRunningSince: ago(90),
      totalAloneSince: ago(30),
      keepRunningUntil: null,
      challenges: [],
    };

    expect(asksStillRunning(winnie, NOW)).toBe(true);
    expect(asksStillRunning(winnie, NOW - 1)).toBe(false);
  });

  it("does not ask while a Challenge Timer runs, which leaves no alone-since moment", () => {
    expect(asksStillRunning({
      totalRunningSince: ago(90),
      totalAloneSince: null,
      keepRunningUntil: null,
      challenges: [],
    }, NOW)).toBe(false);
  });

  it("does not ask while a Challenge Timer runs, even with a stale alone-since moment", () => {
    // A deployment from before the moments started a Challenge Timer without clearing the moment (#622)
    expect(asksStillRunning({
      totalRunningSince: ago(90),
      totalAloneSince: ago(45),
      keepRunningUntil: null,
      challenges: [
        { runningSince: null },
        {
          runningSince: ago(40),
        },
      ],
    }, NOW)).toBe(false);
  });

  it("does not ask a Winnie whose Total Timer stands", () => {
    expect(asksStillRunning({
      totalRunningSince: null,
      totalAloneSince: null,
      keepRunningUntil: null,
      challenges: [],
    }, NOW)).toBe(false);
    // A stopped Total Timer never asks, whatever a stale payload still carries
    expect(asksStillRunning({
      totalRunningSince: null,
      totalAloneSince: ago(45),
      keepRunningUntil: null,
      challenges: [],
    }, NOW)).toBe(false);
  });

  it("does not ask while Keep running holds, and asks again once the hold is over", () => {
    const held = {
      totalRunningSince: ago(90),
      totalAloneSince: ago(45),
      keepRunningUntil: new Date(NOW + 15 * MINUTE).toISOString(),
      challenges: [],
    };

    expect(asksStillRunning(held, NOW)).toBe(false);
    expect(asksStillRunning(held, NOW + 15 * MINUTE - 1)).toBe(false);
    expect(asksStillRunning(held, NOW + 15 * MINUTE)).toBe(true);
  });

  it("reads the moments as dates too, as the server holds them", () => {
    const winnie = {
      totalRunningSince: new Date(NOW - 90 * MINUTE),
      totalAloneSince: new Date(NOW - 31 * MINUTE),
      keepRunningUntil: null,
      challenges: [],
    };

    expect(asksStillRunning(winnie, NOW)).toBe(true);
  });
});

describe("the alone-since moment after a change", () => {
  const NOW_ISO = new Date(NOW).toISOString();

  it("is the moment the Total Timer starts with no Challenge Timer running", () => {
    const winnie = {
      totalRunningSince: NOW_ISO,
      totalAloneSince: null,
      challenges: [
        { runningSince: null },
      ],
    };

    expect(aloneSinceAfter(winnie, NOW)).toBe(NOW_ISO);
  });

  it("is the moment the last running Challenge Timer stops while the Total Timer runs", () => {
    const winnie = {
      totalRunningSince: ago(60),
      totalAloneSince: null,
      challenges: [
        { runningSince: null },
        { runningSince: null },
      ],
    };

    expect(aloneSinceAfter(winnie, NOW)).toBe(NOW_ISO);
  });

  it("stays the moment it was while the Total Timer goes on alone", () => {
    const winnie = {
      totalRunningSince: ago(60),
      totalAloneSince: ago(20),
      challenges: [
        { runningSince: null },
      ],
    };

    expect(aloneSinceAfter(winnie, NOW)).toBe(ago(20));
  });

  it("is none while another Challenge Timer still runs", () => {
    const winnie = {
      totalRunningSince: ago(60),
      totalAloneSince: null,
      challenges: [
        { runningSince: null },
        {
          runningSince: ago(5),
        },
      ],
    };

    expect(aloneSinceAfter(winnie, NOW)).toBeNull();
  });

  it("is cleared when a Challenge Timer starts", () => {
    const winnie = {
      totalRunningSince: ago(60),
      totalAloneSince: ago(20),
      challenges: [
        { runningSince: NOW_ISO },
      ],
    };

    expect(aloneSinceAfter(winnie, NOW)).toBeNull();
  });

  it("is cleared when the Total Timer stops", () => {
    const winnie = {
      totalRunningSince: null,
      totalAloneSince: ago(20),
      challenges: [
        { runningSince: null },
      ],
    };

    expect(aloneSinceAfter(winnie, NOW)).toBeNull();
  });

  it("is the start of a Total Timer that runs on a Winnie without Challenges", () => {
    expect(aloneSinceAfter({ totalRunningSince: NOW_ISO, totalAloneSince: null, challenges: [] }, NOW)).toBe(NOW_ISO);
  });
});
