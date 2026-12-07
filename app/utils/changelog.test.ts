import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { changelogReleases, currentSection, listScrollFor, railAnchors, railEntries, releaseDate, releaseDateLabel } from "./changelog";

describe("changelogReleases", () => {
  it("orders the releases by version, newest first", () => {
    const releases = changelogReleases([
      { version: "0.9.0", date: "2026-09-11" },
      { version: "1.0.0", date: "2026-12-24", name: "Winniebert" },
      { version: "0.4.0", date: "2026-06-14" },
    ]);

    expect(releases.map(release => release.version)).toEqual(["1.0.0", "0.9.0", "0.4.0"]);
  });

  it("orders by number, not by text: 0.10.0 is newer than 0.9.0, and 1.2.10 than 1.2.9", () => {
    const releases = changelogReleases([
      { version: "0.9.0", date: "2026-09-11" },
      { version: "1.2.9", date: "2027-03-01" },
      { version: "0.10.0", date: "2026-10-01" },
      { version: "1.2.10", date: "2027-03-02" },
    ]);

    expect(releases.map(release => release.version)).toEqual(["1.2.10", "1.2.9", "0.10.0", "0.9.0"]);
  });

  it("tags the newest release Latest and no other", () => {
    const releases = changelogReleases([
      { version: "0.9.0", date: "2026-09-11" },
      { version: "1.0.0", date: "2026-12-24", name: "Winniebert" },
    ]);

    expect(releases.map(release => [release.version, release.latest])).toEqual([
      ["1.0.0", true],
      ["0.9.0", false],
    ]);
  });

  it("tags the one release Latest when there is only one", () => {
    expect(changelogReleases([
      { version: "0.9.0", date: "2026-09-11" },
    ])[0]?.latest).toBe(true);
  });

  it("keeps a release with no name, with its version and date and a null name", () => {
    const [release] = changelogReleases([
      { version: "0.9.0", date: "2026-09-11" },
    ]);

    expect(release).toMatchObject({
      version: "0.9.0",
      name: null,
      date: { iso: "2026-09-11" },
    });
  });

  it("treats an empty name as no name", () => {
    expect(changelogReleases([
      { version: "0.9.0", date: "2026-09-11", name: " " },
    ])[0]?.name).toBeNull();
  });

  it("keeps the rest of each file, for the content renderer", () => {
    const file = {
      version: "0.9.0",
      date: "2026-09-11",
      body: { type: "minimark", value: [] },
    };

    expect(changelogReleases([file])[0]?.file).toBe(file);
  });

  it("leaves the list it was given as it was", () => {
    const files = [
      { version: "0.9.0", date: "2026-09-11" },
      { version: "1.0.0", date: "2026-12-24" },
    ];
    changelogReleases(files);

    expect(files.map(file => file.version)).toEqual(["0.9.0", "1.0.0"]);
  });
});

describe("releaseDate", () => {
  it("reads the front matter's date as a calendar day", () => {
    expect(releaseDate("2026-09-11")).toEqual({ iso: "2026-09-11" });
  });

  it("takes the calendar day of a date the content store keeps with a time, whatever the runner's time zone", () => {
    expect(releaseDate("2026-09-11T00:00:00.000Z")).toEqual({ iso: "2026-09-11" });
    expect(releaseDate("2027-01-01T00:00:00.000Z")).toEqual({ iso: "2027-01-01" });
  });

  it("throws on a date that is not a calendar day, naming it", () => {
    expect(() => releaseDate("soon")).toThrow(/soon/);
  });
});

describe("releaseDateLabel", () => {
  it("writes day.month.year with two digits each in German", () => {
    expect(releaseDateLabel(releaseDate("2026-09-11"), "de")).toBe("11.09.26");
    expect(releaseDateLabel(releaseDate("2027-01-01"), "de")).toBe("01.01.27");
  });

  it("writes day/month/year with two digits each in English, in British order", () => {
    expect(releaseDateLabel(releaseDate("2026-09-11"), "en")).toBe("11/09/26");
    expect(releaseDateLabel(releaseDate("2027-01-31"), "en")).toBe("31/01/27");
  });

  it("shows the calendar day whatever the runner's time zone", () => {
    expect(releaseDateLabel(releaseDate("2026-09-11T00:00:00.000Z"), "de")).toBe("11.09.26");
  });
});

