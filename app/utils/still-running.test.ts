import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { stillRunningHint, stillRunningSince } from "./still-running";

// Still running? (#622): the question says since when only the Total Timer has run, in the reader's language and time.

const en = translatorFor("en");
const de = translatorFor("de");
const NOW = Date.parse("2026-12-08T20:40:00.000Z");

describe("since when only the Total Timer has run", () => {
  it("is a time of day when that was today", () => {
    expect(stillRunningSince(en, "en", "2026-12-08T20:05:12.000Z", NOW, "UTC"))
      .toBe("Only the Total Timer has been running since 8:05 pm. No Challenge Timer is.");
    expect(stillRunningSince(de, "de", "2026-12-08T20:05:12.000Z", NOW, "UTC"))
      .toBe("Seit 20:05 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
  });

  it("names the day too when that was another day", () => {
    expect(stillRunningSince(en, "en", "2026-12-06T09:30:00.000Z", NOW, "UTC"))
      .toBe("Only the Total Timer has been running since 06/12, 9:30 am. No Challenge Timer is.");
    expect(stillRunningSince(de, "de", "2026-12-06T09:30:00.000Z", NOW, "UTC"))
      .toBe("Seit dem 06.12., 09:30 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
  });

  it("reads the day and the time in the reader's time zone", () => {
    // 23:30 UTC on the 7th is 00:30 on the 8th in Berlin: today there, with the clock's time there
    expect(stillRunningSince(de, "de", "2026-12-07T23:30:00.000Z", NOW, "Europe/Berlin"))
      .toBe("Seit 00:30 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
    // 20:40 UTC is 15:40 in New York, and 03:10 UTC that day was the evening before there
    expect(stillRunningSince(en, "en", "2026-12-08T03:10:00.000Z", NOW, "America/New_York"))
      .toBe("Only the Total Timer has been running since 07/12, 10:10 pm. No Challenge Timer is.");
  });
});

describe("what pausing goes back to", () => {
  it("is the clock time when the moment was today", () => {
    expect(stillRunningHint(en, "en", "2026-12-08T20:05:12.000Z", NOW, "UTC"))
      .toBe("Pause stops the Winnie as of 8:05 pm, so the time since doesn’t count.");
    expect(stillRunningHint(de, "de", "2026-12-08T20:05:12.000Z", NOW, "UTC"))
      .toBe("Pausieren stoppt die Winnie ab 20:05 Uhr, die Zeit seitdem zählt dann nicht.");
  });

  it("names the date too when the moment was another day", () => {
    expect(stillRunningHint(en, "en", "2026-12-06T09:30:00.000Z", NOW, "UTC"))
      .toBe("Pause stops the Winnie as of 06/12, 9:30 am, so the time since doesn’t count.");
    expect(stillRunningHint(de, "de", "2026-12-06T23:40:00.000Z", NOW, "UTC"))
      .toBe("Pausieren stoppt die Winnie ab dem 06.12., 23:40 Uhr, die Zeit seitdem zählt dann nicht.");
  });

  it("writes the clock the language's way: 12-hour with am and pm in English, 24-hour in German", () => {
    expect(stillRunningHint(en, "en", "2026-12-08T00:05:00.000Z", NOW, "UTC"))
      .toBe("Pause stops the Winnie as of 12:05 am, so the time since doesn’t count.");
    expect(stillRunningHint(en, "en", "2026-12-08T12:00:00.000Z", NOW, "UTC"))
      .toBe("Pause stops the Winnie as of 12:00 pm, so the time since doesn’t count.");
    expect(stillRunningHint(de, "de", "2026-12-08T00:05:00.000Z", NOW, "UTC"))
      .toBe("Pausieren stoppt die Winnie ab 00:05 Uhr, die Zeit seitdem zählt dann nicht.");
  });

  it("writes the other day without the year, day first in both languages", () => {
    expect(stillRunningHint(en, "en", "2026-12-13T23:40:00.000Z", Date.parse("2026-12-14T08:00:00.000Z"), "UTC"))
      .toBe("Pause stops the Winnie as of 13/12, 11:40 pm, so the time since doesn’t count.");
    expect(stillRunningHint(de, "de", "2026-12-13T23:40:00.000Z", Date.parse("2026-12-14T08:00:00.000Z"), "UTC"))
      .toBe("Pausieren stoppt die Winnie ab dem 13.12., 23:40 Uhr, die Zeit seitdem zählt dann nicht.");
  });

  it("reads the day and the time in the reader's time zone", () => {
    expect(stillRunningHint(de, "de", "2026-12-07T23:30:00.000Z", NOW, "Europe/Berlin"))
      .toBe("Pausieren stoppt die Winnie ab 00:30 Uhr, die Zeit seitdem zählt dann nicht.");
  });
});
