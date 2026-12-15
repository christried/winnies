import type { Mock } from "vitest";
import type { SharedWinnie } from "../../../app/utils/shared-view";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, provide, shallowRef } from "vue";
import SharedFreshnessLine from "../../../app/components/shared/shared-freshness-line.vue";
import SharedReconnectBanner from "../../../app/components/shared/shared-reconnect-banner.vue";
import SharedView from "../../../app/components/shared/shared-view.vue";
import { freshnessLine } from "../../../app/utils/freshness-line";
import { reconnectBanner } from "../../../app/utils/reconnect-banner";
import { cheerClockKey } from "../../../app/utils/winniebert";
import { expectPopoverClosed, finish, parkPointer, settled, withClipboard } from "../support/component-checks";
import { createFakeClock } from "../support/fake-clock";
import { i18n } from "../support/i18n";
import { expectMinimal, MINIMAL_GLOBALS, stateMarksOf } from "../support/minimal";
import { frames, particleCount, withMotion } from "../support/motion-play";
import { FAKE_START } from "../support/motion-surface";
import { mount } from "../support/mount";
import { noteShown } from "../support/note-checks";
import { moodOf, rowOf } from "../support/run-rows";
import { changed, SHARED_COMPLETE, SHARED_EMPTY, SHARED_LOSSES, SHARED_LOSSES_OFF, SHARED_NOTES, SHARED_OVERSHOOT, SHARED_PAUSED, SHARED_SAMPLE } from "../support/shared-fixtures";
import { sharedFrame, sharedPage } from "../support/shared-frame";
import { OWNER, SHARE_URL } from "../support/shell-fixtures";
import { step } from "../support/step";
import { expectTooltip } from "../support/tooltip";
import { colourOf } from "../support/ui-kit";
import { holdStill } from "../support/winniebert-picture";
import { endsWith, startsWith, t } from "../support/words";

// The Shared View's frames (spec #432; `17b-mid-run-updated-just-now-*.jpg`): the page as `layouts/shared.vue` and
// `pages/s/[segment]/index.vue` lay it out, from the fixtures, with the freshness line under the list (#437). The
// header holds Copy link (#442) and the layout's toast stack stands over the page. The clock stands still at the
// fixtures' start, so the Total Timer reads 14:32:07 and Elden Ring's Challenge Timer 3:12:44. Winniebert sits in the
// summary in the Winnie's Mood (#537): Grumpy on the sample, whose running Challenge has 3:12:44 on its timer.

type Spy = Mock;

interface Spied { onTheme: Spy; onMotion: Spy; onRetry: Spy }

const spied = (args: unknown) => args as Spied;

/**
 * Winniebert in the summary of the test's page.
 * @param canvasElement the test's canvas
 * @returns his outer wrapper
 */
const winniebertOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-hero] [data-winniebert]");

/** The first Challenge's snapshot: the empty Winnie, and then the next one. */
const firstChallenge = shallowRef<SharedWinnie>(SHARED_EMPTY);

/**
 * The Copy link button of the test's page.
 * @param canvasElement the test's canvas
 * @returns the button
 */
function copyLinkButton(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("button", {
    name: t("shared.copyLink.copy"),
  });
}

/** The Share Link's field, shown only when the clipboard refused. */
const linkField = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-share-link]");

/**
 * Presses Copy link on a clipboard that takes the link, and holds "Copied!" for the picture: the 2 s timer that would
 * turn the button back is not set, so the test ends on frame 17f whatever the runner's speed.
 * @param canvasElement the test's canvas
 * @param run what happens after the press
 */
async function pressCopyLinkAndHold(canvasElement: HTMLElement, run: () => Promise<void>) {
  const set = window.setTimeout;
  window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
    ms === 2000
      ? 0
      : set(handler, ms, ...rest)) as typeof window.setTimeout;
  try {
    await withClipboard({
      writeText: vi.fn(async () => undefined),
    }, async () => {
      await userEvent.click(copyLinkButton(canvasElement));
      await run();
    });
  }
  finally {
    window.setTimeout = set;
  }
}

/** The handoff's `--dur-cheer`: how long a Boop holds the Cheer face, also under reduced motion. */
const CHEER_MS = 1800;

/** The Boop test's clock for the Cheer face: the render makes it, the test moves it. */
let cheerClock = createFakeClock();

/** Frame 17c's snapshot: the sample, and then the next one. */
const update = shallowRef<SharedWinnie>(SHARED_SAMPLE);

/** The Losses frame's snapshot, and then the next one. */
const lossUpdate = shallowRef<SharedWinnie>(SHARED_LOSSES);

/**
 * Frame 09b (`09b-note-on-shared-view-light.jpg`, #582): Elden Ring's note pinned open on the mid-run page. The popover
 * holds the note and its close button and names no Owner (#184). Super Mario 64 has a note too; Celeste has none.
 * @param canvasElement the test's canvas
 */
async function pinEldenRingsNote(canvasElement: HTMLElement) {
  const elden = SHARED_NOTES.challenges.find(c => c.game === "Elden Ring")!;
  const pill = within(rowOf(canvasElement, "Elden Ring")).getByRole("button", {
    name: t("shared.list.note", { note: elden.note! }),
  });
  expect(pill).toHaveTextContent(t("shared.list.noteWord"));
  expect(within(rowOf(canvasElement, "Super Mario 64")).getByRole("button")).toHaveTextContent(t("shared.list.noteWord"));
  expect(within(rowOf(canvasElement, "Celeste")).queryByRole("button")).toBeNull();
  await userEvent.click(pill);
  const note = await noteShown();
  expect(note).toHaveAttribute("role", "note");
  expect(note.querySelector("[data-note-text]")!.textContent).toBe(elden.note);
  expect(within(note).getByRole("button", {
    name: t("shared.list.closeNote"),
  })).toBeVisible();
  expect(canvasElement.ownerDocument.body.textContent).not.toContain(OWNER.name);
  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}

// The Shared View on a phone (spec #165 stories 29 to 39, #672; frames 17b-phone, 17c-phone, 17e-phone, 17h-phone,
// 17i-phone and 6a-09b-phone): the header in one 70px row with every action in reach, the summary in one column, and
// rows whose game and Variant wrap in full, with their chips on one wrapping line and the Challenge Timer at the
// right. Nothing scrolls sideways at 390px.

