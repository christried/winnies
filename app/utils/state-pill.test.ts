import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { MATERIAL_ICON_NAMES } from "./material-icons";
import * as statePill from "./state-pill";
import { STATE_PILL_VARIANTS, STATE_PILLS } from "./state-pill";

// The icon and the word are the handoff's (03-components.md `state-pill`, 06-copy.md section B, 07-accessibility.md
// § Non-colour cues). The literals below are written out, not read from the table, so the test can disagree with it.
describe("state pill table", () => {
  // Only the Overlay's offline chip draws a pill (#499): the variants nothing draws are gone.
  it("has the offline variant only", () => {
    expect([...STATE_PILL_VARIANTS]).toEqual(["offline"]);
  });

  it("offline has the icon cloud_off and the word Offline, in English and in German (#545)", () => {
    expect(STATE_PILLS.offline.icon).toBe("cloud_off");
    expect(translatorFor("en")(STATE_PILLS.offline.word)).toBe("Offline");
    expect(translatorFor("de")(STATE_PILLS.offline.word)).toBe("Offline");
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
