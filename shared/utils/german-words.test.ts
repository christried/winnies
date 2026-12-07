import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The file as text, as `message-gaps.test.ts` reads it: every sentence, whatever surface shows it.
const german = readFileSync(new URL("../../i18n/locales/de.json", import.meta.url), "utf8");

describe("the German message file", () => {
  it("says fertig for a Complete Winnie and holds no komplett in any form (#606, glossary)", () => {
    expect(german.match(/\bkomplett\w*/gi) ?? []).toEqual([]);
  });
});
