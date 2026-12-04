import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ChangelogRelease } from "../../app/utils/changelog";
import type { FixtureRelease } from "../support/changelog-fixtures";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import ChangelogFailure from "../../app/components/changelog/changelog-failure.vue";
import ChangelogNav from "../../app/components/changelog/changelog-nav.vue";
import ChangelogView from "../../app/components/changelog/changelog-view.vue";
import { RELEASES, whatsNextNotes } from "../support/changelog-fixtures";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { VERSION } from "../support/shell-fixtures";
import { HoldClock, holdStill, innerOf, stillForThePicture, winniebertsIn } from "../support/winniebert-picture";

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
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Changelog's page.
 * @param options what the frame shows
 * @param options.signedIn an Owner is signed in
 * @param options.whatsNext the page has a What's next? file
 * @returns the render function
 */
function changelogFrame({ signedIn = false, whatsNext = true } = {}) {
  return (args: unknown) => () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        signedIn,
        themePreference: "system",
        systemTheme: "light",
        onSignIn: (args as { onSignIn: () => void }).onSignIn,
      })),
      h(ChangelogView, { releases: RELEASES }, {
        ...(whatsNext
          ? { "whats-next": whatsNextNotes }
          : {}),
        notes: ({ release }: { release: ChangelogRelease }) => (release.file as FixtureRelease).notes(),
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

    await step("the header: the wordmark to /, the theme control and Sign in with Discord", () => {
      const nav = within(canvas.getByRole("navigation", { name: "Main" }));
      expect(nav.getByRole("link", { name: /^winnies/ })).toHaveAttribute("href", "/");
      expect(nav.getByRole("button", { name: "Theme: Match system" })).toBeVisible();
      expect(nav.getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
      expect(nav.queryByRole("link", { name: "Open Workspace" })).toBeNull();
    });

    await step("the hero: its h1, its pitch and Winniebert at 230px", () => {
      expect(canvas.getByRole("heading", { level: 1, name: "Changelog" })).toBeVisible();
      expect(canvas.getByText(/^Everything new in Winnies, newest first\./)).toBeVisible();
      const winniebert = canvasElement.querySelector<HTMLElement>("[data-changelog-winniebert] [data-winniebert]")!;
      // The layout width: the breathing scales the box it draws.
      expect((winniebert.firstElementChild as HTMLElement).offsetWidth).toBe(230);
    });

    await step("What's next? first, then the releases newest first, Latest on the first only", () => {
      expect(canvas.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent?.trim())).toEqual([
        "What’s next?",
        "0.9.2",
        "0.9.0",
        "0.4.0",
      ]);
      expect(versionsIn(canvasElement)).toEqual(["0.9.2", "0.9.0", "0.4.0"]);
      expect(canvas.getAllByText("Latest", { exact: true })).toHaveLength(1);
      expect(within(canvas.getByRole("region", { name: "0.9.2" })).getByText("Latest", { exact: true })).toBeVisible();
    });

    await step("each card: its name if it has one and its date as dd.mm.yy in a time element", () => {
      const named = within(canvas.getByRole("region", { name: "0.9.2" }));
      expect(named.getByText("Lights out")).toBeVisible();
      expect(named.getByText("12.10.26").closest("time")).toHaveAttribute("datetime", "2026-10-12");

      const unnamed = canvas.getByRole("region", { name: "0.9.0" });
      expect(unnamed.querySelector("time")).toHaveTextContent("28.09.26");
      expect(unnamed.querySelector("time")!.previousElementSibling).toBeNull();
    });

    await step("the notes: headings, lists, links, code and bold", () => {
      const notes = within(canvas.getByRole("region", { name: "0.9.0" }));
      expect(notes.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent?.trim())).toEqual([
        "Winnies",
        "Challenges",
        "Timers and counters",
        "Sharing",
      ]);
      expect(notes.getByText("MM:SS").tagName).toBe("CODE");
      expect(notes.getByText("Winnie", { selector: "strong" })).toBeVisible();
      const link = within(canvas.getByRole("region", { name: "0.9.2" })).getByRole("link", { name: "#41" });
      expect(link).toHaveAttribute("target", "_blank");
      expect(within(canvas.getByRole("region", { name: "0.4.0" })).getAllByRole("listitem")).toHaveLength(3);
    });

    await step("Found a bug? Tell GitHub opens a new issue in a new tab", () => {
      const link = canvas.getByRole("link", { name: "Found a bug? Tell GitHub" });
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

export const ClASignedIn: Story = {
  name: "CL-a Signed in",
  render: changelogFrame({ signedIn: true }),
  async play({ canvasElement }) {
    const nav = within(within(canvasElement).getByRole("navigation", { name: "Main" }));
    expect(nav.getByRole("link", { name: "Open Workspace" })).toHaveAttribute("href", "/");
    expect(nav.queryByRole("button", { name: "Sign in with Discord" })).toBeNull();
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
    expect(canvas.queryByRole("heading", { name: "What’s next?" })).toBeNull();
    expect(canvasElement.querySelector("#whats-next")).toBeNull();
    expect(versionsIn(canvasElement)).toEqual(["0.9.2", "0.9.0", "0.4.0"]);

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
        signedIn: false,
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
    const card = canvas.getByRole("region", { name: "Changelog not found" });
    const status = within(card).getByRole("status");

    await step("the card in the page's main, its one h1, and no hero, rail or release", () => {
      expect(canvas.getByRole("main")).toContainElement(card);
      expect(canvas.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Changelog not found");
      expect(within(card).getByText(/^We went to fetch the release notes/)).toBeVisible();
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
      expect(within(card).getByRole("button", { name: "Try again" })).toBeVisible();
      expect(within(card).getByRole("link", { name: "Back to winnies" })).toHaveAttribute("href", "/");
      expect(card.textContent).not.toContain("CHANGELOG.md");
      expect(within(card).queryByRole("link", { name: /GitHub/ })).toBeNull();
      expect(status).toHaveTextContent("");
    });

    await step("a failed Try again says Still nothing… and shakes the card", async () => {
      await withMotion("full", async () => {
        await userEvent.click(within(card).getByRole("button", { name: "Try again" }));
        await waitFor(() => expect(status).toHaveTextContent("Still nothing…"));
        expect(card.getAnimations()).not.toHaveLength(0);
      });
      await settled();
    });

    await step("under reduced motion the line shows again without the shake", async () => {
      // Under the browser's own reduced motion the full-motion step above is skipped: count from what it left.
      const counter = canvasElement.querySelector("[data-failed-retries]")!;
      const after = String(Number(counter.getAttribute("data-failed-retries")) + 1);
      await withMotion("reduce", async () => {
        await userEvent.click(within(card).getByRole("button", { name: "Try again" }));
        await waitFor(() => expect(counter).toHaveAttribute("data-failed-retries", after));
        expect(status).toHaveTextContent("Still nothing…");
        expect(card.getAnimations()).toHaveLength(0);
      });
    });

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};
