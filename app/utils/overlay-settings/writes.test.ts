import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { savedAfterWrite, shownAfterFailedWrite } from "./writes";

const SAVED = { ...OVERLAY_SETTINGS_DEFAULTS };

describe("a write that landed", () => {
  it("saves its own fields as the server answered them", () => {
    const answer = { ...SAVED, perPage: 3 };
    expect(savedAfterWrite(SAVED, answer, { perPage: 3 })).toEqual({ ...SAVED, perPage: 3 });
  });

  it("leaves the other fields as they were saved, whatever the answer says of them", () => {
    // The answer of an earlier write, which knows nothing of a later one still on its way.
    const saved = { ...SAVED, pageSeconds: 20 };
    const answer = { ...SAVED, perPage: 3 };
    expect(savedAfterWrite(saved, answer, { perPage: 3 })).toEqual({ ...SAVED, perPage: 3, pageSeconds: 20 });
  });
});

describe("a write that failed", () => {
  it("puts its fields back to the saved ones", () => {
    const shown = { ...SAVED, perPage: 3, won: "hidden" as const };
    expect(shownAfterFailedWrite(shown, SAVED, { perPage: 3, won: "hidden" })).toEqual(SAVED);
  });

  it("keeps a later change of one of its fields, and every other field", () => {
    const shown = { ...SAVED, perPage: 7, pageSeconds: 20 };
    expect(shownAfterFailedWrite(shown, SAVED, { perPage: 4 })).toEqual(shown);
  });
});
