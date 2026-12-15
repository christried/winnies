import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import StillRunningModal from "../../../app/components/winnie/still-running-modal.vue";
import { finish, parkPointer } from "../support/component-checks";
import { headingCss } from "../support/html";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { expectSheet, expectStackedActions } from "../support/phone";
import { t } from "../support/words";

// Still running? (#622, spec #603), which the hand-off doesn't have: the app's confirm dialog with the question's two
// answers. The dialog is presentational: the Workspace's container decides when it shows and takes the answers. Here a
// small harness plays that container and counts them.

const NAME = "Kitty vs. the World";
const NOW = Date.parse("2026-12-08T20:40:00.000Z");
const TODAY = "2026-12-08T20:05:00.000Z";
const TWO_DAYS_AGO = "2026-12-06T09:30:00.000Z";

/** What the harness hands out: the dialog's `open`, and what it was answered with so far. */
interface HarnessApi { open: () => void; answers: () => string[] }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "StillRunningHarness",
  props: {
    aloneSince: { type: String, required: true },
  },
  setup(props, { expose }) {
    const answers = ref<string[]>([]);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);

    /**
     * Takes an answer as the container does: the question goes.
     * @param answer which button was pressed
     */
    function answer(answer: string) {
      answers.value.push(answer);
      dialog.value?.close();
    }

    expose({
      open: () => dialog.value?.open(),
      answers: () => answers.value,
    });
    return () => h(StillRunningModal, {
      ref: dialog,
      name: NAME,
      aloneSince: props.aloneSince,
      now: NOW,
      timeZone: "UTC",
      onPause: () => answer("pause"),
      onKeep: () => answer("keep"),
      onClosed: () => answers.value.push("closed"),
    });
  },
});

const TRIGGER = "Open Still running?";

/**
 * The frame: the Workspace's place for the Winnie (its name on a panel, and the button that opens the dialog) behind the
 * dialog's scrim.
 * @param aloneSince since when only the Total Timer has run
 * @returns the page
 */
function frame(aloneSince: string) {
  return h("main", {
    style: "min-height:100vh;display:flex;flex-direction:column;align-items:stretch;gap:16px;padding:24px",
  }, [
    h("div", {
      style: "display:flex;align-items:center;justify-content:space-between;gap:16px;padding:24px 28px;"
        + "background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, NAME),
      h(UiButton, {
        onClick: () => current?.open(),
      }, () => TRIGGER),
    ]),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
      aloneSince,
    }),
  ]);
}

const dialogOf = (canvasElement: HTMLElement) => canvasElement.querySelector("dialog")!;

/**
 * Opens the dialog with the trigger and waits for its content.
 * @param canvasElement the part's container
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
  return within(canvasElement).findByRole("dialog", {
    name: t("workspace.stillRunning.title"),
  });
}

/**
 * Still running? in Minimal (spec #653, frame 26b): the head's disc is the empty state's, 44px, sunken, its timer muted;
 * the buttons have no lip.
 * @param dialog the open dialog
 */
async function checkMinimalStillRunning(dialog: HTMLElement) {
  expectMinimal();
  const disc = dialog.querySelector<HTMLElement>("[data-modal-disc]")!;
  // Once the dialog has risen to its full size
  await waitFor(() => expect(disc.getBoundingClientRect().width).toBe(44));
  const pause = within(dialog).getByRole("button", {
    name: t("workspace.stillRunning.pause"),
  });
  expect(getComputedStyle(pause).boxShadow).toMatch(/0px 0px 0px 1px inset$/);
}

