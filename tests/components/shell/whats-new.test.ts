import type { ChangelogRelease } from "../../../app/utils/changelog";
import type { FixtureRelease } from "../support/changelog-fixtures";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, onMounted, ref } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import WhatsNewModal from "../../../app/components/whats-new/whats-new-modal.vue";
import { unseenReleases } from "../../../shared/utils/release-seen";
import { RELEASES } from "../support/changelog-fixtures";
import { expectHalo, expectHaloUnclipped, expectQuietAfter, finish, parkPointer } from "../support/component-checks";
import { headingCss } from "../support/html";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { expectSheet, expectStackedActions } from "../support/phone";
import { inLanguage, t } from "../support/words";

// What's new (#631, spec #640), which the handoff doesn't have: the app's dialog with Winniebert and one card per Release
// the Owner hasn't seen, newest first, each with its version, name, date and notes. The dialog is presentational: the
// Workspace's and the Profile's container decides when it opens and marks the newest Release it showed as seen. Here a
// small harness plays that container, opens it as a page load does, and counts how it was closed. The Releases are the
// Changelog's fixtures, written in English and in German as the release files are.

/** The newest Release alone: the Owner had seen the one before it, or none (an account from before 1.6.2). */
const ONE = unseenReleases(null, RELEASES);
/** Three Releases the Owner missed, the middle one without a name. */
const THREE = unseenReleases("0.1.0", RELEASES);

/** What the harness hands out: the dialog's `open`, and how it was closed so far. */
interface HarnessApi { open: () => void; heard: () => string[] }

let current: HarnessApi | null = null;

/**
 * The container's part: shows the Releases, opens the dialog once it is mounted, as a page load does, and hears it close.
 * @param releases the unseen Releases, newest first
 * @returns the harness
 */
function harness(releases: readonly ChangelogRelease[]) {
  return defineComponent({
    name: "WhatsNewHarness",
    setup(_props, { expose }) {
      const heard = ref<string[]>([]);
      const dialog = ref<{ open: () => void } | null>(null);
      expose({
        open: () => dialog.value?.open(),
        heard: () => heard.value,
      });
      onMounted(() => dialog.value?.open());
      return () => h(WhatsNewModal, {
        ref: dialog,
        releases,
        onChangelog: () => heard.value.push("changelog"),
        onClosed: () => heard.value.push("closed"),
      }, {
        notes: ({ release }: { release: ChangelogRelease }) => (release.file as FixtureRelease).notes(),
      });
    },
  });
}

const TRIGGER = "Open What's new";

/**
 * The frame: the page's place for the Workspace (a heading on a panel, and a button that opens the dialog again) behind
 * the dialog's scrim.
 * @param releases the unseen Releases, newest first
 * @returns the render function
 */
function frame(releases: readonly ChangelogRelease[]) {
  const Harness = harness(releases);
  return () => () => h("main", {
    style: "min-height:100vh;display:flex;flex-direction:column;align-items:stretch;gap:16px;padding:24px",
  }, [
    h("div", {
      style: "display:flex;align-items:center;justify-content:space-between;gap:16px;padding:24px 28px;"
        + "background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, "My Winnies"),
      h(UiButton, {
        onClick: () => current?.open(),
      }, () => TRIGGER),
    ]),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
    }),
  ]);
}

const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;

/**
 * The open dialog, found by its name.
 * @param canvasElement the part's container
 * @returns the dialog
 */
function openDialog(canvasElement: HTMLElement) {
  return within(canvasElement).findByRole("dialog", {
    name: t("whatsNew.title"),
  });
}

/**
 * Opens the dialog again with the page's button.
 * @param canvasElement the part's container
 * @returns the dialog
 */
async function reopen(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
  return openDialog(canvasElement);
}

/**
 * Waits for the dialog to have closed.
 * @param canvasElement the part's container
 */
async function closed(canvasElement: HTMLElement) {
  await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
}

/**
 * The Release cards, in the dialog's order.
 * @param dialog the dialog
 * @returns each card's version, as its heading names it
 */
