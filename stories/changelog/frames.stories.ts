import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ChangelogRelease } from "../../app/utils/changelog";
import type { FixtureRelease } from "../support/changelog-fixtures";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import ChangelogCopyLink from "../../app/components/changelog/changelog-copy-link.vue";
import ChangelogFailure from "../../app/components/changelog/changelog-failure.vue";
import ChangelogNav from "../../app/components/changelog/changelog-nav.vue";
import ChangelogView from "../../app/components/changelog/changelog-view.vue";
import { changelogReleases } from "../../app/utils/changelog";
import { RELEASE_FILES, RELEASES, whatsNextNotes } from "../support/changelog-fixtures";
import { finish, parkPointer, settled, withClipboard } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { VERSION } from "../support/shell-fixtures";
import { HoldClock, holdStill, innerOf, stillForThePicture, winniebertsIn } from "../support/winniebert-picture";
import { inLanguage, startsWith, t } from "../support/words";

// The Changelog's frame CL-a (#465, `cl-a-releases-*.jpg`): the page as `layouts/showcase.vue` and
// `pages/changelog.vue` lay it out, from fixtures: the header, the hero, the rail, What's next? and the release cards,
// newest first, then the footer. The notes are drawn by the app's prose components, as the content renderer draws them.

const meta = {
  title: "Changelog/Frames",
  tags: ["frame:showcase"],
  globals: { dialect: "showcase" },
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onSignIn: fn(),
    onCopyRefused: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Changelog's page.
 * @param options what the frame shows
 * @param options.owner an Owner is signed in
 * @param options.whatsNext the page has a What's next? file
 * @param options.releases the releases, the fixtures' by default
 * @returns the render function
 */
function changelogFrame({ owner = false, whatsNext = true, releases = RELEASES }: { owner?: boolean; whatsNext?: boolean; releases?: readonly ChangelogRelease[] } = {}) {
  return (args: unknown) => () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        owner,
        themePreference: "system",
        systemTheme: "light",
        onSignIn: (args as { onSignIn: () => void }).onSignIn,
      })),
      h(ChangelogView, { releases }, {
        ...(whatsNext
          ? { "whats-next": whatsNextNotes }
          : {}),
        notes: ({ release }: { release: ChangelogRelease }) => (release.file as FixtureRelease).notes(),
        actions: ({ release }: { release: ChangelogRelease }) => h(ChangelogCopyLink, {
          version: release.version,
          onRefused: (args as { onCopyRefused: () => void }).onCopyRefused,
        }),
      }),
    ]),
    h(AppFooter, { version: VERSION }),
  ]));
}

/**
 * The release cards' versions, in the page's order.
 * @param canvasElement the story's canvas
 * @returns each card's anchor
 */
function versionsIn(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll("main > section[id]:not(#whats-next)"),
  ].map(section => section.id);
}

