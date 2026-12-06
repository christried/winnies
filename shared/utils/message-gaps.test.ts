import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeMessageGaps, messageGaps } from "./message-gaps";

// The files as text, not as imports: the i18n module's plugin turns an imported message file into compiled messages
// under Vitest, whose shape follows each sentence's word order, so a German sentence that puts a named value in
// another place than the English one would show up as a gap that is none.
const messages = (language: string) => JSON.parse(readFileSync(new URL(`../../i18n/locales/${language}.json`, import.meta.url), "utf8"));

describe("messageGaps", () => {
  it("finds nothing in files with the same keys, named values and plural forms", () => {
    expect(messageGaps({
      en: {
        nav: { home: "Home", hello: "Hello {name}" },
        left: "{n} Challenge left | {n} Challenges left",
      },
      de: {
        nav: { home: "Start", hello: "{name}, hallo" },
        left: "Noch {n} Challenge | Noch {n} Challenges",
      },
    })).toEqual([]);
  });

  it("a key in one file and not the other is a gap, whichever file lacks it", () => {
    expect(messageGaps({
      en: {
        nav: { home: "Home", only: "English only" },
      },
      de: {
        nav: { home: "Start" },
        nur: "Nur Deutsch",
      },
    })).toEqual([
      { key: "nav.only", language: "de", problem: "missing" },
      { key: "nur", language: "en", problem: "missing" },
    ]);
  });

  it("a named value in one file and not the other is a gap, whichever file lacks it", () => {
    expect(messageGaps({
      en: { a: "Signed in as {name}", b: "Deleted." },
      de: { a: "Angemeldet", b: "{name} gelöscht." },
    })).toEqual([
      {
        key: "a",
        language: "de",
        problem: "named-value",
        detail: "name",
      },
      {
        key: "b",
        language: "en",
        problem: "named-value",
        detail: "name",
      },
    ]);
  });

  it("a different number of plural forms is a gap", () => {
    expect(messageGaps({
      en: { left: "{n} Challenge left | {n} Challenges left" },
      de: { left: "Noch {n} Challenges" },
    })).toEqual([
      {
        key: "left",
        language: "de",
        problem: "plural-forms",
        detail: "1 instead of en's 2",
      },
    ]);
  });

  it("names each gap on a line of its own", () => {
    expect(describeMessageGaps([
      { key: "nav.only", language: "de", problem: "missing" },
      {
        key: "a",
        language: "en",
        problem: "named-value",
        detail: "name",
      },
      {
        key: "left",
        language: "de",
        problem: "plural-forms",
        detail: "1 instead of en's 2",
      },
    ])).toBe([
      "- \"nav.only\" is missing in de",
      "- \"a\" has no {name} in en",
      "- \"left\" has 1 instead of en's 2 plural forms in de",
    ].join("\n"));
  });
});

describe("the message files", () => {
  it("english and German hold the same keys, named values and plural forms", () => {
    expect(describeMessageGaps(messageGaps({
      en: messages("en"),
      de: messages("de"),
    }))).toBe("");
  });
});
