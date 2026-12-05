import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { LANDING_SECTIONS, LANDING_TOP, sectionAddress, sectionHref } from "./landing-sections";

describe("the nav's section links", () => {
  it("are Home, How it works, Example run and Get started, in the page's order", () => {
    const t = translatorFor("en");
    expect(LANDING_SECTIONS.map(section => [
      t(section.label),
      section.anchor,
    ])).toEqual([
      ["Home", LANDING_TOP],
      ["How it works", "how-it-works"],
      ["Example run", "example-run"],
      ["Get started", "get-started"],
    ]);
  });

  it("read German in German", () => {
    const t = translatorFor("de");
    expect(LANDING_SECTIONS.map(section => t(section.label))).toEqual([
      "Start",
      "So funktioniert’s",
      "Beispiel-Run",
      "Loslegen",
    ]);
  });
});

describe("sectionHref", () => {
  it("is a plain hash link for a section, whatever page the Landing is on", () => {
    expect(sectionHref("how-it-works", "/")).toBe("#how-it-works");
    expect(sectionHref("get-started", "/home")).toBe("#get-started");
  });

  it("is the page itself, without a hash, for Home", () => {
    expect(sectionHref(LANDING_TOP, "/")).toBe("/");
    expect(sectionHref(LANDING_TOP, "/home")).toBe("/home");
  });
});

describe("sectionAddress", () => {
  it("puts the section's hash on the page's address, in place of the one it had", () => {
    expect(sectionAddress({ pathname: "/", search: "", hash: "" }, "example-run")).toBe("/#example-run");
    expect(sectionAddress({ pathname: "/home", search: "?a=1", hash: "#how-it-works" }, "get-started")).toBe("/home?a=1#get-started");
  });

  it("clears the hash for Home and keeps the query", () => {
    expect(sectionAddress({ pathname: "/", search: "", hash: "#example-run" }, LANDING_TOP)).toBe("/");
    expect(sectionAddress({ pathname: "/home", search: "?a=1", hash: "#get-started" }, LANDING_TOP)).toBe("/home?a=1");
  });
});
