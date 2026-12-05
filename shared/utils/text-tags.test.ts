import { describe, expect, it } from "vitest";
import { textTags } from "./text-tags";

describe("textTags", () => {
  it("gives the Landing its title and line, indexable", () => {
    expect(textTags({ page: "landing" })).toEqual({
      title: "Winnies",
      description: "Challenge runs, but make it a party.",
      noindex: false,
    });
  });

  it("gives the Changelog its own title and line, indexable", () => {
    expect(textTags({ page: "changelog" })).toEqual({
      title: "Changelog · Winnies",
      description: "What’s new in Winnies.",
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

    expect(textTags({ page: "shared", winnie })).toEqual({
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

    expect(textTags({ page: "shared", winnie }).description).toBe("All 3 Challenges won.");
  });

  it("counts a Winnie that has not started as none won", () => {
    const winnie = {
      name: "Fresh",
      challenges: [
        { status: "active" },
        { status: "active" },
      ],
    } as const;

    expect(textTags({ page: "shared", winnie }).description).toBe("0 / 2 Challenges won");
  });

  it("says a Winnie with no Challenges has none yet", () => {
    expect(textTags({
      page: "shared",
      winnie: { name: "Empty", challenges: [] },
    })).toEqual({
      title: "Empty",
      description: "No Challenges yet",
      noindex: true,
    });
  });

  it("keeps a 30-character name whole", () => {
    const name = "abcdefghijklmnopqrstuvwxyz1234";

    expect(textTags({
      page: "shared",
      winnie: { name, challenges: [] },
    }).title).toBe(name);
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