export const ClAReleases: Story = {
  name: "CL-a Releases",
  render: changelogFrame(),
  async play({ canvasElement, step }) {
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

    await step("What's next? first, then the releases newest first, Latest on the first only", () => {
      expect(canvas.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent?.trim())).toEqual([
        t("changelog.whatsNext.title"),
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

    await step("the rail: What's next? and each release, the first current, then the GitHub link", () => {
      const rail = within(canvas.getByRole("navigation", {
        name: t("changelog.rail.releases"),
      }));
      const links = rail.getAllByRole("link");
      expect(links.map(link => link.getAttribute("href"))).toEqual([
        "#whats-next",
        "#0.9.2",
        "#0.9.0",
        "#0.4.0",
      ]);
      expect(links.map(link => link.textContent)).toEqual([
        `${t("changelog.whatsNext.title")}${t("changelog.rail.comingUp")}`,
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
  },
};

// Deutsch (spec #483, #547, #641): the Changelog speaks the reader's language, the frame, the release notes and What's
// next? alike, the Releases' names stay English, the dates take German's form. The toolbar's language is German for this
// story alone, which runs in Showcase's light and dark, with axe.
export const ClAReleasesDeutsch: Story = {
  name: "CL-a Releases, Deutsch",
  globals: { locale: "de" },
  render: changelogFrame(),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);

    await step("the hero: its h1 and its line, in German", () => {
      expect(canvas.getByRole("heading", { level: 1, name: "Changelog" })).toBeVisible();
      expect(canvas.getByText("Alles Neue in Winnies, das Neueste zuerst.")).toBeVisible();
      expect(canvas.queryByText(/Everything new/)).toBeNull();
    });

    await step("What's next? and Latest in German, the versions as they are", () => {
      expect(canvas.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent?.trim())).toEqual([
        "Was kommt als Nächstes?",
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
        "Was kommt als Nächstes?Demnächst",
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

    await step("the release notes and What's next? in German, in the page's language, the names English", () => {
      const notes = within(canvas.getByRole("region", { name: "0.9.0" }));
      const line = notes.getByText("Das erste öffentliche Release. Mit Discord anmelden und los.");
      expect(line).toBeVisible();
      expect(line.closest("[lang]")?.getAttribute("lang")).toBe("de");
      expect(canvas.queryByText(/first public release/)).toBeNull();
      expect(within(canvas.getByRole("region", { name: "0.4.0" })).getByText("The spreadsheet era")).toBeVisible();
      const whatsNext = within(canvas.getByRole("region", { name: "Was kommt als Nächstes?" }));
      expect(whatsNext.getByText("Drei Dinge sind unterwegs.")).toBeVisible();
      expect(canvas.queryByText("Three things are on the way.")).toBeNull();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const ClASignedIn: Story = {
  name: "CL-a Signed in",
  render: changelogFrame({ owner: true }),
  async play({ canvasElement }) {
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
  },
};

export const ClANoWhatsNext: Story = {
  name: "CL-a Without What's next?",
  render: changelogFrame({ whatsNext: false }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.queryByRole("heading", {
      name: t("changelog.whatsNext.title"),
    })).toBeNull();
    expect(canvasElement.querySelector("#whats-next")).toBeNull();
    expect(versionsIn(canvasElement)).toEqual(["0.9.2", "0.9.0", "0.4.0"]);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/**
 * A release card's copy link.
 * @param canvasElement the story's canvas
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

// #466: a release's copy link, pressed. It reads "Copied!" with the check, Matcha, and shows no toast and no field.
// The 2 s timer that turns it back is not set, so the story ends on the pressed card whatever the runner's speed.
export const ClACopied: Story = {
  name: "CL-a Copied!",
  render: changelogFrame(),
  async play({ canvasElement }) {
    const writeText = fn(async (_text: string) => undefined);
    const set = window.setTimeout;
    window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
      ms === 2000
        ? 0
        : set(handler, ms, ...rest)) as typeof window.setTimeout;
    try {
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
    }
    finally {
      window.setTimeout = set;
    }

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// #466: the clipboard refuses, as on the Shared View: the link shows selected and ringed on a line of its own under the
// card's heading, and the card tells the page, whose sticky error toast names the key.
export const ClAClipboardFailure: Story = {
  name: "CL-a Clipboard failure",
  render: changelogFrame(),
  async play({ canvasElement, args }) {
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
      expect((args as { onCopyRefused: () => void }).onCopyRefused).toHaveBeenCalledOnce();
      expect(copyLinkOf(canvasElement, "0.9.0")).toBeVisible();
      await settled();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// #466: the rail follows the page. A scroll moves the mark to the section in view, and the rail sticks 24px under the
// top. A press on a rail link is a fragment navigation, which the story's runner cannot take: e2e presses it
// (`tests/e2e/changelog.spec.ts`).
export const ClARail: Story = {
  name: "CL-a Rail",
  render: changelogFrame(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const current = () => canvasElement.querySelector("[aria-current]")?.getAttribute("href");
    expect(current()).toBe("#whats-next");

    document.getElementById("0.9.0")!.scrollIntoView({ block: "start" });
    await waitFor(() => expect(current()).toBe("#0.9.0"));
    expect(canvas.getByRole("complementary", {
      name: t("changelog.rail.title"),
    }).getBoundingClientRect().top).toBe(24);

    document.getElementById("0.9.2")!.scrollIntoView({ block: "start" });
    await waitFor(() => expect(current()).toBe("#0.9.2"));
    window.scrollTo(0, 0);
    await waitFor(() => expect(current()).toBe("#whats-next"));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// #571: the rail in German with a release whose name is far too long for it. Every entry is three lines of one height
// (What's next? two); the long name and German's long What's next? stay inside their entries, cut with "…", their full
// words in the title and in the link's text.
const LONG_NAME = "Der große Mitternachtsmarathon der Bestzeitenjäger";

export const ClARailLongName: Story = {
  name: "CL-a Rail, long name, Deutsch",
  globals: { locale: "de" },
  render: changelogFrame({
    releases: changelogReleases([
      ...RELEASE_FILES,
      {
        ...RELEASE_FILES[1]!,
        version: "0.9.3",
        date: "2026-10-20",
        name: LONG_NAME,
      },
    ]),
  }),
  async play({ canvasElement, step }) {
    const rail = within(canvasElement).getByRole("navigation", { name: "Versionen" });
    const links = within(rail).getAllByRole("link");

    await step("every entry has one height", () => {
      expect(new Set(links.map(link => link.getBoundingClientRect().height)).size).toBe(1);
    });

    await step("the long name is one line, cut inside its entry, its full words in its title and the link's text", () => {
      const link = within(rail).getByRole("link", { name: /^0\.9\.3/ });
      expect(link).toHaveTextContent(`0.9.3${LONG_NAME}20.10.26`);
      const name = within(link).getByTitle(LONG_NAME);
      expect(name).toHaveTextContent(LONG_NAME);
      expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
      expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
      expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(link.getBoundingClientRect().right);
    });

    await step("every line of every entry carries its full words as its title, the date's too", () => {
      for (const link of links) {
        const lines = [
          ...link.querySelectorAll<HTMLElement>(":scope > span:last-child > span"),
        ];
        expect(lines.length).toBeGreaterThanOrEqual(2);
        for (const line of lines)
          expect(line).toHaveAttribute("title", line.textContent);
      }
    });

    await step("a release's name is muted like its date, unless it is the current entry", () => {
      for (const link of links.filter(link => link.querySelectorAll(":scope > span:last-child > span").length === 3)) {
        const [, name, date] = link.querySelectorAll<HTMLElement>(":scope > span:last-child > span");
        expect(getComputedStyle(name!).color).toBe(getComputedStyle(date!).color);
        if (!link.hasAttribute("aria-current"))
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
  },
};

// #466: a release's version waves per character on hover, and stands still under reduced motion.
export const ClAVersionWave: Story = {
  name: "CL-a Version wave",
  render: changelogFrame(),
  async play({ canvasElement, step }) {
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
  },
};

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

export const ClBNotFound: Story = {
  name: "CL-b Not found",
  render: (args: unknown) => () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        owner: false,
        themePreference: "system",
        systemTheme: "light",
        onSignIn: (args as { onSignIn: () => void }).onSignIn,
      })),
      h(FailingChangelog),
    ]),
    h(AppFooter, { version: VERSION }),
  ])),
  async play({ canvasElement, step }) {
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
  },
};

export const ClBNotFoundDeutsch: Story = {
  name: "CL-b Not found, Deutsch",
  globals: { locale: "de" },
  render: (args: unknown) => () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        owner: false,
        themePreference: "system",
        systemTheme: "light",
        language: "de",
        onSignIn: (args as { onSignIn: () => void }).onSignIn,
      })),
      h(FailingChangelog),
    ]),
    h(AppFooter, { version: VERSION }),
  ])),
  async play({ canvasElement }) {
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
  },
};
