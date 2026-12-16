import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { MATERIAL_ICON_NAMES } from "./material-icons";
import * as statePill from "./state-pill";
import { STATE_PILL_VARIANTS, STATE_PILLS } from "./state-pill";

// The icon and the word are the handoff's (03-components.md `state-pill`, 06-copy.md section B, 07-accessibility.md
// § Non-colour cues). The literals below are written out, not read from the table, so the test can disagree with it.
describe("state pill table", () => {
  // The Overlay's offline chip draws a pill (#499), Given up does wherever a Given up Winnie is summed up (spec #165),
  // and a Winnie card on the Profile on a phone draws one for each Winnie state (#675, `phone-part2.md` `winnie-card`).
  it("has the offline variant and one for each Winnie state", () => {
    expect([...STATE_PILL_VARIANTS]).toEqual([
      "offline",
      "not-started",
      "running",
      "paused",
      "given-up",
      "complete",
    ]);
  });

  it("offline has the icon cloud_off and the word Offline, in English and in German (#545)", () => {
    expect(STATE_PILLS.offline.icon).toBe("cloud_off");
    expect(translatorFor("en")(STATE_PILLS.offline.word)).toBe("Offline");
    expect(translatorFor("de")(STATE_PILLS.offline.word)).toBe("Offline");
  });

  it("given up has the icon flag and the word Given up, Aufgegeben in German (spec #165, 06-copy.md F4)", () => {
    expect(STATE_PILLS["given-up"].icon).toBe("flag");
    expect(translatorFor("en")(STATE_PILLS["given-up"].word)).toBe("Given up");
    expect(translatorFor("de")(STATE_PILLS["given-up"].word)).toBe("Aufgegeben");
  });

  // Frame 21a-phone: Running with `timer`, Paused with `pause`, Not started with `radio_button_unchecked`, Complete
  // with `emoji_events`; the words are the Profile's, in German too.
  it.each([
    ["running", "timer", "Running", "Läuft"],
    [
      "paused",
      "pause",
      "Paused",
      "Pausiert",
    ],
    [
      "not-started",
      "radio_button_unchecked",
      "Not started",
      "Nicht gestartet",
    ],
    [
      "complete",
      "emoji_events",
      "Complete",
      "Fertig",
    ],
  ] as const)("%s has the icon %s and the word %s, %s in German (#675)", (variant, icon, en, de) => {
    expect(STATE_PILLS[variant].icon).toBe(icon);
    expect(translatorFor("en")(STATE_PILLS[variant].word)).toBe(en);
    expect(translatorFor("de")(STATE_PILLS[variant].word)).toBe(de);
  });

  it("only uses icons that ship", () => {
    for (const variant of STATE_PILL_VARIANTS)
      expect(MATERIAL_ICON_NAMES).toContain(STATE_PILLS[variant].icon);
  });

  // The summaries draw no Winnie state pill any more (#499).
  it("has no summary pill", () => {
    expect(statePill).not.toHaveProperty("winniePill");
  });
});

// One table of a state's colours (spec #653's review): the pills, and the Shared View rows' status chips, which add Won.
describe("state tones", () => {
  it("colour every pill and every status chip; a state's, in Minimal with a 1px line", () => {
    expect(statePill.STATE_TONES.offline).toBe("bg-offline-surface text-offline-text");
    for (const tone of [
      ...STATE_PILL_VARIANTS.filter(v => v !== "offline"),
      "won",
    ] as const)
      expect(statePill.STATE_TONES[tone], tone).toMatch(/minimal:shadow-\[inset_0_0_0_1px_var\(--color-[\w-]+\)\]/);
  });
});
