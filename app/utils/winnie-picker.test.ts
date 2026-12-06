import type { PickerWinnie } from "./winnie-picker";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { pickerLine, pickerMeta } from "./winnie-picker";

const CREATED = "2026-11-08T12:00:00.000Z";
const PLAYED = "2026-11-11T12:00:00.000Z";
const NOW = new Date("2026-12-05T12:00:00.000Z");

function winnie(fields: Partial<PickerWinnie> = {}): PickerWinnie {
  return {
    createdAt: CREATED,
    lastPlayedAt: null,
    totalRunningSince: null,
    ...fields,
  };
}

// Which line a Winnie has in the picker, and of which day (#569, spec #564): "created" until its Total Timer has run,
// then "played" with the day it was Last played.
describe("pickerLine", () => {
  it("reads created with the creation date for a Not started Winnie", () => {
    expect(pickerLine(winnie(), NOW)).toEqual({
      line: "created",
      date: new Date(CREATED),
    });
  });

  it("reads played with now for a Running Winnie, whenever it was started", () => {
    expect(pickerLine(winnie({ lastPlayedAt: PLAYED, totalRunningSince: PLAYED }), NOW)).toEqual({ line: "played", date: NOW });
  });

  it("reads played with the day it was paused for a Paused Winnie", () => {
    expect(pickerLine(winnie({ lastPlayedAt: PLAYED }), NOW)).toEqual({
      line: "played",
      date: new Date(PLAYED),
    });
  });

  it("reads played with the day it became Complete for a Complete Winnie", () => {
    // Complete stops the Total Timer, so the picker's Winnie is a stopped one with a Last played
    const completed = "2026-11-20T21:30:00.000Z";
    expect(pickerLine(winnie({ lastPlayedAt: completed }), NOW)).toEqual({
      line: "played",
      date: new Date(completed),
    });
  });

  it("reads played with today's date for a Winnie paused earlier today", () => {
    const earlier = "2026-12-05T08:00:00.000Z";
    expect(pickerLine(winnie({ lastPlayedAt: earlier }), NOW)).toEqual({
      line: "played",
      date: new Date(earlier),
    });
  });

  it("reads created for a Copy, which has no Last played", () => {
    expect(pickerLine(winnie({ createdAt: PLAYED }), NOW)).toEqual({
      line: "created",
      date: new Date(PLAYED),
    });
  });
});

// The line as the picker writes it: the word and the date follow the language (spec #483), the day the reader's time zone.
describe("pickerMeta", () => {
  const en = translatorFor("en");
  const de = translatorFor("de");

  it("reads created and the creation date in English and in German", () => {
    expect(pickerMeta(en, "en", winnie(), NOW, "UTC")).toBe("created 08/11/26");
    expect(pickerMeta(de, "de", winnie(), NOW, "UTC")).toBe("erstellt 08.11.26");
  });

  it("reads played and the earlier day it was Last played in English and in German", () => {
    expect(pickerMeta(en, "en", winnie({ lastPlayedAt: PLAYED }), NOW, "UTC")).toBe("played 11/11/26");
    expect(pickerMeta(de, "de", winnie({ lastPlayedAt: PLAYED }), NOW, "UTC")).toBe("gespielt 11.11.26");
  });

  it("reads played and today for a Running Winnie", () => {
    const running = winnie({ lastPlayedAt: PLAYED, totalRunningSince: PLAYED });
    expect(pickerMeta(en, "en", running, NOW, "UTC")).toBe("played 05/12/26");
    expect(pickerMeta(de, "de", running, NOW, "UTC")).toBe("gespielt 05.12.26");
  });

  it("moves a Running Winnie's date on across midnight, and leaves a Paused one's on the day it stopped", () => {
    const beforeMidnight = new Date("2026-12-05T23:59:00.000Z");
    const afterMidnight = new Date("2026-12-06T00:01:00.000Z");
    const startedAt = "2026-12-05T23:00:00.000Z";
    const running = winnie({ lastPlayedAt: startedAt, totalRunningSince: startedAt });
    const paused = winnie({ lastPlayedAt: "2026-12-05T23:30:00.000Z" });

    expect(pickerMeta(en, "en", running, beforeMidnight, "UTC")).toBe("played 05/12/26");
    expect(pickerMeta(en, "en", running, afterMidnight, "UTC")).toBe("played 06/12/26");
    expect(pickerMeta(en, "en", paused, afterMidnight, "UTC")).toBe("played 05/12/26");
  });

  it("writes the day of the reader's time zone, for created and for played", () => {
    // 23:30 UTC on the 5th is the 6th in Berlin and still the 5th in New York
    const late = "2026-12-05T23:30:00.000Z";

    expect(pickerMeta(de, "de", winnie({ createdAt: late }), NOW, "Europe/Berlin")).toBe("erstellt 06.12.26");
    expect(pickerMeta(de, "de", winnie({ lastPlayedAt: late }), NOW, "Europe/Berlin")).toBe("gespielt 06.12.26");
    expect(pickerMeta(en, "en", winnie({ lastPlayedAt: late }), NOW, "America/New_York")).toBe("played 05/12/26");
    expect(pickerMeta(en, "en", winnie({ lastPlayedAt: late, totalRunningSince: late }), new Date("2026-12-06T02:00:00.000Z"), "America/New_York"))
      .toBe("played 05/12/26");
  });
});