function versionsIn(dialog: HTMLElement) {
  return within(dialog).getAllByRole("heading", { level: 3 }).filter(heading => heading.closest("section")?.getAttribute("aria-labelledby") === heading.id).map(heading => heading.textContent?.trim());
}

/**
 * A Release's card.
 * @param dialog the dialog
 * @param version its version
 * @returns the card
 */
function cardOf(dialog: HTMLElement, version: string) {
  return within(dialog).getByRole("region", { name: version });
}

/**
 * What's new in Minimal (spec #653, frame 26g): no Winniebert; the head's disc, 44px and sunken, carries the campaign
 * icon; the card has 20px corners.
 * @param dialog the open dialog
 */
async function checkMinimalWhatsNew(dialog: HTMLElement) {
  expectMinimal();
  const disc = dialog.querySelector<HTMLElement>("[data-modal-disc]")!;
  // Once the dialog has risen to its full size
  await waitFor(() => expect(disc.getBoundingClientRect().width).toBe(44));
  expect(disc.querySelector("svg")).not.toBeNull();
}

/**
 * The checks of one Release's dialog, in English and in German.
 * @param canvasElement the part's container
 */
async function oneRelease(canvasElement: HTMLElement) {
  // It opens by itself, as on a page load, and takes the focus: Got it, which a key meant for the page closes on.
  const dialog = await openDialog(canvasElement);
  expect(within(dialog).getByRole("heading", {
    level: 2,
    name: t("whatsNew.title"),
  })).toBeInTheDocument();
  const gotIt = within(dialog).getByRole("button", {
    name: t("whatsNew.gotIt"),
  });
  await waitFor(() => expect(gotIt).toHaveFocus());

  // The newest Release: its version, name and date in the language's form, and its notes in the test's language.
  expect(versionsIn(dialog)).toEqual(["0.9.2"]);
  const card = cardOf(dialog, "0.9.2");
  expect(card).toHaveTextContent("Lights out");
  expect(within(card).getByText(inLanguage({ en: "12/10/26", de: "12.10.26" })).closest("time")).toHaveAttribute("datetime", "2026-10-12");
  expect(card).toHaveTextContent(inLanguage({ en: "Dark theme.", de: "Dunkles Design." }));

  // Full changelog leads to the Changelog.
  expect(within(dialog).getByRole("link", {
    name: t("whatsNew.fullChangelog"),
  })).toHaveAttribute("href", "/changelog");

  // Got it closes it.
  await userEvent.click(gotIt);
  await closed(canvasElement);
  // Escape closes it, and so does a click on the scrim.
  await reopen(canvasElement);
  await userEvent.keyboard("{Escape}");
  await closed(canvasElement);
  await reopen(canvasElement);
  await userEvent.click(canvasElement.querySelector<HTMLElement>("[data-scrim]")!);
  await closed(canvasElement);
  // And the close button. Every way says the same: the dialog has closed, and the container marks it seen.
  await userEvent.click(within(await reopen(canvasElement)).getByRole("button", {
    name: t("common.close"),
  }));
  await closed(canvasElement);
  expect(current?.heard()).toEqual(["closed", "closed", "closed", "closed"]);

  // The test ends on the open dialog.
  await reopen(canvasElement);
  await parkPointer();
  await finish(canvasElement);
}

/**
 * The checks of three Releases' dialog, in English and in German.
 * @param canvasElement the part's container
 */
async function threeReleases(canvasElement: HTMLElement) {
  const dialog = await openDialog(canvasElement);

  // Newest first, each a card of its own; the one without a name has its version and date.
  expect(versionsIn(dialog)).toEqual(["0.9.2", "0.9.0", "0.4.0"]);
  expect(cardOf(dialog, "0.4.0")).toHaveTextContent("The spreadsheet era");
  expect(cardOf(dialog, "0.9.0")).toHaveTextContent(inLanguage({ en: "28/09/26", de: "28.09.26" }));
  expect(cardOf(dialog, "0.9.0")).toHaveTextContent(inLanguage({ en: "The first public release.", de: "Das erste öffentliche Release." }));

  // Full changelog closes it too, on its way to the Changelog (the test keeps the page where it is).
  const link = within(dialog).getByRole("link", {
    name: t("whatsNew.fullChangelog"),
  });
  link.addEventListener("click", event => event.preventDefault(), { once: true });
  await userEvent.click(link);
  await closed(canvasElement);
  expect(current?.heard()).toEqual(["changelog", "closed"]);

  // With Reduce motion it appears without motion.
  await expectQuietAfter(async () => {
    await reopen(canvasElement);
  });

  await parkPointer();
  await finish(canvasElement);
}

