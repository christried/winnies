import type { ProfileOrderWinnie, ProfileWinnie } from "./profile-winnies";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { profileDates, profileOrder, profileWinnieState } from "./profile-winnies";

const NOW = new Date("2026-12-05T12:00:00.000Z");

function winnie(id: string, fields: Partial<ProfileOrderWinnie> = {}): ProfileOrderWinnie & { id: string } {
  return {
    id,
    createdAt: "2026-11-01T12:00:00.000Z",
    lastPlayedAt: null,
    totalRunningSince: null,
    ...fields,
  };
}

const ids = (winnies: { id: string }[]) => winnies.map(w => w.id);

// The Profile's order (#612, spec #602 story 50): Last played, newest first, then the never-played ones, newest created
// first.
describe("profileOrder", () => {
  it("puts the most recently played first", () => {
    const sorted = profileOrder([
      winnie("older", { lastPlayedAt: "2026-11-10T12:00:00.000Z" }),
      winnie("newer", { lastPlayedAt: "2026-11-20T12:00:00.000Z" }),
      winnie("middle", { lastPlayedAt: "2026-11-15T12:00:00.000Z" }),
    ]);
    expect(ids(sorted)).toEqual(["newer", "middle", "older"]);
  });

  it("puts the never-played ones after every played one, newest created first", () => {
    const sorted = profileOrder([
      winnie("new, never played", { createdAt: "2026-12-04T12:00:00.000Z" }),
      winnie("played long ago", { createdAt: "2026-01-01T12:00:00.000Z", lastPlayedAt: "2026-01-02T12:00:00.000Z" }),
      winnie("old, never played", { createdAt: "2026-10-01T12:00:00.000Z" }),
    ]);
    expect(ids(sorted)).toEqual(["played long ago", "new, never played", "old, never played"]);
  });

  it("counts a Running Winnie as played now, before one paused after it was started", () => {
    const sorted = profileOrder([
      winnie("paused later", { lastPlayedAt: "2026-12-05T11:00:00.000Z" }),
      winnie("running", { lastPlayedAt: "2026-12-05T09:00:00.000Z", totalRunningSince: "2026-12-05T09:00:00.000Z" }),
    ]);
    expect(ids(sorted)).toEqual(["running", "paused later"]);
  });

  it("orders two Running Winnies by when they were last started", () => {
    const sorted = profileOrder([
      winnie("started first", { lastPlayedAt: "2026-12-05T09:00:00.000Z", totalRunningSince: "2026-12-05T09:00:00.000Z" }),
      winnie("started last", { lastPlayedAt: "2026-12-05T10:00:00.000Z", totalRunningSince: "2026-12-05T10:00:00.000Z" }),
    ]);
    expect(ids(sorted)).toEqual(["started last", "started first"]);
  });

  it("leaves the list it was given as it was", () => {
    const given = [
      winnie("a", { createdAt: "2026-10-01T12:00:00.000Z" }),
      winnie("b", { createdAt: "2026-11-01T12:00:00.000Z" }),
    ];
    profileOrder(given);
    expect(ids(given)).toEqual(["a", "b"]);
  });

  it("keeps an empty list empty", () => {
    expect(profileOrder([])).toEqual([]);
  });
});

// The two dates a Winnie shows on the Profile, in the reader's language (#612).
describe("profileDates", () => {
  it("says when it was created and that it was never played", () => {
    const dates = profileDates(translatorFor("en"), "en", winnie("w", { createdAt: "2026-11-08T12:00:00.000Z" }), NOW, "UTC");
    expect(dates).toEqual({ created: "Created 08/11/26", played: "Never played" });
  });

  it("says the day it was Last played", () => {
    const dates = profileDates(translatorFor("en"), "en", winnie("w", { lastPlayedAt: "2026-11-11T12:00:00.000Z" }), NOW, "UTC");
    expect(dates.played).toBe("Last played 11/11/26");
  });

  it("says today for a Running Winnie, whenever it was started", () => {
    const started = "2026-11-11T12:00:00.000Z";
    const dates = profileDates(translatorFor("en"), "en", winnie("w", { lastPlayedAt: started, totalRunningSince: started }), NOW, "UTC");
    expect(dates.played).toBe("Last played 05/12/26");
  });

  it("speaks German", () => {
    const t = translatorFor("de");
    expect(profileDates(t, "de", winnie("w", { createdAt: "2026-11-08T12:00:00.000Z" }), NOW, "UTC"))
      .toEqual({ created: "Erstellt 08.11.26", played: "Noch nie gespielt" });
    expect(profileDates(t, "de", winnie("w", { lastPlayedAt: "2026-11-11T12:00:00.000Z" }), NOW, "UTC").played)
      .toBe("Zuletzt gespielt 11.11.26");
  });
});

// A listed Winnie's state, from its counts and its Total Timer (#612).
describe("profileWinnieState", () => {
  const listed = (fields: Partial<ProfileWinnie>): ProfileWinnie => ({
    id: "w",
    name: "W",
    createdAt: "2026-11-01T12:00:00.000Z",
    lastPlayedAt: null,
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
    givenUpAt: null,
    wonCount: 0,
    challengeCount: 2,
    ...fields,
  });

  it("is Not started before the Total Timer has run", () => {
    expect(profileWinnieState(listed({}))).toBe("not-started");
  });

  it("is Running while the Total Timer runs", () => {
    expect(profileWinnieState(listed({ totalRunningSince: "2026-12-05T11:00:00.000Z" }))).toBe("running");
  });

  it("is Paused once the Total Timer has run and stopped", () => {
    expect(profileWinnieState(listed({ totalAccumulatedSeconds: 61, wonCount: 1 }))).toBe("paused");
  });

  it("is Given up once given up (spec #165)", () => {
    expect(profileWinnieState(listed({ totalAccumulatedSeconds: 61, wonCount: 1, givenUpAt: "2026-12-05T11:00:00.000Z" }))).toBe("given-up");
  });

  it("is Complete when every Challenge is Won", () => {
    expect(profileWinnieState(listed({ totalAccumulatedSeconds: 61, wonCount: 2 }))).toBe("complete");
  });

  it("is never Complete without Challenges", () => {
    expect(profileWinnieState(listed({ challengeCount: 0 }))).toBe("not-started");
  });
});
