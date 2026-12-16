import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { ADMIN_STATE_WORDS, adminDateIso, adminDateLabel, adminGameModeLabel } from "./admin-winnies";

describe("the admin list's created date", () => {
  it("is day, month, year with slashes in English", () => {
    expect(adminDateLabel("2026-12-06T10:15:00.000Z", "en")).toBe("06/12/26");
  });

  it("is day, month, year with dots in German", () => {
    expect(adminDateLabel("2026-12-06T10:15:00.000Z", "de")).toBe("06.12.26");
  });

  it("is UTC's day, whatever the time zone of whoever renders it", () => {
    expect(adminDateLabel("2026-12-06T23:59:59.000Z", "en")).toBe("06/12/26");
    expect(adminDateLabel("2026-12-07T00:00:00.000Z", "en")).toBe("07/12/26");
    expect(adminDateIso("2026-12-06T23:59:59.000Z")).toBe("2026-12-06");
  });
});

describe("the admin list's Winnie states", () => {
  it("are the glossary's words in English", () => {
    const t = translatorFor("en");
    expect(Object.values(ADMIN_STATE_WORDS).map(key => t(key))).toEqual([
      "Not started",
      "Running",
      "Paused",
      "Given up",
      "Complete",
    ]);
  });

  it("are the glossary's words in German", () => {
    const t = translatorFor("de");
    expect(Object.values(ADMIN_STATE_WORDS).map(key => t(key))).toEqual([
      "Nicht gestartet",
      "Läuft",
      "Pausiert",
      "Aufgegeben",
      "Fertig",
    ]);
  });
});

describe("the admin panel's Game Mode", () => {
  it("names a Standard Winnie's mode, and a Gauntlet's with its Run, in English and German", () => {
    const en = translatorFor("en");
    const de = translatorFor("de");

    expect(adminGameModeLabel({ gameMode: "standard", runNumber: null }, en)).toBe("Standard");
    expect(adminGameModeLabel({ gameMode: "gauntlet", runNumber: 4 }, en)).toBe("Gauntlet · Run 4");
    expect(adminGameModeLabel({ gameMode: "standard", runNumber: null }, de)).toBe("Standard");
    expect(adminGameModeLabel({ gameMode: "gauntlet", runNumber: 4 }, de)).toBe("Gauntlet · Run 4");
  });
});