describe("Shell/What's new", () => {
  it("one Release", async () => {
    const canvasElement = await mount(frame(ONE)(), { motion: {} });
    await oneRelease(canvasElement);
  });

  it("three Releases", async () => {
    const canvasElement = await mount(frame(THREE)(), { motion: {} });
    await threeReleases(canvasElement);
  });

  // What's new in German (spec #483): the dialog for an Owner who chose Deutsch, with the Releases' notes in German and
  // their names in English. The trigger is the test's own fixture.
  it("one Release, auf Deutsch", async () => {
    const canvasElement = await mount(frame(ONE)(), {
      motion: {},
      globals: { locale: "de" },
    });
    await oneRelease(canvasElement);
  });

  it("three Releases, auf Deutsch", async () => {
    const canvasElement = await mount(frame(THREE)(), {
      motion: {},
      globals: { locale: "de" },
    });
    await threeReleases(canvasElement);
  });

  // On a phone (20e-phone, D36; #674): a sheet docked to the bottom edge, Full changelog over Got it, Got it lowest.
  it("20e one Release, phone", async () => {
    const canvasElement = await mount(frame(ONE)(), { motion: {}, viewport: "phone" });
    const dialog = await openDialog(canvasElement);
    const card = await expectSheet(dialog);
    const gotIt = within(dialog).getByRole("button", {
      name: t("whatsNew.gotIt"),
    });
    await waitFor(() => expect(gotIt).toHaveFocus());
    expectStackedActions(card, [
      within(dialog).getByRole("link", {
        name: t("whatsNew.fullChangelog"),
      }),
      gotIt,
    ]);
    // The focused Got it (28c-phone) shows Halo round the whole button, lip included, and nothing round it cuts it off.
    within(dialog).getByRole("link", {
      name: t("whatsNew.fullChangelog"),
    }).focus();
    await userEvent.tab();
    expect(gotIt).toHaveFocus();
    expect(gotIt.matches(":focus-visible")).toBe(true);
    expectHalo(gotIt);
    // The sheet may still be rising: the check holds once it is in place.
    await waitFor(() => expectHaloUnclipped(gotIt), { timeout: 3000 });
    await userEvent.click(gotIt);
    await closed(canvasElement);
    expect(current?.heard()).toEqual(["closed"]);
    await reopen(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("20e three Releases, phone", async () => {
    const canvasElement = await mount(frame(THREE)(), { motion: {}, viewport: "phone" });
    const dialog = await openDialog(canvasElement);
    const card = await expectSheet(dialog);
    // Got it stays in view under three long Releases.
    const gotIt = within(dialog).getByRole("button", {
      name: t("whatsNew.gotIt"),
    });
    expect(gotIt.getBoundingClientRect().bottom).toBeLessThanOrEqual(card.getBoundingClientRect().bottom);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  });

  it("one Release, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(frame(ONE)(), { motion: {}, globals: MINIMAL_GLOBALS });
    const dialog = await openDialog(canvasElement);
    await checkMinimalWhatsNew(dialog);
    expect(getComputedStyle(dialog.querySelector<HTMLElement>("[data-card]")!).borderRadius).toBe("20px");
    await parkPointer();
    await finish(canvasElement);
  });

  it("one Release, phone, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(frame(ONE)(), { motion: {}, globals: MINIMAL_GLOBALS, viewport: "phone" });
    const dialog = await openDialog(canvasElement);
    const card = await expectSheet(dialog);
    await checkMinimalWhatsNew(dialog);
    expect(getComputedStyle(card).borderTopLeftRadius).toBe("20px");
    await parkPointer();
    await finish(canvasElement);
  });
});
