import type { ChangelogRelease } from "../../../app/utils/changelog";
import type { FixtureRelease } from "../support/changelog-fixtures";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import ChangelogCopyLink from "../../../app/components/changelog/changelog-copy-link.vue";
import ChangelogFailure from "../../../app/components/changelog/changelog-failure.vue";
import ChangelogNav from "../../../app/components/changelog/changelog-nav.vue";
import ChangelogView from "../../../app/components/changelog/changelog-view.vue";
import { changelogReleases } from "../../../app/utils/changelog";
import { RELEASE_FILES, RELEASES } from "../support/changelog-fixtures";
import { finish, parkPointer, settled, withClipboard } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { VERSION } from "../support/shell-fixtures";
import { step } from "../support/step";
import { tooltipOf } from "../support/tooltip";
import { HoldClock, holdStill, innerOf, stillForThePicture, winniebertsIn } from "../support/winniebert-picture";
import { inLanguage, startsWith, t } from "../support/words";

// The Changelog's frame CL-a (#465, `cl-a-releases-*.jpg`): the page as `layouts/showcase.vue` and
// `pages/changelog.vue` lay it out, from fixtures: the header, the hero, the rail and the release cards,
// newest first, then the footer. The notes are drawn by the app's prose components, as the content renderer draws them.

/** The motion surface's parameters for every frame here: the dialect's backdrop all but still. */
const MOTION = { rate: 0.000001 };

/**
 * The Changelog's page.
 * @param options what the frame shows
 * @param options.owner an Owner is signed in
 * @param options.releases the releases, the fixtures' by default
 * @param options.onCopyRefused what a copy link calls when the clipboard refuses
 * @returns the render function
 */
function changelogFrame({ owner = false, releases = RELEASES, onCopyRefused = vi.fn() }: {
  owner?: boolean;
  releases?: readonly ChangelogRelease[];
  onCopyRefused?: () => void;
} = {}) {
  return () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        owner,
        themePreference: "system",
        systemTheme: "light",
        onSignIn: vi.fn(),
      })),
      h(ChangelogView, { releases }, {
        notes: ({ release }: { release: ChangelogRelease }) => (release.file as FixtureRelease).notes(),
        actions: ({ release }: { release: ChangelogRelease }) => h(ChangelogCopyLink, {
          version: release.version,
          onRefused: onCopyRefused,
        }),
      }),
    ]),
    h(AppFooter, { version: VERSION }),
  ]));
}

/**
 * The release cards' versions, in the page's order.
 * @param canvasElement the part's container
 * @returns each card's anchor
 */
function versionsIn(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll("main > section[id]"),
  ].map(section => section.id);
}

/**
 * A release card's copy link.
 * @param canvasElement the part's container
 * @param version the release
 * @returns the button
 */
function copyLinkOf(canvasElement: HTMLElement, version: string) {
  return within(within(canvasElement).getByRole("region", { name: version })).getByRole("button", {
    name: t("changelog.copyLink.label", { version }),
  });
}

/**
 * The page's address with a release's anchor, as the copy link puts it on the clipboard.
 * @param version the release
 * @returns the address
 */
function releaseLink(version: string) {
  const url = new URL(window.location.href);
  url.hash = version;
  return url.href;
}

/**
 * Runs a press of a copy link with the 2 s timer that turns "Copied!" back never set, so the test ends on the pressed
 * card whatever the runner's speed.
 * @param run the press and what the test checks after it
 * @returns when `run` has run, the timers back as they were
 */
async function withoutTheTurnBack(run: () => Promise<void>) {
  const set = window.setTimeout;
  window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
    ms === 2000
      ? 0
      : set(handler, ms, ...rest)) as typeof window.setTimeout;
  try {
    await run();
  }
  finally {
    window.setTimeout = set;
  }
}

/**
 * The lines of a rail entry: its version, its name if it has one, and its date.
 * @param link the entry
 * @returns the lines
 */
function linesOf(link: HTMLElement) {
  return [
    ...link.querySelectorAll<HTMLElement>(":scope > span:last-child > span"),
  ];
}

const LONG_NAME = "Der große Mitternachtsmarathon der Bestzeitenjäger";

// Frame CL-b (#467, `cl-b-not-found-*.jpg`): the page when its content could not be loaded, the header, the failure
// card and the footer, as `pages/changelog.vue` draws it. Every Try again here fails, as one does while offline.

