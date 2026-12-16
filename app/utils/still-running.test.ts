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
      .toBe("Only the Total Timer has been running since 20:05. No Challenge Timer is.");
    expect(stillRunningSince(de, "de", "2026-12-08T20:05:12.000Z", NOW, "UTC"))
      .toBe("Seit 20:05 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
  });

  it("names the day too when that was another day", () => {
    expect(stillRunningSince(en, "en", "2026-12-06T09:30:00.000Z", NOW, "UTC"))
      .toBe("Only the Total Timer has been running since 06/12/26, 09:30. No Challenge Timer is.");
    expect(stillRunningSince(de, "de", "2026-12-06T09:30:00.000Z", NOW, "UTC"))
      .toBe("Seit dem 06.12.26, 09:30 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
  });

  it("reads the day and the time in the reader's time zone", () => {
    // 23:30 UTC on the 7th is 00:30 on the 8th in Berlin: today there, with the clock's time there
    expect(stillRunningSince(de, "de", "2026-12-07T23:30:00.000Z", NOW, "Europe/Berlin"))
      .toBe("Seit 00:30 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
    // 20:40 UTC is 15:40 in New York, and 03:10 UTC that day was the evening before there
    expect(stillRunningSince(en, "en", "2026-12-08T03:10:00.000Z", NOW, "America/New_York"))
      .toBe("Only the Total Timer has been running since 07/12/26, 22:10. No Challenge Timer is.");
  });
});

// What Pause goes back to: the same moment, said in the second sentence.
describe("the moment Pause goes back to", () => {
  it("is a time of day when that was today", () => {
    expect(stillRunningHint(en, "en", "2026-12-08T20:05:12.000Z", NOW, "UTC"))
      .toBe("Pause stops the Winnie as of 20:05, so the time since doesn’t count.");
    expect(stillRunningHint(de, "de", "2026-12-08T18:12:00.000Z", NOW, "UTC"))
      .toBe("Pausieren stoppt die Winnie ab 18:12 Uhr, die Zeit seitdem zählt dann nicht.");
  });

  it("names the day too when that was another day", () => {
    expect(stillRunningHint(en, "en", "2026-12-06T09:30:00.000Z", NOW, "UTC"))
      .toBe("Pause stops the Winnie as of 06/12/26, 09:30, so the time since doesn’t count.");
    expect(stillRunningHint(de, "de", "2026-12-06T23:40:00.000Z", NOW, "UTC"))
      .toBe("Pausieren stoppt die Winnie ab dem 06.12.26, 23:40 Uhr, die Zeit seitdem zählt dann nicht.");
  });

  it("reads the day and the time in the reader's time zone", () => {
    expect(stillRunningHint(de, "de", "2026-12-07T23:30:00.000Z", NOW, "Europe/Berlin"))
      .toBe("Pausieren stoppt die Winnie ab 00:30 Uhr, die Zeit seitdem zählt dann nicht.");
  });
});
