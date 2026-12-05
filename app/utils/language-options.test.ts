import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../../shared/constants";
import { LANGUAGE_OPTIONS } from "./language-options";

describe("lANGUAGE_OPTIONS", () => {
  it("names each language in itself, English first", () => {
    expect(LANGUAGE_OPTIONS).toEqual([
      { value: "en", name: "English" },
      { value: "de", name: "Deutsch" },
    ]);
  });

  it("offers every language Winnies speaks", () => {
    expect(LANGUAGE_OPTIONS.map(option => option.value).sort()).toEqual([...LANGUAGES].sort());
  });
});