/** The failure card under the page's header, with a Try again that fails each time. */
const FailingChangelog = defineComponent({
  name: "FailingChangelog",
  setup() {
    const retrying = ref(false);
    const failedRetries = ref(0);
    /** Looks again, and comes back empty-handed. */
    function retry() {
      retrying.value = true;
      setTimeout(() => {
        retrying.value = false;
        failedRetries.value++;
      }, 50);
    }
    return () => h("div", { "class": "contents", "data-failed-retries": failedRetries.value }, h(ChangelogFailure, {
      retrying: retrying.value,
      failedRetries: failedRetries.value,
      onRetry: retry,
    }));
  },
});

/**
 * Frame CL-b's page: the header and the failure card.
 * @param options what the frame shows
 * @param options.language the header's language, the page's by default
 * @returns the render function
 */
function notFoundFrame({ language }: { language?: "de" } = {}) {
  return () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        owner: false,
        themePreference: "system",
        systemTheme: "light",
        language,
        onSignIn: vi.fn(),
      })),
      h(FailingChangelog),
    ]),
    h(AppFooter, { version: VERSION }),
  ]));
}

describe("Changelog/Frames", {
  tags: ["frame:showcase"],
}, () => {
  it("frame CL-a: releases", async () => {
    const canvasElement = await mount(changelogFrame(), { motion: MOTION });
    const canvas = within(canvasElement);

    await step("the header: the wordmark to /, the theme control and Sign in", () => {
      const nav = within(canvas.getByRole("navigation", {
        name: t("nav.main"),
      }));
      expect(nav.getByRole("link", { name: /^winnies/ })).toHaveAttribute("href", "/");
      expect(nav.getByRole("button", {
        name: t("settings.name"),
      })).toBeVisible();
      expect(nav.getByRole("button", {
        name: t("account.signIn"),
      })).toBeVisible();
      expect(nav.queryByRole("link", {
        name: t("common.myWinnies"),
      })).toBeNull();
    });

    await step("the hero: its h1, its pitch and Winniebert at 230px, and no \"Release notes\" chip", () => {
      expect(canvas.getByRole("heading", { level: 1, name: "Changelog" })).toBeVisible();
      expect(canvas.queryByText("Release notes")).toBeNull();
      expect(canvas.getByText(startsWith(t("changelog.hero.line")))).toBeVisible();
      const winniebert = canvasElement.querySelector<HTMLElement>("[data-changelog-winniebert] [data-winniebert]")!;
      // The layout width: the breathing scales the box it draws.
      expect((winniebert.firstElementChild as HTMLElement).offsetWidth).toBe(230);
    });

    await step("only the releases, newest first, Latest on the first only", () => {
      expect(canvas.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent?.trim())).toEqual([
        "0.9.2",
        "0.9.0",
        "0.4.0",
      ]);
      expect(versionsIn(canvasElement)).toEqual(["0.9.2", "0.9.0", "0.4.0"]);
      expect(canvas.getAllByText(t("changelog.latest"), { exact: true })).toHaveLength(1);
      expect(within(canvas.getByRole("region", { name: "0.9.2" })).getByText(t("changelog.latest"), { exact: true })).toBeVisible();
    });

    await step("the Latest card has the plain surface of the others: no texture, the chip its only mark", () => {
      const textured = (region: HTMLElement) => [
        ...region.querySelectorAll<HTMLElement>("*"),
      ]
        .filter(el => getComputedStyle(el).backgroundImage !== "none" || getComputedStyle(el).maskImage !== "none");
      expect(textured(canvas.getByRole("region", { name: "0.9.2" }))).toEqual([]);
      expect(textured(canvas.getByRole("region", { name: "0.9.0" }))).toEqual([]);
    });

    await step("each card: its name if it has one and its date in the language's form in a time element", () => {
      const named = within(canvas.getByRole("region", { name: "0.9.2" }));
      expect(named.getByText("Lights out")).toBeVisible();
      expect(named.getByText(inLanguage({ en: "12/10/26", de: "12.10.26" })).closest("time")).toHaveAttribute("datetime", "2026-10-12");

      const unnamed = canvas.getByRole("region", { name: "0.9.0" });
      expect(unnamed.querySelector("time")).toHaveTextContent(inLanguage({ en: "28/09/26", de: "28.09.26" }));
      expect(unnamed.querySelector("time")!.previousElementSibling).toBeNull();
    });

    await step("the notes: headings, lists, links, code and bold", () => {
      const notes = within(canvas.getByRole("region", { name: "0.9.0" }));
      expect(notes.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent?.trim())).toEqual([
        "Winnies",
        "Challenges",
        inLanguage({ en: "Timers and counters", de: "Timer und Zähler" }),
        inLanguage({ en: "Sharing", de: "Teilen" }),
      ]);
      expect(notes.getByText("MM:SS").tagName).toBe("CODE");
      expect(notes.getByText("Winnie", { selector: "strong" })).toBeVisible();
      const link = within(canvas.getByRole("region", { name: "0.9.2" })).getByRole("link", { name: "#41" });
      expect(link).toHaveAttribute("target", "_blank");
      expect(within(canvas.getByRole("region", { name: "0.4.0" })).getAllByRole("listitem")).toHaveLength(3);
    });

    await step("the rail: each release, the first current, then the GitHub link", () => {
      const rail = within(canvas.getByRole("navigation", {
        name: t("changelog.rail.releases"),
      }));
      const links = rail.getAllByRole("link");
      expect(links.map(link => link.getAttribute("href"))).toEqual([
        "#0.9.2",
        "#0.9.0",
        "#0.4.0",
      ]);
      expect(links.map(link => link.textContent)).toEqual([
        inLanguage({ en: "0.9.2Lights out12/10/26", de: "0.9.2Lights out12.10.26" }),
        inLanguage({ en: "0.9.028/09/26", de: "0.9.028.09.26" }),
        inLanguage({ en: "0.4.0The spreadsheet era14/06/26", de: "0.4.0The spreadsheet era14.06.26" }),
      ]);
      expect(links[0]).toHaveAttribute("aria-current", "location");
      expect(canvasElement.querySelectorAll("[aria-current]")).toHaveLength(1);
      expect(canvas.getByRole("complementary", {
        name: t("changelog.rail.title"),
      })).toHaveStyle({ position: "sticky", top: "24px" });
    });

    await step("each release card: a copy link named by its version", () => {
      for (const version of versionsIn(canvasElement)) {
        expect(within(canvas.getByRole("region", { name: version })).getByRole("button", {
          name: t("changelog.copyLink.label", { version }),
        })).toBeVisible();
      }
    });

    await step("Found a bug? Tell me on GitHub opens a new issue in a new tab", () => {
      const link = canvas.getByRole("link", {
        name: t("changelog.rail.reportBug"),
      });
      expect(link).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
      expect(link).toHaveAttribute("target", "_blank");
    });

    await step("no beta anywhere", () => {
      expect(canvasElement.textContent).not.toMatch(/beta/i);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Deutsch (spec #483, #547, #641): the Changelog speaks the reader's language, the frame and the release notes
  // alike, the Releases' names stay English, the dates take German's form. The language is German for this test alone,
  // in every variant the frames run in, with axe.
  it("frame CL-a: releases, Deutsch", async () => {
    const canvasElement = await mount(changelogFrame(), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const canvas = within(canvasElement);

    await step("the hero: its h1 and its line, in German", () => {
      expect(canvas.getByRole("heading", { level: 1, name: "Changelog" })).toBeVisible();
      expect(canvas.getByText("Alles Neue in Winnies, das Neueste zuerst.")).toBeVisible();
      expect(canvas.queryByText(/Everything new/)).toBeNull();
    });

    await step("Latest in German, the versions as they are", () => {
      expect(canvas.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent?.trim())).toEqual([
        "0.9.2",
        "0.9.0",
        "0.4.0",
      ]);
      expect(canvas.getAllByText("Neueste", { exact: true })).toHaveLength(1);
      expect(within(canvas.getByRole("region", { name: "0.9.2" })).getByText("Neueste", { exact: true })).toBeVisible();
      expect(canvas.queryByText("Latest")).toBeNull();
    });

    await step("the dates in German's form, the datetime as it is", () => {
      const named = within(canvas.getByRole("region", { name: "0.9.2" }));
      expect(named.getByText("12.10.26").closest("time")).toHaveAttribute("datetime", "2026-10-12");
      expect(within(canvas.getByRole("region", { name: "0.9.0" })).getByText("28.09.26").closest("time")).toHaveAttribute("datetime", "2026-09-28");
    });

    await step("the rail: German labels, the names and the notes' words untouched", () => {
      const rail = within(canvas.getByRole("navigation", { name: "Versionen" }));
      expect(rail.getAllByRole("link").map(link => link.textContent)).toEqual([
        "0.9.2Lights out12.10.26",
        "0.9.028.09.26",
        "0.4.0The spreadsheet era14.06.26",
      ]);
      expect(canvas.getByRole("complementary", { name: "Auf dieser Seite" })).toBeVisible();
      const link = canvas.getByRole("link", { name: "Fehler gefunden? Sag’s mir auf GitHub" });
      expect(link).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
    });

    await step("each release card's copy link is named in German", () => {
      for (const version of versionsIn(canvasElement))
        expect(within(canvas.getByRole("region", { name: version })).getByRole("button", { name: `Link zu ${version} kopieren` })).toBeVisible();
    });

    await step("the release notes in German, in the page's language, the names English", () => {
      const notes = within(canvas.getByRole("region", { name: "0.9.0" }));
      const line = notes.getByText("Das erste öffentliche Release. Mit Discord anmelden und los.");
      expect(line).toBeVisible();
      expect(line.closest("[lang]")?.getAttribute("lang")).toBe("de");
      expect(canvas.queryByText(/first public release/)).toBeNull();
      expect(within(canvas.getByRole("region", { name: "0.4.0" })).getByText("The spreadsheet era")).toBeVisible();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("frame CL-a: signed in", async () => {
    const canvasElement = await mount(changelogFrame({ owner: true }), { motion: MOTION });
    const nav = within(within(canvasElement).getByRole("navigation", {
      name: t("nav.main"),
    }));
    expect(nav.getByRole("link", {
      name: t("common.myWinnies"),
    })).toHaveAttribute("href", "/");
    expect(nav.queryByRole("button", {
      name: t("account.signIn"),
    })).toBeNull();
    expect(nav.queryByRole("button", { name: /^Account/ })).toBeNull();

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // #466: a release's copy link, pressed. It reads "Copied!" with the check, Matcha, and shows no toast and no field.
  // The 2 s timer that turns it back is not set (`withoutTheTurnBack`).
  it("frame CL-a: Copied!", async () => {
    const canvasElement = await mount(changelogFrame(), { motion: MOTION });
    const writeText = vi.fn(async (_text: string) => undefined);
    await withoutTheTurnBack(async () => {
      await withClipboard({ writeText }, async () => {
        await userEvent.click(copyLinkOf(canvasElement, "0.9.0"));
        const card = within(within(canvasElement).getByRole("region", { name: "0.9.0" }));
        expect(await card.findByRole("button", {
          name: t("changelog.copyLink.copied"),
        })).toBeVisible();
        expect(writeText).toHaveBeenCalledOnce();
        expect(writeText).toHaveBeenCalledWith(releaseLink("0.9.0"));
        expect(within(canvasElement).queryByRole("alert")).toBeNull();
        expect(canvasElement.querySelector("[data-release-link]")).toBeNull();
        // The other cards are untouched.
        expect(copyLinkOf(canvasElement, "0.9.2")).toBeVisible();
        await settled();
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // #466: the clipboard refuses, as on the Shared View: the link shows selected and ringed on a line of its own under the
  // card's heading, and the card tells the page, whose sticky error toast names the key.
  it("frame CL-a: clipboard failure", async () => {
    const onCopyRefused = vi.fn();
    const canvasElement = await mount(changelogFrame({ onCopyRefused }), { motion: MOTION });
    await withClipboard(undefined, async () => {
      await userEvent.click(copyLinkOf(canvasElement, "0.9.0"));
      const field = await waitFor(() => {
        const el = canvasElement.querySelector<HTMLElement>("[data-release-link]");
        expect(el).not.toBeNull();
        return el!;
      });
      expect(field).toBeVisible();
      expect(field).toHaveTextContent(releaseLink("0.9.0"));
      expect(window.getSelection()?.toString()).toBe(releaseLink("0.9.0"));
      expect(getComputedStyle(field).boxShadow).toContain("0px 0px 0px 3px");
      // Under the heading, across the card: below the button, not beside it.
      expect(field.getBoundingClientRect().top).toBeGreaterThan(copyLinkOf(canvasElement, "0.9.0").getBoundingClientRect().bottom);
      expect(onCopyRefused).toHaveBeenCalledOnce();
      expect(copyLinkOf(canvasElement, "0.9.0")).toBeVisible();
      await settled();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // #466: the rail follows the page. A scroll moves the mark to the section in view, and the rail sticks 24px under the
  // top. A press on a rail link is a fragment navigation, which the component run cannot take: e2e presses it
  // (`tests/e2e/changelog.spec.ts`).
  it("frame CL-a: rail", async () => {
    const canvasElement = await mount(changelogFrame(), { motion: MOTION });
    const canvas = within(canvasElement);
    const current = () => canvasElement.querySelector("[aria-current]")?.getAttribute("href");
    expect(current()).toBe("#0.9.2");

    document.getElementById("0.9.0")!.scrollIntoView({ block: "start" });
    await waitFor(() => expect(current()).toBe("#0.9.0"));
    expect(canvas.getByRole("complementary", {
      name: t("changelog.rail.title"),
    }).getBoundingClientRect().top).toBe(24);

    document.getElementById("0.9.2")!.scrollIntoView({ block: "start" });
    await waitFor(() => expect(current()).toBe("#0.9.2"));
    window.scrollTo(0, 0);
    await waitFor(() => expect(current()).toBe("#0.9.2"));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // #571: the rail in German with a release whose name is far too long for it. Every entry is three lines of one height;
  // the long name stays inside its entry, cut with "…", its full words in the title and in the link's text.
  it("frame CL-a: rail, long name, Deutsch", async () => {
    const canvasElement = await mount(changelogFrame({
      releases: changelogReleases([
        ...RELEASE_FILES,
        {
          ...RELEASE_FILES[1]!,
          version: "0.9.3",
          date: "2026-10-20",
          name: LONG_NAME,
        },
      ]),
    }), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const rail = within(canvasElement).getByRole("navigation", { name: "Versionen" });
    const links = within(rail).getAllByRole("link");

    await step("every entry has one height", () => {
      expect(new Set(links.map(link => link.getBoundingClientRect().height)).size).toBe(1);
    });

    await step("the long name is one line, cut inside its entry, its full words in its tooltip and the link's name", async () => {
      const link = within(rail).getByRole("link", { name: /^0\.9\.3/ });
      expect(link).toHaveAccessibleName(`0.9.3 ${LONG_NAME} 20.10.26`);
      const name = linesOf(link).find(line => line.textContent === LONG_NAME)!;
      expect(name).toBeDefined();
      expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
      expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
      expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(link.getBoundingClientRect().right);
      // #823: cut, its whole is its tooltip's.
      await waitFor(() => expect(tooltipOf(name)).not.toBeNull());
      expect(tooltipOf(name)).toHaveTextContent(LONG_NAME);
    });

    await step("no line has a title; only a cut one has a tooltip", () => {
      for (const link of links) {
        const lines = linesOf(link);
        expect(lines.length).toBeGreaterThanOrEqual(2);
        for (const line of lines) {
          expect(line).not.toHaveAttribute("title");
          expect(!!tooltipOf(line)).toBe(line.scrollWidth > line.clientWidth);
        }
      }
    });

    await step("a release's name is muted like its date, unless it is the current entry", () => {
      const named = links.filter(link => linesOf(link).length === 3);
      for (const link of named) {
        const [, name, date] = linesOf(link);
        expect(getComputedStyle(name!).color).toBe(getComputedStyle(date!).color);
      }
      expect(named.filter(link => link.hasAttribute("aria-current"))).toHaveLength(1);
      for (const link of named.filter(link => !link.hasAttribute("aria-current"))) {
        const [, name] = linesOf(link);
        expect(getComputedStyle(name!).color).not.toBe(getComputedStyle(link).color);
      }
    });

    await step("no line of any entry leaves it", () => {
      for (const link of links) {
        for (const line of link.querySelectorAll<HTMLElement>("[title]"))
          expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(link.getBoundingClientRect().right);
      }
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // #466: a release's version waves per character on hover, and stands still under reduced motion.
  it("frame CL-a: version wave", async () => {
    const canvasElement = await mount(changelogFrame(), { motion: MOTION });
    const heading = within(canvasElement).getByRole("heading", { level: 2, name: "0.9.0" });
    const chars = () => [
      ...heading.querySelectorAll<HTMLElement>("[data-version-char]"),
    ];
    expect(chars().map(char => char.textContent)).toEqual(["0", ".", "9", ".", "0"]);

    await step("under reduced motion a hover moves nothing", () => withMotion("reduce", async () => {
      await userEvent.hover(heading);
      await frames(2);
      expect(chars().flatMap(char => char.getAnimations())).toHaveLength(0);
      await userEvent.unhover(heading);
    }));

    await step("a hover waves every character", () => withMotion("full", async () => {
      await userEvent.hover(heading);
      expect(chars().every(char => char.getAnimations().length > 0)).toBe(true);
      await userEvent.unhover(heading);
      for (const char of chars())
        char.getAnimations().forEach(animation => animation.finish());
    }));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("frame CL-b: not found", async () => {
    const canvasElement = await mount(notFoundFrame(), { motion: MOTION });
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", {
      name: t("changelog.failure.title"),
    });
    const status = within(card).getByRole("status");

    await step("the card in the page's main, its one h1, and no hero, rail or release", () => {
      expect(canvas.getByRole("main")).toContainElement(card);
      expect(canvas.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(t("changelog.failure.title"));
      expect(within(card).getByText(t("changelog.failure.line"))).toBeVisible();
      expect(canvas.queryByRole("region", { name: "Changelog" })).toBeNull();
      expect(canvas.queryByRole("heading", { level: 2 })).toBeNull();
    });

    await step("4 · Winniebert · 4: decorative, him Sweating at 170px", () => {
      const [winniebert, ...others] = winniebertsIn(canvasElement);
      expect(others).toHaveLength(0);
      expect(winniebert).toHaveAttribute("data-mood", "sweating");
      expect(innerOf(winniebert!).offsetWidth).toBe(170);
      const row = winniebert!.closest("[aria-hidden='true']:not([data-winniebert])")!;
      expect(row.textContent?.replaceAll(/\s/g, "")).toBe("44");
    });

    await step("Try again and Back to winnies to /; no file-name chip, no GitHub link, nothing said yet", () => {
      expect(within(card).getByRole("button", {
        name: t("common.tryAgain"),
      })).toBeVisible();
      expect(within(card).getByRole("link", {
        name: t("changelog.failure.back"),
      })).toHaveAttribute("href", "/");
      expect(card.textContent).not.toContain("CHANGELOG.md");
      expect(within(card).queryByRole("link", { name: /GitHub/ })).toBeNull();
      expect(status).toHaveTextContent("");
    });

    await step("a failed Try again says Still nothing… and shakes the card", async () => {
      await withMotion("full", async () => {
        await userEvent.click(within(card).getByRole("button", {
          name: t("common.tryAgain"),
        }));
        await waitFor(() => expect(status).toHaveTextContent(t("changelog.failure.stillNothing")));
        expect(card.getAnimations()).not.toHaveLength(0);
      });
      await settled();
    });

    await step("under reduced motion the line shows again without the shake", async () => {
      // Under the browser's own reduced motion the full-motion step above is skipped: count from what it left.
      const counter = canvasElement.querySelector("[data-failed-retries]")!;
      const after = String(Number(counter.getAttribute("data-failed-retries")) + 1);
      await withMotion("reduce", async () => {
        await userEvent.click(within(card).getByRole("button", {
          name: t("common.tryAgain"),
        }));
        await waitFor(() => expect(counter).toHaveAttribute("data-failed-retries", after));
        expect(status).toHaveTextContent(t("changelog.failure.stillNothing"));
        expect(card.getAnimations()).toHaveLength(0);
      });
    });

    await parkPointer();
    await stillForThePicture(canvasElement);
  });

  it("frame CL-b: not found, Deutsch", async () => {
    const canvasElement = await mount(notFoundFrame({ language: "de" }), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Changelog nicht gefunden" });
    const status = within(card).getByRole("status");

    expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Changelog nicht gefunden");
    expect(within(card).getByText("Wir konnten die Release Notes nicht laden. Versuch’s gleich nochmal.")).toBeVisible();
    expect(within(card).getByRole("link", { name: "Zurück zu winnies" })).toHaveAttribute("href", "/");
    expect(status).toHaveTextContent("");

    await withMotion("reduce", async () => {
      await userEvent.click(within(card).getByRole("button", { name: "Nochmal versuchen" }));
      await waitFor(() => expect(status).toHaveTextContent("Immer noch nichts…"));
    });

    await parkPointer();
    await stillForThePicture(canvasElement);
  });
});
