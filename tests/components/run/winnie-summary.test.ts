import type { Mock } from "vitest";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, provide } from "vue";
import { cheerClockKey } from "../../../app/utils/winniebert";
import { finish, openMenu, parkPointer, settled } from "../support/component-checks";
import { createFakeClock } from "../support/fake-clock";
import { frames, particleCount, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { BRIEFING, EMPTY_WINNIE, GIVEN_UP_WINNIE, PAUSED_WINNIE, SAMPLE_CHALLENGES, SAMPLE_WINNIE } from "../support/run-fixtures";
import { step } from "../support/step";
import { renameFails, summaryHarness } from "../support/summary-harness";
import { expectTooltip } from "../support/tooltip";
import { pageWithoutCaret } from "../support/ui-kit";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

interface Spied { onToggle: Mock<(...args: unknown[]) => void> }
/** Every press that asks for the Briefing dialog (#766). */
const briefingSpy = vi.fn();
/** The sample Winnie before anything ran: its Total Timer and every Challenge Timer at zero. */
const NOT_STARTED: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  challenges: SAMPLE_CHALLENGES.map(c => ({
    ...c,
    status: "todo",
    count: 0,
    accumulatedSeconds: 0,
    runningSince: null,
  })),
};
/** The sample Winnie with Cuphead running beside Elden Ring. */
const TWO_RUNNING: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  challenges: SAMPLE_CHALLENGES.map(c => c.game === "Cuphead"
    ? { ...c, runningSince: SAMPLE_WINNIE.totalRunningSince }
    : c),
};
/** The sample Winnie with every Challenge Won. */
const COMPLETE: FixtureRunWinnie = {
  ...PAUSED_WINNIE,
  challenges: SAMPLE_CHALLENGES.map(c => ({
    ...c,
    status: "won",
    count: c.target,
    runningSince: null,
  })),
};
const STATES: { label: string; winnie: FixtureRunWinnie }[] = [
  { label: "Not started", winnie: NOT_STARTED },
  { label: "Running", winnie: SAMPLE_WINNIE },
  { label: "Running, two Challenges", winnie: TWO_RUNNING },
  { label: "Paused", winnie: PAUSED_WINNIE },
  { label: "Complete", winnie: COMPLETE },
  { label: "No Challenges", winnie: EMPTY_WINNIE },
];
/**
 * Summaries on a test page, as wide as the Workspace's column.
 * @param title the page's heading
 * @param summaries the components to draw, one under the other
 * @returns the render function
 */
function summaryPage(title: string, ...summaries: ReturnType<typeof summaryHarness>[]) {
  return () => h(HoldClock, null, () => pageWithoutCaret(title, h("div", { style: "box-sizing:border-box;width:100%;max-width:1080px;display:flex;flex-direction:column;gap:24px" }, summaries.map(s => h(s)))));
}
function summaries(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
  ];
}
/**
 * Opens the rename with a single click on the name.
 * @param canvasElement the part's container
 * @param name the name on show
 * @returns the rename's input
 */
async function openRename(canvasElement: HTMLElement, name: string) {
  await userEvent.click(within(canvasElement).getByRole("heading", { level: 1, name }));
  const input = await within(canvasElement).findByRole("textbox", { name: "Winnie name" });
  await waitFor(() => expect(input).toHaveFocus());
  return input;
}
/** The handoff's `--dur-cheer`: how long a Boop holds the Cheer face, also under reduced motion. */
const CHEER_MS = 1800;
/** The Boop test's clock for the Cheer face: the render makes it, the steps move it. */
let cheerClock = createFakeClock();
// The Workspace's Briefing (#766, spec #763; frames 31a and 31c): a panel across the summary under the Total Timer and its
// buttons, open while the Winnie is Not started and folded to one line once it has started, opened and folded by the
// Owner. Its pencil opens Edit Briefing, as the Winnie menu's entry does, which is Add Briefing on a Winnie without one.

/**
 * The Briefing's panel of a summary.
 * @param summary the summary
 * @returns the panel, a region named "Briefing"
 */