/** Long content on a phone: Celeste with a game and a Variant of the full 80 characters, and two notes. */
const PHONE_LONG: SharedWinnie = changed(
  changed(SHARED_LOSSES, "Celeste", {
    game: "The Legend of Heroes: Trails of Cold Steel IV – The End of Saga (Nightmare Mode)",
    spec: "Every boss on Nightmare without upgrades, healing items, summons or a lone death",
  }),
  "Elden Ring",
  { note: "Bleed build only. Chat voted no Mimic Tear either,\nso it’s just me and my ego." },
);

const PHONE_LONG_GAME = "The Legend of Heroes: Trails of Cold Steel IV – The End of Saga (Nightmare Mode)";

/**
 * Checks the floor of the phone: the page is 390px wide and nothing in it runs past its right edge.
 * @param canvasElement the test's canvas
 */
function expectPhoneFloor(canvasElement: HTMLElement) {
  expect(document.documentElement.clientWidth).toBe(390);
  expect(document.documentElement.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(390);
  for (const part of canvasElement.querySelectorAll<HTMLElement>("header, [data-hero], li, [data-freshness]"))
    expect(part.getBoundingClientRect().right, "runs past the screen").toBeLessThanOrEqual(390.5);
}

/**
 * The controls a Viewer sees in the header, left to right.
 * @param canvasElement the test's canvas
 * @returns the visible buttons
 */
function headerButtons(canvasElement: HTMLElement) {
  return within(canvasElement.querySelector("header")!).getAllByRole("button").filter(button => button.checkVisibility());
}

/**
 * The test's canvas, as Testing Library queries it.
 * @param canvasElement the test's canvas
 * @returns the queries
 */
function canvas(canvasElement: HTMLElement) {
  return within(canvasElement);
}

// The Shared View in Minimal (spec #653, #718; frames 26e and 26e-phone): the Viewer's own Look, whatever the Owner chose.
// Broadcast's overrides sit on Minimal's values: no Winniebert and no Face; the summary's pill says where the Winnie
// stands; each row's Face slot holds its state mark, and every row says its state on a chip, on a desktop too; Complete
// is the calm `done` card.

/** The sample Winnie never started: every Challenge at 00:00, none Won. */
const SHARED_NOT_STARTED: SharedWinnie = {
  ...SHARED_SAMPLE,
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  challenges: SHARED_SAMPLE.challenges.map(c => ({
    ...c,
    status: "todo",
    accumulatedSeconds: 0,
    runningSince: null,
    count: 0,
  })),
};

/**
 * The summary's state pills that show.
 * @param canvasElement the test's canvas
 * @returns their texts
 */
function shownSummaryPills(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero] [data-state]:not([role=timer])"),
  ].filter(pill => pill.checkVisibility()).map(pill => pill.textContent.trim());
}

/**
 * The row's own box: its surface, inside its list item.
 * @param row the list item
 * @returns the surface
 */
const surfaceOf = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-mid] > div")!;

/**
 * Checks frame 26e's Mid-run, at either width: Minimal with no Winniebert and no Face, the summary's pill Running,
 * the rows' marks and chips, no glow and no ★ sticker, Minimal's corners on the rows.
 * @param canvasElement the test's canvas
 * @param rowRadius the rows' corners: 16px on a desktop, 14px on a phone
 */
function checkMinimalMidRun(canvasElement: HTMLElement, rowRadius: string) {
  expectMinimal(canvasElement);
  expect(shownSummaryPills(canvasElement)).toEqual([
    t("profile.winnies.state.running"),
  ]);
  const marks = stateMarksOf(canvasElement);
  expect(marks).toEqual(SHARED_SAMPLE.challenges.map(c => c.status === "won"
    ? "won"
    : c.runningSince
      ? "running"
      : ""));
  for (const mark of canvasElement.querySelectorAll<HTMLElement>("[data-state-mark]"))
    expect(mark.getBoundingClientRect().width).toBe(24);
  expect(canvasElement.querySelector("[data-ring]"), "the running row's glow").toBeNull();
  expect(canvasElement.querySelector("[data-sticker]"), "the Won row's sticker").toBeNull();
  const chipOf = (game: string) => rowOf(canvasElement, game).querySelector<HTMLElement>("[data-status-chip]")!;
  expect(chipOf("Elden Ring")).toHaveTextContent(t("shared.list.status.running"));
  expect(chipOf("Super Mario 64")).toHaveTextContent(t("shared.list.status.paused"));
  expect(chipOf("Celeste")).toHaveTextContent(t("shared.list.status.notStarted"));
  expect(chipOf("Hollow Knight")).toHaveTextContent(t("shared.list.status.won"));
  for (const li of within(canvasElement).getAllByRole("listitem")) {
    expect(li.querySelector("[data-status-chip]")!.checkVisibility(), "a row without its chip").toBe(true);
    expect(getComputedStyle(surfaceOf(li)).borderRadius).toBe(rowRadius);
  }
  // The running row is its 2px ring alone, with no lip and no drop under it; a Won row its 1px line.
  expect(getComputedStyle(surfaceOf(rowOf(canvasElement, "Elden Ring"))).boxShadow).toMatch(/^rgb\([^)]*\) 0px 0px 0px 2px$/);
  expect(getComputedStyle(surfaceOf(rowOf(canvasElement, "Hollow Knight"))).boxShadow).toMatch(/^rgb\([^)]*\) 0px 0px 0px 1px$/);
  expect(canvas(canvasElement).queryByRole("button", {
    name: t("common.boopWinniebert"),
  })).toBeNull();
}

/**
 * Checks frame 26e's Complete, at either width: the `done` card under the summary, its trophy in a 52px disc that
 * stands still, the same title and line and a 1px line in the Complete colour; the summary's pill says Complete.
 * @param canvasElement the test's canvas
 * @param radius the card's corners: 20px on a desktop, 16px on a phone
 */
