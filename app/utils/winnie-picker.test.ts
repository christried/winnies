import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { createdMeta } from "./winnie-picker";

// A Winnie's line in the picker (#395, spec #384): "created" and the date, which follows the language (spec #483).
describe("createdMeta", () => {
  const noon = "2026-12-05T12:00:00.000Z";

  it("reads day, month and year in English", () => {
    expect(createdMeta(translatorFor("en"), "en", noon)).toBe("created 05/12/26");
  });

  it("reads German with dots", () => {
    expect(createdMeta(translatorFor("de"), "de", noon)).toBe("erstellt 05.12.26");
  });
});
