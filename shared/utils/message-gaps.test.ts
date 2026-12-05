import type { MessageTree } from "./message-gaps";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeMessageGaps, messageGaps } from "./message-gaps";

/**
 * A message file as written. Not imported: the test run's i18n plugin compiles an imported file into vue-i18n's message
 * ASTs, whose shape follows the word order, so a German sentence that puts its named value first would read as a gap.
 * @param language its language code, "en" or "de"
 * @returns its messages
 */
function messageFile(language: string): MessageTree {
  return JSON.parse(readFileSync(new URL(`../../i18n/locales/${language}.json`, import.meta.url), "utf8")) as MessageTree;
}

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
      en: messageFile("en"),
      de: messageFile("de"),
    }))).toBe("");
  });
});