function checkMinimalComplete(canvasElement: HTMLElement, radius: string) {
  expectMinimal(canvasElement);
  expect(shownSummaryPills(canvasElement)).toEqual([
    t("profile.winnies.state.complete"),
  ]);
  const region = canvas(canvasElement).getByRole("region", {
    name: t("workspace.complete.label"),
  });
  const card = within(region);
  expect(card.getByRole("heading", {
    level: 2,
    name: t("workspace.complete.title"),
  })).toBeVisible();
  expect(card.getByText(t("shared.complete.line", { count: 8, time: "14:31:57" }, 8))).toBeVisible();
  expect(getComputedStyle(region).boxShadow).toMatch(/0px 0px 0px 1px inset$/);
  expect(getComputedStyle(region).borderRadius).toBe(radius);
  const disc = region.querySelector<HTMLElement>("[aria-hidden=\"true\"]")!;
  expect(disc.getBoundingClientRect().width).toBe(52);
  expect(disc.getAnimations(), "the trophy wobbles").toHaveLength(0);
  expect(card.queryAllByRole("button")).toHaveLength(0);
  expect(stateMarksOf(canvasElement).every(mark => mark === "won")).toBe(true);
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

/** What every test passes its part, with fresh spies each time. */
function metaArgs() {
  return {
    onTheme: vi.fn(),
    onMotion: vi.fn(),
    onRetry: vi.fn(),
  };
}

describe("Shared/Frames", {
  tags: ["frame:broadcast"],
}, () => {
  it("17b Mid-run", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { motion: MOTION });
    const canvas = within(canvasElement);

    await step("the header says View only, with the theme control and no Workspace control", () => {
      expect(canvas.getByText(t("shared.header.viewOnly"))).toBeVisible();
      expect(canvas.getByRole("button", {
        name: t("settings.name"),
      })).toBeVisible();
      // Copy link, the theme button and Boop Winniebert (#537) are the page's only buttons.
      expect(canvas.getAllByRole("button").map(b => b.textContent?.trim() || b.getAttribute("aria-label"))).toEqual([
        t("shared.copyLink.copy"),
        t("settings.name"),
        t("common.boopWinniebert"),
      ]);
      expect(canvas.queryAllByRole("switch")).toHaveLength(0);
    });

    await step("the summary, and the heading standing alone", () => {
      const hero = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
      expect(hero.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
      expect(hero.queryByText(/^created /)).toBeNull();
      expect(hero.getByText(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }))).toBeVisible();
      expect(hero.getByRole("timer", {
        name: startsWith(t("ui.timer.total")),
      })).toHaveTextContent(endsWith(`, ${t("ui.timer.state.running")}`));
      expect(hero.queryByText(t("ui.timer.total"))).toBeNull();
      expect(canvas.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
      expect(canvas.queryByText("8 Challenges")).toBeNull();
      expect(canvasElement.textContent).not.toContain(OWNER.name);
    });

    await step("Winniebert sits in the summary in the Winnie's Mood, as the Owner sees him", () => {
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "grumpy");
      expect(canvasElement.querySelectorAll("[data-winniebert]")).toHaveLength(1);
    });

    await step("the freshness line reads Updated just now", () => {
      const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
      expect(line).toHaveAttribute("data-tone", "fresh");
      expect(within(line).getByText(t("shared.freshness.justNow"))).toBeVisible();
    });

    await step("a row per Challenge in the Workspace's order, each with its Face", async () => {
      await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
      const games = canvas.getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
      expect(games).toEqual(SHARED_SAMPLE.challenges.map(c => c.game));
      for (const c of SHARED_SAMPLE.challenges)
        expect(moodOf(rowOf(canvasElement, c.game)), c.game).toBeTruthy();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17i (`17i-complete-*.jpg`): the resting Complete, as a load or a reload shows it. C05 itself is played in
  // `Motion/Shared Complete`; the ring it shows fades out, so the resting page is the card, 100% and every Face in
  // Party. No "Complete" pill (#499).
  it("17i Complete", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_COMPLETE)(args), { motion: MOTION });
    const canvas = within(canvasElement);

    await step("the summary reads Complete at 100%, its gold ring hidden", () => {
      const hero = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
      expect(hero.getByText(t("workspace.summary.progressLine", { won: 8, total: 8, percent: 100 }))).toBeVisible();
      expect(hero.getByRole("timer", {
        name: startsWith(t("ui.timer.total")),
      })).toHaveTextContent(endsWith(`, ${t("ui.timer.state.complete")}`));
      expect(getComputedStyle(canvasElement.querySelector("[data-complete-ring]")!).opacity).toBe("0");
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "party");
    });

    await step("the Complete card under the summary, naming no Owner", () => {
      const card = within(canvas.getByRole("region", {
        name: t("workspace.complete.label"),
      }));
      expect(card.queryByText("Complete", { exact: true })).toBeNull();
      expect(card.getByRole("heading", {
        level: 2,
        name: t("workspace.complete.title"),
      })).toBeVisible();
      expect(card.getByText(t("shared.complete.line", { count: 8, time: "14:31:57" }, 8))).toBeVisible();
      expect(canvasElement.textContent).not.toContain(OWNER.name);
    });

    await step("every Face is in Party", async () => {
      await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_COMPLETE.challenges.length));
      for (const c of SHARED_COMPLETE.challenges)
        expect(moodOf(rowOf(canvasElement, c.game)), c.game).toBe("party");
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17h (`17h-no-challenges-*.jpg`, #436): a Winnie with no Challenges. "Nothing to watch yet" stands where the rows
  // go, naming no Owner; the Total Timer reads 00:00, no state pill shows and the heading carries no count.
  // An empty Winnie is not Complete, so no Complete card shows. The freshness line runs as it does on any page.
  it("17h No Challenges", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_EMPTY)(args), { motion: MOTION });
    const canvas = within(canvasElement);

    await step("the summary reads 00:00, No Challenges yet and no state pill, and the heading carries no count", () => {
      const hero = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
      expect(hero.getByRole("heading", { level: 1, name: "Speedrun Saturday" })).toBeVisible();
      expect(hero.getByRole("timer", {
        name: startsWith(t("ui.timer.total")),
      })).toHaveTextContent("00:00");
      expect(hero.getByText(t("workspace.summary.noChallenges"))).toBeVisible();
      expect(canvasElement.querySelectorAll("[data-hero] [data-state]:not([role=timer])")).toHaveLength(0);
      expect(canvas.queryByText("0 Challenges")).toBeNull();
      expect(winniebertOf(canvasElement)).toHaveAttribute("data-mood", "ready");
    });

    await step("the empty state stands where the rows go, with no Owner, no list and no Complete card", () => {
      const empty = within(canvasElement.querySelector<HTMLElement>("[data-shared-empty]")!);
      expect(empty.getByRole("heading", {
        level: 3,
        name: t("shared.empty.title"),
      })).toBeVisible();
      expect(empty.getByText(t("shared.empty.body"))).toBeVisible();
      expect(canvas.queryByRole("list", { name: "Challenges" })).toBeNull();
      expect(canvas.queryByRole("region", {
        name: t("workspace.complete.label"),
      })).toBeNull();
      expect(canvasElement.textContent).not.toContain(OWNER.name);
    });

    await step("the freshness line reads Updated just now", () => {
      expect(within(canvasElement.querySelector<HTMLElement>("[data-freshness]")!).getByText(t("shared.freshness.justNow"))).toBeVisible();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // A poll brings the first Challenge: the empty state leaves and the row is there, and the heading still without a count.
  // It ends on a list of one row, which no frame draws.
  it("first Challenge arrives", async () => {
    const args = {
      ...metaArgs(),
    };
    firstChallenge.value = SHARED_EMPTY;
    const canvasElement = await mount(sharedFrame(() => firstChallenge.value)(args), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(canvasElement.querySelector("[data-shared-empty]")).not.toBeNull();

    await step("the empty state leaves and the Challenge's row shows", async () => {
      await withMotion("reduce", async () => {
        firstChallenge.value = {
          ...SHARED_EMPTY,
          challenges: SHARED_SAMPLE.challenges.slice(0, 1),
        };
        await waitFor(() => expect(canvasElement.querySelector("[data-shared-empty]")).toBeNull());
        expect(canvas.getAllByRole("listitem")).toHaveLength(1);
        expect(canvas.queryByText("1 Challenge")).toBeNull();
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17d: no answer for 47 s. The line is Butter with a clock; the timers keep counting from the last snapshot.
  it("17d Updated 47s ago", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount((sharedFrame(SHARED_SAMPLE, t => freshnessLine(t, 47_000, "live")))(args), { motion: MOTION });
    const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
    expect(line).toHaveAttribute("data-tone", "stale");
    expect(within(line).getByText(t("shared.freshness.seconds", { seconds: 47 }))).toBeVisible();
    expect(within(line).getByText(t("shared.freshness.staleDetail"))).toBeVisible();
    // A screen reader never hears the seconds or the stale state.
    expect(line.closest("[aria-live], [role=status]")).toBeNull();
    expect(line.querySelector("[aria-live], [role=status]")).toBeNull();
    await waitFor(() => expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // The settings popover in the header is R3a's theme popover (#397) with the language (spec #483): a pick is reported inside the theme reveal, the Reduce motion switch
  // at once. It ends closed, on frame 17b.
  it("theme popover", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { motion: MOTION });
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", {
      name: t("settings.name"),
    });
    await userEvent.click(trigger);
    const popover = await canvas.findByRole("group", {
      name: t("settings.name"),
    });
    await settled();
    await userEvent.click(within(popover).getByRole("radio", {
      name: t("settings.theme.dark"),
    }));
    await waitFor(() => expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark"), { timeout: 3000 });
    await userEvent.click(within(popover).getByRole("switch", {
      name: t("settings.reduceMotion.label"),
    }));
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard("{Escape}");
    await expectPopoverClosed(trigger, () => canvasElement.querySelector("[role=group][aria-label=Settings]"));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17f: Copy link in the header, pressed. The button is Matcha with a check and reads "Copied!"; no toast.
  it("17f Copied!", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { motion: MOTION });
    await waitFor(() => expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    await pressCopyLinkAndHold(canvasElement, async () => {
      const button = within(canvasElement).getByRole("button", {
        name: t("changelog.copyLink.copied"),
      });
      expect(button).toBeVisible();
      expect(button.querySelector("svg")).not.toBeNull();
      // The answer is in the button, in place: no toast, and no field with the link.
      expect(within(canvasElement).queryByRole("alert")).toBeNull();
      expect(within(canvasElement).queryByRole("status")).toBeNull();
      expect(linkField(canvasElement)).toBeNull();
      await settled();
    });
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17g: the clipboard refuses. The link is shown selected and ringed, and a sticky error toast says why.
  it("17g Clipboard failure", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { motion: MOTION });
    await waitFor(() => expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    await withClipboard(undefined, async () => {
      await userEvent.click(copyLinkButton(canvasElement));
      const field = await waitFor(() => {
        const el = linkField(canvasElement);
        expect(el).not.toBeNull();
        return el!;
      });
      expect(field).toBeVisible();
      expect(field).toHaveTextContent(SHARE_URL);
      expect(window.getSelection()?.toString()).toBe(SHARE_URL);
      // The ring is the focus colour round the field.
      expect(getComputedStyle(field).boxShadow).toContain("0px 0px 0px 3px");
      const toast = await within(canvasElement).findByRole("alert");
      expect(toast).toHaveTextContent(t("clipboard.blocked"));
      // The button still reads Copy link: nothing was copied.
      expect(copyLinkButton(canvasElement)).toBeVisible();
      await settled();
      // Sticky: an error toast has no time of its own (`TOAST_TTL`), so it is still there.
      expect(toast).toBeVisible();
    });
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Copy link end to end: the Share Link reaches the clipboard, "Copied!" shows for 2 s and goes back, a second press
  // works again, and sparks fly from the button with full motion and not with Reduce motion. It ends as frame 17b does.
  it("copy link", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { motion: MOTION });
    await waitFor(() => expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    const writeText = vi.fn(async (_text: string) => undefined);
    await withClipboard({ writeText }, async () => {
      await step("a press copies the Share Link and the button reads Copied! for 2 s", async () => {
        await userEvent.click(copyLinkButton(canvasElement));
        expect(writeText).toHaveBeenCalledTimes(1);
        expect(writeText).toHaveBeenCalledWith(SHARE_URL);
        const button = await within(canvasElement).findByRole("button", {
          name: t("changelog.copyLink.copied"),
        });
        expect(window.getSelection()?.toString()).toBe("");
        await new Promise(resolve => setTimeout(resolve, 1500));
        expect(button).toHaveTextContent(t("changelog.copyLink.copied"));
        await waitFor(() => expect(button).toHaveTextContent(t("shared.copyLink.copy")), { timeout: 1500 });
        expect(within(canvasElement).queryByRole("alert")).toBeNull();
      });

      await step("full motion sends sparks from the button", () => withMotion("full", async () => {
        await userEvent.click(copyLinkButton(canvasElement));
        await waitFor(() => expect(particleCount()).toBeGreaterThan(0));
        await settled();
      }));

      await step("Reduce motion changes the button without its sparks", () => withMotion("reduce", async () => {
        await waitFor(() => expect(copyLinkButton(canvasElement)).toHaveTextContent(t("shared.copyLink.copy")), { timeout: 3000 });
        await settled();
        const before = particleCount();
        await userEvent.click(copyLinkButton(canvasElement));
        await within(canvasElement).findByRole("button", {
          name: t("changelog.copyLink.copied"),
        });
        expect(particleCount()).toBe(before);
      }));
    });
    await waitFor(() => expect(copyLinkButton(canvasElement)).toHaveTextContent(t("shared.copyLink.copy")), { timeout: 3000 });
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Boop Winniebert on the Shared View (#537, spec #518): a Viewer presses him and he shows Cheer for `--dur-cheer`, then
  // the Winnie's Mood again; with full motion he hops and throws the smaller burst from the page's particle layer. The
  // Boop is the Viewer's own: the page asks for nothing, and the summary and the rows read as before. It ends on 17b.
  it("boop", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount({
      setup() {
        cheerClock = createFakeClock();
        provide(cheerClockKey, cheerClock);
        return sharedFrame(SHARED_SAMPLE)(args);
      },
    }, { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    const boop = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!).getByRole("button", {
      name: t("common.boopWinniebert"),
    });
    const face = () => winniebertOf(canvasElement)!;
    const before = canvasElement.querySelector("main")!.textContent;
    const boopsBack = async () => {
      await waitFor(() => expect(face()).toHaveAttribute("data-mood", "cheer"));
      cheerClock.advance(CHEER_MS);
      await waitFor(() => expect(face()).toHaveAttribute("data-mood", "grumpy"));
    };

    await step("his tooltip says Boop Winniebert", () => expectTooltip(boop, t("common.boopWinniebert"), false));

    await step("a press, and Enter, show Cheer and then Grumpy again", async () => {
      await userEvent.click(boop);
      await boopsBack();
      boop.focus();
      await userEvent.keyboard("{Enter}");
      await boopsBack();
    });

    await step("full: he hops and throws the smaller burst of confetti", () => withMotion("full", async () => {
      await settled();
      await userEvent.click(boop);
      await waitFor(() => expect(particleCount()).toBe(14));
      await boopsBack();
      await settled();
    }));

    await step("the page's data is unchanged and nothing was asked of the page", () => {
      expect(canvasElement.querySelector("main")!.textContent).toBe(before);
      expect(spied(args).onTheme).not.toHaveBeenCalled();
      expect(spied(args).onMotion).not.toHaveBeenCalled();
      expect(spied(args).onRetry).not.toHaveBeenCalled();
    });

    boop.blur();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17c (`17c-new-data-arrives-*.jpg`, B01, #438): a poll brings Super Mario 64's Counter step, and its row gets the
  // gold ring and the chip "87 → 88". The picture is B01's reduced end state, as the handoff's screenshots are: the ring
  // and the chip stay until the next change.
  it("17c New data arrives", async () => {
    const args = {
      ...metaArgs(),
    };
    update.value = SHARED_SAMPLE;
    const canvasElement = await mount(sharedFrame(() => update.value)(args), { motion: MOTION });
    await step("the Counter step rings its row with the old and new count, and only its row", async () => {
      await withMotion("reduce", async () => {
        update.value = changed(SHARED_SAMPLE, "Super Mario 64", { count: 88 });
        await frames();
        const row = rowOf(canvasElement, "Super Mario 64");
        await waitFor(() => expect(row.querySelector("[data-chip]")?.textContent.trim()).toBe("87 → 88"));
        expect(row.querySelector("[data-count]")?.textContent).toBe("88");
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(1);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17e (`17e-reconnecting-*.jpg`, B02, #441): the poll has failed twice in a row, 12 s after the last good answer.
  // The banner over the header says so with Retry now, the content is desaturated, the freshness line spins, and the
  // timers keep counting from the last snapshot.
  it("17e Reconnecting", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => sharedPage(() => [
      h(SharedView, {
        winnie: SHARED_SAMPLE,
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
        muted: true,
        onTheme: spied(args).onTheme,
        onMotion: spied(args).onMotion,
      }, {
        banner: () => h(SharedReconnectBanner, {
          look: reconnectBanner(i18n.global.t, "reconnecting", FAKE_START - 12_000, FAKE_START),
          onRetry: spied(args).onRetry,
        }),
        footer: () => h(SharedFreshnessLine, {
          look: freshnessLine(i18n.global.t, 12_000, "reconnecting"),
        }),
      }),
    ]), {
      motion: MOTION,
      a11y: {
        config: {
          rules: [
            { id: "color-contrast", selector: "*:not(main, main *)" },
          ],
        },
      },
    });
    const canvas = within(canvasElement);
    const banner = canvasElement.querySelector<HTMLElement>("[data-reconnect-banner]")!;

    await step("the banner says Reconnecting with the last update, and Retry now asks for a poll", async () => {
      expect(within(banner).getByText(t("shared.connection.reconnecting"))).toBeVisible();
      expect(within(banner).getByText(t("shared.connection.lastUpdate", { time: "0:12" }))).toBeVisible();
      await userEvent.click(within(banner).getByRole("button", {
        name: t("shared.connection.retry"),
      }));
      expect(spied(args).onRetry).toHaveBeenCalledTimes(1);
      // The page's one live region says Reconnecting once: the banner, whose line counts every second, is none.
      expect(banner.closest("[aria-live], [role=status]")).toBeNull();
    });

    await step("the content is desaturated and the freshness line reads Reconnecting", async () => {
      const content = canvas.getByRole("main");
      await waitFor(() => expect(getComputedStyle(content).filter).toBe("saturate(0.55)"));
      const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
      expect(line).toHaveAttribute("data-tone", "reconnecting");
      expect(within(line).getByText(t("shared.connection.reconnecting"))).toBeVisible();
    });

    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    await parkPointer();
    holdStill(canvasElement);
    // B02's muted look is held by its finished animation (`m.mute`, fill forwards). For the test's end the same
    // filter and opacity stand as the element's own style, as they do under reduced motion.
    await settled();
    for (const mute of canvas.getByRole("main").getAnimations()) {
      mute.commitStyles();
      mute.cancel();
    }
    await finish(canvasElement);
  });

  // Frame 07a on the Shared View (#621, SharedViewP6.dc.html): Super Mario 64 past its Target, 132 / 120, with a Butter
  // well and the gold sticker of its Overshoot; Tetris Effect at its Target, Matcha and no sticker.
  it("07a Counter past its Target", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_OVERSHOOT)(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_OVERSHOOT.challenges.length));

    const mario = rowOf(canvasElement, "Super Mario 64");
    const well = mario.querySelector<HTMLElement>("[data-counter]")!;
    expect(well).toHaveTextContent(/^132 \/ 120/);
    // A screen reader hears how far over it is; the sticker is for the eye.
    const spoken = within(well).getByText(t("ui.counter.over", { count: 12 }));
    expect(spoken).toHaveClass("sr-only");
    const sticker = mario.querySelector<HTMLElement>("[data-over]")!;
    expect(sticker).toHaveTextContent("+12");
    expect(sticker).toBeVisible();
    expect(sticker).toHaveAttribute("aria-hidden", "true");
    expect(getComputedStyle(well).backgroundColor).toBe(colourOf("--color-complete", "backgroundColor"));

    const tetris = rowOf(canvasElement, "Tetris Effect");
    expect(tetris.querySelector("[data-counter]")).toHaveTextContent(/^150 \/ 150$/);
    expect(getComputedStyle(tetris.querySelector("[data-counter]")!).backgroundColor).toBe(colourOf("--color-won", "backgroundColor"));
    expect(canvasElement.querySelectorAll("[data-over]")).toHaveLength(1);
    // Nothing is pushed sideways by the sticker.
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 06a on the Shared View (#620, SharedViewP6.dc.html): while the Winnie tracks Losses, every row shows its
  // Challenge's on the danger pill before its Counter, "31 losses", a Won row's and a row's at 0 too. Super Mario 64 holds
  // its Losses beside the sticker of its Overshoot. In the German run the word is the glossary's "Niederlagen".
  it("06a Losses", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_LOSSES)(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_LOSSES.challenges.length));

    expect(canvasElement.querySelectorAll("[data-losses-pill]")).toHaveLength(SHARED_LOSSES.challenges.length);
    for (const [game, losses] of [
      ["Elden Ring", 31],
      ["Celeste", 22],
      ["Hades", 17],
      ["Super Mario 64", 0],
    ] as const) {
      const pill = rowOf(canvasElement, game).querySelector<HTMLElement>("[data-losses-pill]")!;
      expect(pill).toHaveTextContent(`${losses} ${t("ui.lossCounter.word", {}, losses)}`);
      expect(pill).toBeVisible();
    }
    const pill = rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-losses-pill]")!;
    expect(getComputedStyle(pill).backgroundColor).toBe(colourOf("--color-danger-surface", "backgroundColor"));
    // It shows a count; nothing on it is a control.
    expect(within(pill).queryByRole("button")).toBeNull();
    // The Losses and the Overshoot's sticker side by side; nothing is pushed sideways.
    expect(rowOf(canvasElement, "Super Mario 64").querySelector("[data-over]")).toHaveTextContent("+12");
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Track losses switched off (#620): the counts are kept, and no row shows them.
  it("06a Losses not tracked", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_LOSSES_OFF)(args), { motion: MOTION });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_LOSSES_OFF.challenges.length));
    expect(canvasElement.querySelector("[data-losses-pill]")).toBeNull();
    expect(canvas.queryByText(t("ui.lossCounter.word", {}, 31))).toBeNull();

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // A Loss arrives (#620): a poll brings Elden Ring's new Loss, as any other change, and its row gets the gold ring and the
  // chip "31 → 32 losses". The picture is B01's reduced end state.
  it("06a A Loss arrives", async () => {
    const args = {
      ...metaArgs(),
    };
    lossUpdate.value = SHARED_LOSSES;
    const canvasElement = await mount(sharedFrame(() => lossUpdate.value)(args), { motion: MOTION });
    await step("the Loss rings its row with the old and new Losses, and only its row", async () => {
      await withMotion("reduce", async () => {
        lossUpdate.value = changed(SHARED_LOSSES, "Elden Ring", { losses: 32 });
        await frames();
        const row = rowOf(canvasElement, "Elden Ring");
        await waitFor(() => expect(row.querySelector("[data-chip]")?.textContent.trim()).toBe(t("shared.highlight.losses", { from: 31, to: 32 }, 32)));
        expect(row.querySelector("[data-losses]")?.textContent).toBe("32");
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(1);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // The Shared View in its Viewer's language (#544): the same frames for a Viewer who chose Deutsch, whatever the Owner
  // speaks. What the Owner typed (the name, the games) stays as typed.
  it("17b Mid-run, auf Deutsch", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const canvas = within(canvasElement);
    expect(canvas.getByText("Nur zuschauen")).toBeVisible();
    expect(canvas.getAllByRole("button").map(b => b.textContent?.trim() || b.getAttribute("aria-label"))).toEqual(["Link kopieren", "Einstellungen", "Winniebert anstupsen"]);
    const hero = within(canvas.getByRole("region", { name: "Winnie-Übersicht" }));
    expect(hero.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
    expect(hero.getByRole("progressbar", { name: "Fortschritt" })).toBeVisible();
    expect(hero.getByRole("timer", { name: "Gesamt-Timer" })).toBeVisible();
    expect(hero.queryByText("Gesamt-Timer")).toBeNull();
    expect(canvas.getByRole("list", { name: "Challenges" })).toBeVisible();
    expect(canvas.queryByText("8 Challenges")).toBeNull();
    expect(canvas.getAllByRole("timer", { name: /^Challenge-Timer, / })).toHaveLength(SHARED_SAMPLE.challenges.length);
    expect(within(canvasElement.querySelector<HTMLElement>("[data-freshness]")!).getByText("Gerade aktualisiert")).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("17i Complete, auf Deutsch", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_COMPLETE)(args), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const card = within(within(canvasElement).getByRole("region", { name: "Winnie fertig" }));
    expect(card.getByRole("heading", { level: 2, name: "Jede Challenge gewonnen!" })).toBeVisible();
    expect(card.getByText(/^8 Challenges gewonnen\. Der Gesamt-Timer blieb bei [\d:]+ stehen\.$/)).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("17h No Challenges, auf Deutsch", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_EMPTY)(args), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const empty = within(canvasElement.querySelector<HTMLElement>("[data-shared-empty]")!);
    expect(empty.getByRole("heading", { level: 3, name: "Noch nichts zu sehen" })).toBeVisible();
    expect(within(canvasElement).queryByText("0 Challenges")).toBeNull();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("17d Updated 47s ago, auf Deutsch", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount((sharedFrame(SHARED_SAMPLE, t => freshnessLine(t, 47_000, "live")))(args), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    const line = within(canvasElement.querySelector<HTMLElement>("[data-freshness]")!);
    expect(line.getByText("Vor 47 s aktualisiert")).toBeVisible();
    expect(line.getByText("Warte aufs nächste Update. Die Timer zählen weiter.")).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // The Shared View on a phone in German (#549): the progress line, which German makes the longest ("8 / 8 gewonnen ·
  // 100 %"), wraps inside the summary instead of pushing the page sideways.
  it("17i Complete, auf Deutsch, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_COMPLETE)(args), {
      globals: { locale: "de" },
      motion: MOTION,
      viewport: "phone",
    });
    expect(document.documentElement.clientWidth).toBe(390);
    const hero = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    const line = within(hero).getByText("8 / 8 gewonnen · 100 %");
    const title = within(hero).getByRole("heading", { level: 1 });
    // The line ends where the title's column ends, as wide as the name above it may be, and inside the screen.
    expect(line.getBoundingClientRect().right, "the progress line ends right of its column").toBeLessThanOrEqual(title.getBoundingClientRect().right + 0.5);
    expect(line.getBoundingClientRect().right, "the progress line ends right of the screen").toBeLessThanOrEqual(390);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("09b Note revealed", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_NOTES)(args), { motion: MOTION });
    await pinEldenRingsNote(canvasElement);
  });

  // The note stays in the Owner's words in German; only the pill's word and the close button's name are the Viewer's.
  it("09b Note revealed, auf Deutsch", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_NOTES)(args), {
      globals: { locale: "de" },
      motion: MOTION,
    });
    await pinEldenRingsNote(canvasElement);
  });

  it("17b Mid-run, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(PHONE_LONG)(args), { motion: MOTION, viewport: "phone" });
    expectPhoneFloor(canvasElement);

    await step("the header is one 70px row: View only with its word, then Copy link and the theme control at 44px", () => {
      const header = canvasElement.querySelector("header")!;
      expect(header.getBoundingClientRect().height).toBe(70);
      expect(within(header).getByText(t("shared.header.viewOnly"))).toBeVisible();
      const buttons = headerButtons(canvasElement);
      expect(buttons.map(b => b.getAttribute("aria-label") ?? b.textContent.trim())).toEqual([
        t("shared.copyLink.copy"),
        t("settings.name"),
      ]);
      for (const button of buttons) {
        expect(button.getBoundingClientRect().width).toBe(44);
        expect(button.getBoundingClientRect().height).toBe(44);
      }
    });

    await step("the summary is one column: the Total Timer's well takes the card's width", () => {
      const hero = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
      const timer = within(hero).getByRole("timer", {
        name: startsWith(t("ui.timer.total")),
      });
      expect(timer.getBoundingClientRect().height).toBe(84);
      expect(timer.getBoundingClientRect().width).toBeGreaterThan(hero.getBoundingClientRect().width - 40);
    });

    await step("a long game and Variant wrap in full and are never cut", () => {
      const row = rowOf(canvasElement, PHONE_LONG_GAME);
      for (const line of row.querySelectorAll<HTMLElement>("[data-name], [data-spec]")) {
        expect(getComputedStyle(line).webkitLineClamp).toBe("none");
        expect(line.scrollHeight).toBeLessThanOrEqual(line.clientHeight + 1);
        expect(line.getBoundingClientRect().height, "on more than two lines").toBeGreaterThan(50);
      }
    });

    await step("each row's chips say its state and Losses in words, with the timer at the right", () => {
      const elden = rowOf(canvasElement, "Elden Ring");
      expect(elden.querySelector("[data-status-chip]")).toHaveTextContent(t("shared.list.status.running"));
      expect(elden.querySelector("[data-losses-pill]")).toHaveTextContent(`31 ${t("ui.lossCounter.word", {}, 31)}`);
      const won = canvas(canvasElement).getAllByRole("listitem").find(li => li.querySelector("[data-state=won]"))!;
      expect(won.querySelector("[data-status-chip]")).toHaveTextContent(t("shared.list.status.won"));
      const timer = within(elden).getByRole("timer");
      expect(timer.getBoundingClientRect().right).toBeGreaterThan(elden.getBoundingClientRect().right - 40);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("6a-09b A Note opened, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(PHONE_LONG)(args), { motion: MOTION, viewport: "phone" });
    const row = rowOf(canvasElement, "Elden Ring");
    const pill = within(row).getByRole("button", {
      name: startsWith(t("shared.list.noteWord")),
    });

    await step("a tap on the 44px Note button opens the note inside its row, under its chips", async () => {
      expect(pill.getBoundingClientRect().height).toBe(44);
      await userEvent.click(pill);
      const note = within(row).getByRole("note");
      expect(note).toHaveTextContent("Bleed build only.");
      expect(pill).toHaveAttribute("aria-expanded", "true");
      expect(note.getBoundingClientRect().top).toBeGreaterThan(pill.getBoundingClientRect().bottom);
      expect(note.getBoundingClientRect().bottom).toBeLessThanOrEqual(row.getBoundingClientRect().bottom);
      expect(within(note).getByRole("button", {
        name: t("shared.list.closeNote"),
      }).getBoundingClientRect().height).toBe(44);
    });

    await step("Esc closes it, the focus back on the Note button; a tap elsewhere closes it too", async () => {
      await userEvent.keyboard("{Escape}");
      expect(within(row).queryByRole("note")).toBeNull();
      expect(pill).toHaveFocus();
      await userEvent.click(pill);
      expect(within(row).getByRole("note")).toBeVisible();
      await userEvent.click(canvasElement.querySelector<HTMLElement>("[data-hero] h1")!);
      expect(within(row).queryByRole("note")).toBeNull();
    });

    await userEvent.click(pill);
    expectPhoneFloor(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("17c New data arrives, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    update.value = SHARED_SAMPLE;
    const canvasElement = await mount(sharedFrame(() => update.value)(args), { motion: MOTION, viewport: "phone" });
    await withMotion("reduce", async () => {
      update.value = changed(SHARED_SAMPLE, "Super Mario 64", { count: 88 });
      await frames();
      const row = rowOf(canvasElement, "Super Mario 64");
      await waitFor(() => expect(row.querySelector("[data-chip]")?.textContent.trim()).toBe("87 → 88"));
      // The chip sits inside the phone, and the rows stand 26px apart while it shows.
      expect(row.querySelector("[data-chip]")!.getBoundingClientRect().right).toBeLessThanOrEqual(390);
      expect(getComputedStyle(within(canvasElement).getByRole("list", {
        name: t("shared.list.heading"),
      })).rowGap).toBe("26px");
    });
    expectPhoneFloor(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("17e Reconnecting, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => sharedPage(() => [
      h(SharedView, {
        winnie: SHARED_SAMPLE,
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
        muted: true,
        onTheme: spied(args).onTheme,
        onMotion: spied(args).onMotion,
      }, {
        banner: () => h(SharedReconnectBanner, {
          look: reconnectBanner(i18n.global.t, "reconnecting", FAKE_START - 12_000, FAKE_START),
          onRetry: spied(args).onRetry,
        }),
        footer: () => h(SharedFreshnessLine, {
          look: freshnessLine(i18n.global.t, 12_000, "reconnecting"),
        }),
      }),
    ]), {
      motion: MOTION,
      viewport: "phone",
      a11y: {
        config: {
          rules: [
            { id: "color-contrast", selector: "*:not(main, main *)" },
          ],
        },
      },
    });
    const banner = canvasElement.querySelector<HTMLElement>("[data-reconnect-banner]")!;
    const header = canvasElement.querySelector("header")!;

    await step("the banner stands above the header and covers none of it, with Retry now at 44px on its line", () => {
      expect(banner.getBoundingClientRect().bottom).toBeLessThanOrEqual(header.getBoundingClientRect().top);
      const retry = within(banner).getByRole("button", {
        name: t("shared.connection.retry"),
      });
      expect(retry.getBoundingClientRect().height).toBe(44);
      const words = within(banner).getByText(t("shared.connection.reconnecting"));
      expect(retry.getBoundingClientRect().left).toBeGreaterThan(words.getBoundingClientRect().right);
      for (const button of headerButtons(canvasElement))
        expect(button.getBoundingClientRect().top).toBeGreaterThanOrEqual(banner.getBoundingClientRect().bottom);
    });

    expectPhoneFloor(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await settled();
    for (const mute of within(canvasElement).getByRole("main").getAnimations()) {
      mute.commitStyles();
      mute.cancel();
    }
    await finish(canvasElement);
  });

  it("17i Complete, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_COMPLETE)(args), { motion: MOTION, viewport: "phone" });
    const card = within(canvasElement).getByRole("region", {
      name: t("workspace.complete.label"),
    });
    const trophy = card.querySelector<HTMLElement>("[aria-hidden=true]")!;
    const heading = within(card).getByRole("heading", { level: 2 });
    // The trophy stands beside the heading, 56px.
    expect(trophy.offsetWidth).toBe(56);
    expect(heading.getBoundingClientRect().left).toBeGreaterThan(trophy.getBoundingClientRect().right);
    expectPhoneFloor(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("17h No Challenges, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_EMPTY)(args), { motion: MOTION, viewport: "phone" });
    expect(within(canvasElement).getByRole("heading", {
      name: t("shared.empty.title"),
    })).toBeVisible();
    expectPhoneFloor(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e Mid-run, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    await waitFor(() => expect(canvas(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    checkMinimalMidRun(canvasElement, "16px");
    // On a desktop the chip has its own place, after the Counter and before the Challenge Timer.
    const mario = rowOf(canvasElement, "Super Mario 64");
    const chip = mario.querySelector<HTMLElement>("[data-status-chip]")!;
    expect(chip.getBoundingClientRect().left).toBeGreaterThan(mario.querySelector<HTMLElement>("[data-counter]")!.getBoundingClientRect().right);
    expect(chip.getBoundingClientRect().right).toBeLessThan(within(mario).getByRole("timer").getBoundingClientRect().left);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e-phone Mid-run, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_SAMPLE)(args), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    await waitFor(() => expect(canvas(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    expectPhoneFloor(canvasElement);
    checkMinimalMidRun(canvasElement, "14px");
    // The pill stands on its own line under the progress line.
    const pill = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-hero] [data-state]:not([role=timer])"),
    ].find(p => p.checkVisibility())!;
    const bar = canvasElement.querySelector<HTMLElement>("[data-hero] [role=progressbar]")!;
    expect(pill.getBoundingClientRect().top).toBeGreaterThanOrEqual(bar.getBoundingClientRect().bottom);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e Not started, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_NOT_STARTED)(args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    await waitFor(() => expect(canvas(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_NOT_STARTED.challenges.length));
    expectMinimal(canvasElement);
    expect(shownSummaryPills(canvasElement)).toEqual([
      t("profile.winnies.state.notStarted"),
    ]);
    expect(stateMarksOf(canvasElement).every(mark => mark === "")).toBe(true);
    for (const li of canvas(canvasElement).getAllByRole("listitem"))
      expect(li.querySelector("[data-status-chip]")).toHaveTextContent(t("shared.list.status.notStarted"));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e Paused, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_PAUSED)(args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    await waitFor(() => expect(canvas(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_PAUSED.challenges.length));
    expectMinimal(canvasElement);
    expect(shownSummaryPills(canvasElement)).toEqual([
      t("profile.winnies.state.paused"),
    ]);
    expect(stateMarksOf(canvasElement).filter(mark => mark === "running")).toHaveLength(0);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e Complete, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_COMPLETE)(args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    await waitFor(() => expect(canvas(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_COMPLETE.challenges.length));
    checkMinimalComplete(canvasElement, "20px");
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e-phone Complete, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_COMPLETE)(args), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    await waitFor(() => expect(canvas(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_COMPLETE.challenges.length));
    expectPhoneFloor(canvasElement);
    checkMinimalComplete(canvasElement, "16px");
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("26e No Challenges, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_EMPTY)(args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    expectMinimal(canvasElement);
    expect(shownSummaryPills(canvasElement)).toEqual([]);
    const empty = canvasElement.querySelector<HTMLElement>("[data-shared-empty]")!;
    expect(within(empty).getByRole("heading", {
      level: 3,
      name: t("shared.empty.title"),
    })).toBeVisible();
    expect(empty.querySelector("[data-empty-icon]")).not.toBeNull();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });
});
