import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { changelogTextTags, sharedTextTags, textTags } from "./text-tags";

const english = translatorFor("en");
const german = translatorFor("de");

describe("changelogTextTags", () => {
  it("gives the Changelog its own title and line in English, indexable", () => {
    expect(changelogTextTags(english)).toEqual({
      title: "Changelog · Winnies",
      description: "What’s new in Winnies.",
      noindex: false,
    });
  });

  it("speaks German on a German page (#641)", () => {
    expect(changelogTextTags(german)).toEqual({
      title: "Changelog · Winnies",
      description: "Was es Neues in Winnies gibt.",
      noindex: false,
    });
  });
});

describe("textTags", () => {
  it("gives the Landing its title and line, indexable", () => {
    expect(textTags({ page: "landing" })).toEqual({
      title: "Winnies",
      description: "Challenge runs, but make it a party.",
      noindex: false,
    });
  });

  it("gives a Shared View the Winnie's name and its won count, kept out of search", () => {
    const winnie = {
      name: "Kitty vs. the world",
      challenges: [
        { status: "won" },
        { status: "won" },
        { status: "active" },
        { status: "active" },
        { status: "active" },
      ],
    } as const;

    expect(sharedTextTags(winnie, english)).toEqual({
      title: "Kitty vs. the world",
      description: "2 / 5 Challenges won",
      noindex: true,
    });
  });

  it("says all are won for a Complete Winnie", () => {
    const winnie = {
      name: "Done and dusted",
      challenges: [
        { status: "won" },
        { status: "won" },
        { status: "won" },
      ],
    } as const;

    expect(sharedTextTags(winnie, english).description).toBe("All 3 Challenges won.");
    expect(sharedTextTags({
      name: "One",
      challenges: [
        { status: "won" },
      ],
    }, english).description).toBe("The one Challenge won.");
  });

  it("counts a Winnie that has not started as none won", () => {
    const winnie = {
      name: "Fresh",
      challenges: [
        { status: "active" },
        { status: "active" },
      ],
    } as const;

    expect(sharedTextTags(winnie, english).description).toBe("0 / 2 Challenges won");
  });

  it("says a Winnie with no Challenges has none yet", () => {
    expect(sharedTextTags({ name: "Empty", challenges: [] }, english)).toEqual({
      title: "Empty",
      description: "No Challenges yet",
      noindex: true,
    });
  });

  it("keeps a 30-character name whole", () => {
    const name = "abcdefghijklmnopqrstuvwxyz1234";

    expect(sharedTextTags({ name, challenges: [] }, english).title).toBe(name);
  });

  it("gives a Shared View its Owner's German, the name in the Owner's own words", () => {
    const german = translatorFor("de");
    const winnie = {
      name: "Kitty vs. the world",
      challenges: [
        { status: "won" },
        { status: "active" },
      ],
    } as const;

    expect(sharedTextTags(winnie, german)).toEqual({
      title: "Kitty vs. the world",
      description: "1 / 2 Challenges gewonnen",
      noindex: true,
    });
    expect(sharedTextTags({
      name: "Fertig",
      challenges: [
        { status: "won" },
      ],
    }, german).description)
      .toBe("Die eine Challenge gewonnen.");
    expect(sharedTextTags({ name: "Leer", challenges: [] }, german).description).toBe("Noch keine Challenges");
  });

  it("gives Gone its heading and line, kept out of search", () => {
    expect(textTags({ page: "gone" })).toEqual({
      title: "This Winnie doesn’t exist (anymore).",
      description: "The link may have been deleted by its Owner.",
      noindex: true,
    });
  });

  it("gives the Imprint its English title and no description, kept out of search", () => {
    expect(textTags({ page: "imprint" })).toEqual({
      title: "Imprint · Winnies",
      noindex: true,
    });
  });

  it("gives the Privacy Policy its English title and no description, kept out of search", () => {
    expect(textTags({ page: "privacy" })).toEqual({
      title: "Privacy Policy · Winnies",
      noindex: true,
    });
  });

  it("gives the Overlay a title and no description, kept out of search", () => {
    expect(textTags({ page: "overlay" })).toEqual({
      title: "Overlay · Winnies",
      noindex: true,
    });
  });
});