describe("railEntries", () => {
  const releases = changelogReleases([
    { version: "0.9.0", date: "2026-09-11", name: "Go Live" },
    { version: "1.0.0", date: "2026-12-24", name: "Winniebert" },
  ]);

  it("lists What's next? first, then each release on three lines, version, name and date, each linking to its anchor", () => {
    expect(railEntries(releases, true, translatorFor("en"), "en")).toEqual([
      {
        anchor: "whats-next",
        label: "What’s next?",
        sub: "Coming up",
        date: null,
        icon: "explore",
        kind: "next",
      },
      {
        anchor: "1.0.0",
        label: "1.0.0",
        sub: "Winniebert",
        date: "24/12/26",
        icon: "new_releases",
        kind: "latest",
      },
      {
        anchor: "0.9.0",
        label: "0.9.0",
        sub: "Go Live",
        date: "11/09/26",
        icon: "sell",
        kind: "release",
      },
    ]);
  });

  it("speaks German in German: the labels and the dates' form, the release's name as it is", () => {
    expect(railEntries(releases, true, translatorFor("de"), "de")).toEqual([
      {
        anchor: "whats-next",
        label: "Was kommt als Nächstes?",
        sub: "Demnächst",
        date: null,
        icon: "explore",
        kind: "next",
      },
      {
        anchor: "1.0.0",
        label: "1.0.0",
        sub: "Winniebert",
        date: "24.12.26",
        icon: "new_releases",
        kind: "latest",
      },
      {
        anchor: "0.9.0",
        label: "0.9.0",
        sub: "Go Live",
        date: "11.09.26",
        icon: "sell",
        kind: "release",
      },
    ]);
  });

  it("leaves a release without a name with no name line, its date still the third", () => {
    const [entry] = railEntries(changelogReleases([
      { version: "0.4.0", date: "2026-06-14" },
    ]), false, translatorFor("en"), "en");

    expect(entry).toMatchObject({ label: "0.4.0", sub: null, date: "14/06/26" });
  });

  it("has no What's next? entry when the page has no such card", () => {
    expect(railEntries(releases, false, translatorFor("en"), "en").map(entry => entry.anchor)).toEqual(["1.0.0", "0.9.0"]);
  });
});

describe("railAnchors", () => {
  const releases = changelogReleases([
    { version: "0.9.0", date: "2026-09-11" },
    { version: "1.0.0", date: "2026-12-24" },
  ]);

  it("lists What's next? first when the page has it, then the releases", () => {
    expect(railAnchors(releases, true)).toEqual(["whats-next", "1.0.0", "0.9.0"]);
    expect(railAnchors(releases, false)).toEqual(["1.0.0", "0.9.0"]);
  });
});

describe("currentSection", () => {
  // The sections' tops against the viewport, in px, as the page lays them out, with the reading line at 240px.
  const tops = [600, 1400, 2600];

  it("is the first section while the page is above them all", () => {
    expect(currentSection(tops, 240, false)).toBe(0);
  });

  it("is the last section whose top has passed the reading line", () => {
    expect(currentSection([100, 900, 2100], 240, false)).toBe(0);
    expect(currentSection([-700, 100, 1300], 240, false)).toBe(1);
    expect(currentSection([-700, 240, 1300], 240, false)).toBe(1);
    expect(currentSection([-2000, -1200, 0], 240, false)).toBe(2);
  });

  it("is the last section once the page is scrolled to its end, though its top never reached the line", () => {
    expect(currentSection([-2000, -1200, 400], 240, true)).toBe(2);
  });

  it("is -1 without sections", () => {
    expect(currentSection([], 240, false)).toBe(-1);
  });
});

describe("listScrollFor", () => {
  // A list 400px high, its entries 76px, 8px kept free around the one shown (the list's padding).
  const view = { scrollTop: 200, height: 400 };
  const scroll = (top: number) => listScrollFor({ ...view, entryTop: top, entryHeight: 76 });

  it("leaves the list where it is when the entry is whole in its view", () => {
    expect(scroll(208)).toBe(200);
    expect(scroll(516)).toBe(200);
  });

  it("scrolls up just far enough for an entry above the view, with the room around it", () => {
    expect(scroll(150)).toBe(142);
    expect(scroll(4)).toBe(0);
  });

  it("scrolls down just far enough for an entry below the view, with the room around it", () => {
    expect(scroll(600)).toBe(284);
    expect(scroll(520)).toBe(204);
  });

  it("shows the top of an entry taller than the view", () => {
    expect(listScrollFor({
      scrollTop: 0,
      height: 60,
      entryTop: 300,
      entryHeight: 76,
    })).toBe(292);
  });
});
