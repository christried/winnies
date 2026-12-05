import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { reconnectBanner } from "./reconnect-banner";

const en = translatorFor("en");
const de = translatorFor("de");

const S = 1000;
const LAST_GOOD = 1_000_000;

// The Shared View's banner over its header (#441, B02 and B03, frame 17e; 03-components.md `reconnect-banner`).
describe("the reconnect banner", () => {
  it("says Reconnecting with the time since the last update, and offers Retry now", () => {
    expect(reconnectBanner(en, "reconnecting", LAST_GOOD, LAST_GOOD + 12 * S)).toEqual({
      tone: "reconnecting",
      icon: "progress_activity",
      text: "Reconnecting…",
      detail: "Last update 0:12 ago",
      retry: true,
    });
  });

  it("counts the last update in minutes and seconds", () => {
    expect(reconnectBanner(en, "reconnecting", LAST_GOOD, LAST_GOOD + 95.6 * S).detail).toBe("Last update 1:35 ago");
  });

  it("says Reconnecting with no time when the page has no snapshot yet", () => {
    expect(reconnectBanner(en, "reconnecting", null, LAST_GOOD + 12 * S)).toEqual({
      tone: "reconnecting",
      icon: "progress_activity",
      text: "Reconnecting…",
      detail: null,
      retry: true,
    });
  });

  it("turns Matcha Back live, with no time and no Retry now", () => {
    expect(reconnectBanner(en, "back-live", LAST_GOOD, LAST_GOOD + 2 * S)).toEqual({
      tone: "back-live",
      icon: "check_circle",
      text: "Back live",
      detail: null,
      retry: false,
    });
  });

  it("says it in German", () => {
    expect(reconnectBanner(de, "reconnecting", LAST_GOOD, LAST_GOOD + 95.6 * S)).toMatchObject({
      text: "Verbinde neu…",
      detail: "Letztes Update vor 1:35",
    });
    expect(reconnectBanner(de, "back-live", LAST_GOOD, LAST_GOOD).text).toBe("Wieder live");
  });
});