describe("Shell/Still running?", () => {
  it("asked, alone since today", async () => {
    const canvasElement = await mount(() => frame(TODAY), { motion: {} });
    const dialog = await open(canvasElement);
    // In the document, not "visible": under full motion the card is still fading in.
    expect(within(dialog).getByRole("heading", { name: "Still running?" })).toBeInTheDocument();
    // No subtitle: the dialog asks its question and nothing more, so the Winnie's name is only the page's behind it.
    expect(dialog).not.toHaveTextContent(NAME);
    expect(dialog).toHaveTextContent("Only the Total Timer has been running since 20:05. No Challenge Timer is.");
    expect(dialog).toHaveTextContent("Pause stops the Winnie as of 20:05, so the time since doesn’t count.");
    // Keep running takes the first focus: a key meant for the page behind the question pauses nothing.
    const keep = within(dialog).getByRole("button", {
      name: t("workspace.stillRunning.keepRunning"),
    });
    await waitFor(() => expect(keep).toHaveFocus());
    expect(within(dialog).getByRole("button", { name: "Pause" })).toBeEnabled();
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();

    // Esc closes it without an answer of its own: the container reads that as Keep running.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(current?.answers()).toEqual(["closed"]);

    // Each button says its answer.
    await userEvent.click(within(await open(canvasElement)).getByRole("button", { name: "Keep running" }));
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    await userEvent.click(within(await open(canvasElement)).getByRole("button", { name: "Pause" }));
    await waitFor(() => expect(dialogOf(canvasElement).open).toBe(false));
    expect(current?.answers()).toEqual([
      "closed",
      "keep",
      "closed",
      "pause",
      "closed",
    ]);

    // The test ends on the open dialog.
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("asked, alone since another day", async () => {
    const canvasElement = await mount(() => frame(TWO_DAYS_AGO), { motion: {} });
    const dialog = await open(canvasElement);
    expect(dialog).toHaveTextContent("Only the Total Timer has been running since 06/12/26, 09:30. No Challenge Timer is.");
    expect(dialog).toHaveTextContent("Pause stops the Winnie as of 06/12/26, 09:30, so the time since doesn’t count.");
    await parkPointer();
    await finish(canvasElement);
  });

  // Still running? in German (spec #483): the question for an Owner who chose Deutsch. The trigger is the test's own fixture.
  it("asked, auf Deutsch", async () => {
    const canvasElement = await mount(() => frame(TODAY), {
      motion: {},
      globals: { locale: "de" },
    });
    await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: "Läuft noch?" });
    expect(dialog).toHaveTextContent("Seit 20:05 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
    expect(dialog).toHaveTextContent("Pausieren stoppt die Winnie ab 20:05 Uhr, die Zeit seitdem zählt dann nicht.");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Weiterlaufen lassen" })).toHaveFocus());
    expect(within(dialog).getByRole("button", { name: "Pausieren" })).toBeEnabled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("asked, alone since another day, auf Deutsch", async () => {
    const canvasElement = await mount(() => frame(TWO_DAYS_AGO), {
      motion: {},
      globals: { locale: "de" },
    });
    await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: "Läuft noch?" });
    expect(dialog).toHaveTextContent("Seit dem 06.12.26, 09:30 Uhr läuft nur noch der Gesamt-Timer, kein Challenge-Timer.");
    expect(dialog).toHaveTextContent("Pausieren stoppt die Winnie ab dem 06.12.26, 09:30 Uhr, die Zeit seitdem zählt dann nicht.");
    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone (20d-phone, D36; #674): a sheet docked to the bottom edge, Keep running over Pause, Pause lowest, nearest
  // the thumb.
  it("20d asked, phone", async () => {
    const canvasElement = await mount(() => frame(TODAY), { motion: {}, viewport: "phone" });
    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    expect(dialog).not.toHaveTextContent(NAME);
    expect(dialog).toHaveTextContent("Pause stops the Winnie as of 20:05, so the time since doesn’t count.");
    const keep = within(dialog).getByRole("button", { name: "Keep running" });
    await waitFor(() => expect(keep).toHaveFocus());
    expectStackedActions(card, [
      keep,
      within(dialog).getByRole("button", {
        name: t("workspace.stillRunning.pause"),
      }),
    ]);
    await parkPointer();
    await finish(canvasElement);
  });

  it("asked, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(() => frame(TODAY), { motion: {}, globals: MINIMAL_GLOBALS });
    await checkMinimalStillRunning(await open(canvasElement));
    await parkPointer();
    await finish(canvasElement);
  });

  it("asked, phone, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(() => frame(TODAY), { motion: {}, globals: MINIMAL_GLOBALS, viewport: "phone" });
    const dialog = await open(canvasElement);
    await expectSheet(dialog);
    await checkMinimalStillRunning(dialog);
    await parkPointer();
    await finish(canvasElement);
  });
});