function briefingOf(summary: HTMLElement) {
  return within(summary).getByRole("region", {
    name: t("briefing.title"),
  });
}
/**
 * The panel's head, the one button that opens and folds it.
 * @param summary the summary
 * @returns the head
 */
function briefingHead(summary: HTMLElement) {
  return within(briefingOf(summary)).getByRole("button", {
    name: t("briefing.title"),
  });
}

// The Winnie's summary (#412, 03-components.md `winnie-summary`): Winniebert with the Winnie's Mood, the name as an
// inline edit, the progress line, the Total Timer and Start or Pause Winnie; no state pill and no "created" (#499). The
// summary is the product's `WinnieSummary`; the rename's rule is the product's `renameOutcome`, its request a fixture.
// The Winnie's menu is the product's `WinnieOverflowMenu` (#413). The clock is frozen at FAKE_START, so every timer and
// Mood holds.

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Winnie summary", () => {
  it("states", async () => {
    const args = {
      onToggle: vi.fn(),
    };
    const canvasElement = await mount(summaryPage(
      "Winnie summary states",
      ...STATES.map(({ winnie }) => summaryHarness(winnie, { onToggle: (args as unknown as Spied).onToggle })),
    ), { motion: MOTION });
    const spy = (args as unknown as Spied).onToggle;
    spy.mockClear();
    const [notStarted, running, twoRunning, paused, complete, empty] = summaries(canvasElement).map(s => within(s));

    // No pill (#499): the Total Timer's spoken state says the Winnie state, and no state shows as a word.
    const said = [
      [notStarted!, "not started"],
      [running!, "running"],
      [twoRunning!, "running"],
      [paused!, "paused"],
      [complete!, "complete"],
      [empty!, "not started"],
    ] as const;
    for (const [summary, state] of said) {
      expect(summary.getByRole("timer", { name: "Total Timer" })).toHaveTextContent(new RegExp(`, ${state}$`));
      expect(summary.queryByText(/^(Running|Paused|Complete)/)).toBeNull();
      expect(summary.queryByText(/^created /)).toBeNull();
    }

    // The progress line.
    expect(running!.getByText("3 / 8 won - 38%")).toBeVisible();
    expect(notStarted!.getByText("0 / 8 won - 0%")).toBeVisible();
    expect(complete!.getByText("8 / 8 won - 100%")).toBeVisible();
    expect(empty!.getByText("No Challenges yet")).toBeVisible();
    expect(running!.getByRole("progressbar", { name: "Progress" })).toHaveAttribute("aria-valuenow", "3");

    // Start or Pause Winnie: disabled with no Challenges, absent while Complete.
    expect(notStarted!.getByRole("button", { name: "Start Winnie" })).toBeEnabled();
    expect(paused!.getByRole("button", { name: "Start Winnie" })).toBeEnabled();
    expect(empty!.getByRole("button", { name: "Start Winnie" })).toBeDisabled();
    expect(complete!.queryByRole("button", { name: /Winnie$/ })).toBeNull();
    await userEvent.click(running!.getByRole("button", { name: "Pause Winnie" }));
    expect(spy).toHaveBeenCalledTimes(1);

    // Winniebert wears the Winnie's Mood: Ready, the longest running Challenge's Fatigue stage, Snooze and Party.
    const moods = summaries(canvasElement).map(s => s.querySelector("[data-winniebert]")?.getAttribute("data-mood"));
    expect(moods).toEqual([
      "ready",
      "grumpy",
      "grumpy",
      "snooze",
      "party",
      "ready",
    ]);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("rename", async () => {
    const canvasElement = await mount(summaryPage("Winnie summary rename", summaryHarness(SAMPLE_WINNIE)), { motion: MOTION });
    const canvas = within(canvasElement);

    // A single click opens it, with the hint; Esc cancels.
    let input = await openRename(canvasElement, "Kitty vs. the world");
    expect(canvas.getByText("Enter saves, Esc cancels")).toBeVisible();
    await userEvent.keyboard("Nope{Escape}");
    await waitFor(() => expect(canvas.queryByRole("textbox")).toBeNull());
    expect(canvas.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();

    // An empty name cancels silently, on Enter too.
    input = await openRename(canvasElement, "Kitty vs. the world");
    await userEvent.clear(input);
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.queryByRole("textbox")).toBeNull());
    expect(canvas.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();

    // A blur saves.
    input = await openRename(canvasElement, "Kitty vs. the world");
    await userEvent.clear(input);
    await userEvent.type(input, "Cozy Sunday");
    await userEvent.click(canvas.getByText("3 / 8 won - 38%"));
    await waitFor(() => expect(canvas.getByRole("heading", { level: 1, name: "Cozy Sunday" })).toBeVisible());

    // Enter saves.
    input = await openRename(canvasElement, "Cozy Sunday");
    await userEvent.clear(input);
    await userEvent.type(input, "Kitty vs. the world{Enter}");
    await waitFor(() => expect(canvas.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible());

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("rename too long", async () => {
    const canvasElement = await mount(summaryPage("Winnie summary rename too long", summaryHarness(SAMPLE_WINNIE)), { motion: MOTION });
    const canvas = within(canvasElement);
    const input = await openRename(canvasElement, "Kitty vs. the world");

    // The limit is soft: the counter shows near 30, the input takes more, and saving past it is refused in place.
    expect(canvas.queryByText(/\/ 30$/)).toBeNull();
    await userEvent.type(input, " and the moon");
    expect(canvas.getByText("32 / 30")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByText("Keep it to 30 characters. This one has 32.")).toBeVisible());
    expect(input).toHaveValue("Kitty vs. the world and the moon");
    expect(input).toBeVisible();

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("rename fails", async () => {
    const canvasElement = await mount(summaryPage("Winnie summary rename fails", summaryHarness(SAMPLE_WINNIE, { rename: renameFails })), { motion: MOTION });
    const canvas = within(canvasElement);
    const input = await openRename(canvasElement, "Kitty vs. the world");

    // A failed save reopens the rename with its error and the typed text (#523).
    await userEvent.clear(input);
    await userEvent.type(input, "Cozy Sunday{Enter}");
    await waitFor(() => expect(canvas.getByText("You appear to be offline, that change was not saved.")).toBeVisible());
    expect(canvas.getByRole("textbox", { name: "Winnie name" })).toHaveValue("Cozy Sunday");

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Boop Winniebert (#536, spec #518): the summary's Winniebert is the button, resting in the Winnie's Mood. A press shows
  // Cheer for `--dur-cheer` and then that Mood again, in every Mood: Ready, a Fatigue stage, Snooze and Party.
  it("boop", async () => {
    const canvasElement = await mount({
      setup: () => {
        cheerClock = createFakeClock();
        provide(cheerClockKey, cheerClock);
        return summaryPage(
          "Winnie summary boop",
          ...[
            NOT_STARTED,
            SAMPLE_WINNIE,
            PAUSED_WINNIE,
            COMPLETE,
          ].map(winnie => summaryHarness(winnie)),
        );
      },
    }, { motion: MOTION });
    const buttons = await waitFor(() => {
      const all = within(canvasElement).getAllByRole("button", { name: "Boop Winniebert" });
      expect(all).toHaveLength(4);
      return all;
    });
    const face = (button: HTMLElement) => button.querySelector<HTMLElement>("[data-winniebert]")!;
    const shows = (button: HTMLElement, mood: string) =>
      waitFor(() => expect(face(button)).toHaveAttribute("data-mood", mood));
    const boopsBackTo = async (button: HTMLElement, mood: string) => {
      await shows(button, "cheer");
      cheerClock.advance(CHEER_MS - 1);
      await frames(2);
      expect(face(button)).toHaveAttribute("data-mood", "cheer");
      cheerClock.advance(1);
      await shows(button, mood);
    };

    await step("its tooltip says Boop Winniebert, and the keyboard reaches it", async () => {
      await expectTooltip(buttons[0]!, "Boop Winniebert", false);
      buttons[0]!.blur();
      await userEvent.tab();
      expect(buttons[0]).toHaveFocus();
    });

    await step("a press in every Mood shows Cheer, then that Mood again", async () => {
      const moods = ["ready", "grumpy", "snooze", "party"];
      for (const [i, button] of buttons.entries()) {
        await shows(button, moods[i]!);
        await userEvent.click(button);
        await boopsBackTo(button, moods[i]!);
      }
      buttons[1]!.focus();
      await userEvent.keyboard("{Enter}");
      await boopsBackTo(buttons[1]!, "grumpy");
    });

    await step("full: he hops and throws the smaller burst of confetti", () => withMotion("full", async () => {
      await settled();
      await userEvent.click(buttons[0]!);
      await waitFor(() => expect(particleCount()).toBe(14));
      await boopsBackTo(buttons[0]!, "ready");
      await settled();
    }));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // The Winnie menu by Winnie state (spec #165, frame 23a): Give up after the divider for a Running or Paused Winnie, Pick
  // up again in its place for a Given up one, and neither for a Not started or Complete one, left out rather than off.
  // Add Briefing follows Rename in every state (#766, frame 31a): none of these Winnies has a Briefing.
  it("winnie menu by state", async () => {
    const canvasElement = await mount(summaryPage(
      "Winnie menu by state",
      ...[
        NOT_STARTED,
        SAMPLE_WINNIE,
        PAUSED_WINNIE,
        GIVEN_UP_WINNIE,
        COMPLETE,
        EMPTY_WINNIE,
      ].map(winnie => summaryHarness(winnie)),
    ), { motion: MOTION });
    /**
     * A Winnie menu's items, top to bottom.
     * @param state Give up or Pick up again, between Settings and Delete, where the state has one
     * @returns the items' words
     */
    const items = (...state: ("giveUp" | "pickUp")[]) => ([
      "rename",
      "addBriefing",
      "duplicate",
      "settings",
      ...state,
      "delete",
    ] as const).map(item => t(`workspace.winnieMenu.${item}`));
    const expected = [
      items(),
      items("giveUp"),
      items("giveUp"),
      items("pickUp"),
      items(),
      items(),
    ];
    const trigger = t("workspace.winnieMenu.trigger");
    for (const [i, summary] of summaries(canvasElement).entries()) {
      await userEvent.click(within(summary).getByRole("button", { name: trigger }));
      const menu = await within(document.body).findByRole("menu", { name: trigger });
      expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim()), `summary ${i}`).toEqual(expected[i]);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    }

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("briefing, the fold ends where it stops", async () => {
    const canvasElement = await mount(summaryPage(
      "Winnie summary Briefing fold",
      summaryHarness({ ...PAUSED_WINNIE, briefing: BRIEFING }),
    ), { motion: MOTION });
    const [summary] = summaries(canvasElement);
    const panel = briefingOf(summary!);
    const height = () => panel.getBoundingClientRect().height;
    const body = panel.querySelector<HTMLElement>("[data-briefing-body]")!;

    await step("with full motion the panel stands where its last frame stood once the ease has ended", () => withMotion("full", async () => {
      await userEvent.click(briefingHead(summary!));
      await waitFor(() => expect(body.getAnimations()).toEqual([]));
      expect(briefingHead(summary!)).toHaveAttribute("aria-expanded", "true");
      await userEvent.click(briefingHead(summary!));
      const ease = body.getAnimations()[0]!;
      ease.pause();
      ease.currentTime = Number(ease.effect!.getComputedTiming().endTime) - 1;
      await frames();
      const last = height();
      ease.play();
      await waitFor(() => expect(body).not.toBeVisible());
      await waitFor(() => expect(body.getAnimations()).toEqual([]));
      expect(Math.abs(height() - last)).toBeLessThan(1);
    }));

    await step("under reduced motion it folds at once and stands as high as the eased one", () => withMotion("reduce", async () => {
      const eased = height();
      await userEvent.click(briefingHead(summary!));
      expect(body).toBeVisible();
      await userEvent.click(briefingHead(summary!));
      expect(body).not.toBeVisible();
      expect(body.getAnimations()).toEqual([]);
      expect(height()).toBeCloseTo(eased, 1);
    }));
    await finish(canvasElement);
  });

  it("briefing", async () => {
    const canvasElement = await mount(summaryPage(
      "Winnie summary Briefing",
      // One Briefing on the page, as on the Workspace: the open one of a Not started Winnie is the phone test's.
      summaryHarness({ ...SAMPLE_WINNIE, briefing: BRIEFING }, { onBriefing: briefingSpy }),
      summaryHarness(SAMPLE_WINNIE, { onBriefing: briefingSpy }),
    ), { motion: MOTION });
    briefingSpy.mockClear();
    const [running, none] = summaries(canvasElement);

    // Folded once started, across the summary's width under its buttons.
    expect(briefingHead(running!)).toHaveAttribute("aria-expanded", "false");
    const panel = briefingOf(running!);
    expect(panel.offsetWidth).toBeGreaterThan(running!.clientWidth - 80);
    const toggle = within(running!).getByRole("button", {
      name: t("workspace.summary.pause"),
    });
    expect(panel.getBoundingClientRect().top).toBeGreaterThan(toggle.getBoundingClientRect().bottom);

    // The Owner opens it, and folds it again.
    await userEvent.click(briefingHead(running!));
    expect(briefingHead(running!)).toHaveAttribute("aria-expanded", "true");
    expect(within(briefingOf(running!)).getAllByRole("link")).toHaveLength(2);
    await userEvent.click(briefingHead(running!));
    expect(briefingHead(running!)).toHaveAttribute("aria-expanded", "false");

    // The pencil opens Edit Briefing.
    await userEvent.click(within(panel).getByRole("button", {
      name: t("briefing.edit"),
    }));
    expect(briefingSpy).toHaveBeenCalledTimes(1);

    // No Briefing: no panel; the menu offers Add Briefing right after Rename, and Edit Briefing on a Winnie with one.
    expect(within(none!).queryByRole("region", {
      name: t("briefing.title"),
    })).toBeNull();
    let menu = await openMenu(within(none!).getByRole("button", {
      name: t("workspace.winnieMenu.trigger"),
    }));
    const items = within(menu).getAllByRole("menuitem").map(item => item.textContent.trim());
    expect(items.slice(0, 2)).toEqual([
      t("workspace.winnieMenu.rename"),
      t("workspace.winnieMenu.addBriefing"),
    ]);
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.winnieMenu.addBriefing"),
    }));
    expect(briefingSpy).toHaveBeenCalledTimes(2);
    menu = await openMenu(within(running!).getByRole("button", {
      name: t("workspace.winnieMenu.trigger"),
    }));
    expect(within(menu).getByRole("menuitem", {
      name: t("workspace.winnieMenu.editBriefing"),
    })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(document.querySelector("[role=menu]")).toBeNull());

    await parkPointer();
    await finish(canvasElement);
  });

  it("briefing, phone", async () => {
    const canvasElement = await mount(summaryPage(
      "Winnie summary Briefing",
      summaryHarness({ ...NOT_STARTED, briefing: BRIEFING }, { onBriefing: briefingSpy }),
    ), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    const [summary] = summaries(canvasElement);
    // Open while Not started, under Start Winnie, across the card.
    expect(briefingHead(summary!)).toHaveAttribute("aria-expanded", "true");
    const panel = briefingOf(summary!);
    const start = within(summary!).getByRole("button", {
      name: t("workspace.summary.start"),
    });
    expect(panel.getBoundingClientRect().top).toBeGreaterThan(start.getBoundingClientRect().bottom);
    expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    await userEvent.click(briefingHead(summary!));
    expect(briefingHead(summary!)).toHaveAttribute("aria-expanded", "false");
    expectPhoneWidth();
    await parkPointer();
    await finish(canvasElement);
  });
});
