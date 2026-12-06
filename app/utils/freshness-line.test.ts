import type { FreshnessLook } from "./freshness-line";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { freshnessAfter, freshnessLine, freshnessLoading } from "./freshness-line";

const en = translatorFor("en");
const de = translatorFor("de");

const S = 1000;

describe("the freshness line", () => {
  it.each([
    [0, "fresh", "Updated just now"],
    [9.9 * S, "fresh", "Updated just now"],
    [10 * S, "ageing", "Updated 10s ago"],
    [12.4 * S, "ageing", "Updated 12s ago"],
    [29.9 * S, "ageing", "Updated 29s ago"],
    [30 * S, "stale", "Updated 30s ago"],
    [47 * S, "stale", "Updated 47s ago"],
    [59.9 * S, "stale", "Updated 59s ago"],
    [60 * S, "stale", "Updated 1m ago"],
    [151 * S, "stale", "Updated 2m ago"],
  ] as const)("after %i ms reads %s, \"%s\"", (ageMs, tone, text) => {
    expect(freshnessLine(en, ageMs, "live")).toMatchObject({ tone, text });
  });

  it("reads just now for an answer the clock has not reached yet", () => {
    expect(freshnessLine(en, -800, "live")).toMatchObject({ tone: "fresh", text: "Updated just now" });
  });

  it("tells the fresh and the stale line apart in its second line too", () => {
    expect(freshnessLine(en, 3 * S, "live").detail).toBe("This page refreshes itself. No need to reload.");
    expect(freshnessLine(en, 12 * S, "live").detail).toBe("This page refreshes itself. No need to reload.");
    expect(freshnessLine(en, 47 * S, "live").detail).toBe("Waiting for the next update. Timers keep counting.");
  });

  it("reads Reconnecting while Reconnecting, whatever the age", () => {
    expect(freshnessLine(en, 2 * S, "reconnecting")).toMatchObject({ tone: "reconnecting", text: "Reconnecting…" });
    expect(freshnessLine(en, 95 * S, "reconnecting")).toMatchObject({
      tone: "reconnecting",
      text: "Reconnecting…",
      detail: "Last update 1:35 ago. Timers keep counting from there.",
    });
  });
});

describe("the line on return to a hidden tab", () => {
  const shownAtHide: FreshnessLook = freshnessLine(en, 4 * S, "live");

  it("holds what it showed while the catch-up poll is on its way", () => {
    expect(freshnessAfter(en, shownAtHide, { ageMs: 64 * S, connection: "live", catchingUp: true })).toEqual(shownAtHide);
  });

  it("follows the age again once the catch-up poll has answered or failed", () => {
    expect(freshnessAfter(en, shownAtHide, { ageMs: 0, connection: "live", catchingUp: false }))
      .toMatchObject({ tone: "fresh", text: "Updated just now" });
    expect(freshnessAfter(en, shownAtHide, { ageMs: 66 * S, connection: "live", catchingUp: false }))
      .toMatchObject({ tone: "stale", text: "Updated 1m ago" });
  });

  it("shows the age when there is nothing shown yet to hold", () => {
    expect(freshnessAfter(en, undefined, { ageMs: 12 * S, connection: "live", catchingUp: true }))
      .toMatchObject({ tone: "ageing", text: "Updated 12s ago" });
  });
});

// While Back live's banner shows (#441, B03; SharedView.dc.html's `back` state) the line reads Back live in Matcha, and
// says it is catching up only when something changed while the page was away.
describe("the line at Back live", () => {
  it("reads Back live and catches the Viewer up when something changed meanwhile", () => {
    expect(freshnessAfter(en, undefined, {
      ageMs: 0,
      connection: "live",
      catchingUp: false,
      backLive: { missed: true },
    }))
      .toEqual({ tone: "fresh", text: "Back live", detail: "Catching you up on what you missed." });
  });

  it("reads Back live without the catch-up when nothing changed meanwhile", () => {
    expect(freshnessAfter(en, undefined, {
      ageMs: 0,
      connection: "live",
      catchingUp: false,
      backLive: { missed: false },
    }))
      .toEqual({ tone: "fresh", text: "Back live", detail: "This page refreshes itself. No need to reload." });
  });
});

// While the page is in the browser without data (#445, frame 17a; SharedView.dc.html's `loading` state) the line is
// a spinner that says it is fetching. It names no Owner: the prototype's "from kittyspeedruns" is left out (#184).
describe("the line while Loading", () => {
  it("reads Loading… and that it is fetching the latest", () => {
    expect(freshnessLoading(en, "live")).toEqual({ tone: "loading", text: "Loading…", detail: "Fetching the latest." });
  });

  it("reads Reconnecting… with no age while the first snapshot cannot be fetched", () => {
    expect(freshnessLoading(en, "reconnecting")).toEqual({ tone: "reconnecting", text: "Reconnecting…", detail: "Fetching the latest." });
  });
});

// The Viewer's language, never the Owner's (#544): the same lines in German, with the German units.
describe("the line in German", () => {
  it.each([
    [3 * S, "Gerade aktualisiert"],
    [12.4 * S, "Vor 12 s aktualisiert"],
    [151 * S, "Vor 2 Min. aktualisiert"],
  ] as const)("after %i ms reads \"%s\"", (ageMs, text) => {
    expect(freshnessLine(de, ageMs, "live").text).toBe(text);
  });

  it("says the details, Reconnecting, Back live and Loading in German", () => {
    expect(freshnessLine(de, 3 * S, "live").detail).toBe("Die Seite aktualisiert sich selbst. Kein Neuladen nötig.");
    expect(freshnessLine(de, 47 * S, "live").detail).toBe("Warte aufs nächste Update. Die Timer zählen weiter.");
    expect(freshnessLine(de, 95 * S, "reconnecting")).toMatchObject({
      text: "Verbinde neu…",
      detail: "Letztes Update vor 1:35. Die Timer zählen von da aus weiter.",
    });
    expect(freshnessAfter(de, undefined, {
      ageMs: 0,
      connection: "live",
      catchingUp: false,
      backLive: { missed: true },
    }))
      .toMatchObject({ text: "Wieder live", detail: "Hier kommt, was du verpasst hast." });
    expect(freshnessLoading(de, "live")).toMatchObject({ text: "Lädt…", detail: "Holt den neuesten Stand." });
  });
});
