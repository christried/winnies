import type { ToastAction } from "../../../app/utils/toast-action";
import type { ToastKind } from "../../../app/utils/toast-timer";
import type { FixtureChallenge } from "../support/run-fixtures";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h, ref } from "vue";
import UiToastStack from "../../../app/components/ui/toast-stack.vue";
import { lossSentences } from "../../../app/utils/lives";
import { predictLoss } from "../../../app/utils/win-prediction";
import { lossesTracked } from "../../../shared/utils/gauntlet";
import { finish, parkPointer } from "../support/component-checks";
import { live, stillLoops, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { STANDARD } from "../support/shell-fixtures";
import { step } from "../support/step";
import { expectTooltip } from "../support/tooltip";
import { page } from "../support/ui-kit";
import { t } from "../support/words";

// The Loss counter on the Challenge row (#619, frame 06a): the app's `UiLossCounter` in the row's `losses` slot, on a
// Winnie that tracks Losses. The test holds the Challenges and records a Loss by the app's own rule (`predictLoss`, the
// rule the Workspace shows before the server answers), with the toast whose Undo takes it back. The words are the message
// files', so the German tests read German.

// What the stack's `toasts` prop holds (`Toast` of `useToast`, which a test cannot import: it needs the Nuxt globals).
interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
  ttl?: number | null;
  action?: ToastAction;
}
const ELDEN_RING = challenge(30, SAMPLE_WINNIE.id, {
  game: "Elden Ring",
  spec: "Malenia, no summons",
  status: "active",
  losses: 31,
  accumulatedSeconds: 3 * 3600 + 12 * 60,
});
const CUPHEAD = challenge(31, SAMPLE_WINNIE.id, {
  game: "Cuphead",
  spec: "Expert, every boss",
  status: "active",
  target: 19,
  count: 7,
  losses: 0,
});
// Won, so its Losses are locked in.
const HADES = challenge(32, SAMPLE_WINNIE.id, {
  game: "Hades",
  spec: "Heat 16",
  status: "won",
  losses: 17,
  accumulatedSeconds: 2 * 3600,
});
// At the bound: a press asks for nothing.
const TETRIS = challenge(33, SAMPLE_WINNIE.id, {
  game: "Tetris Effect",
  status: "active",
  losses: 9999,
});
/**
 * Rows of a Winnie with their Loss counters, which record a Loss by the app's rule and show its toast with Undo, in the
 * app's words (`lossSentences`).
 * @param title the page's heading
 * @param challenges the rows
 * @param trackLosses whether the Winnie tracks Losses
 * @param gauntlet a Gauntlet's Lives (spec #698): the toast names the Lives left
 * @param gauntlet.lives its Lives
 * @param gauntlet.livesPerChallenge whether they are Per Challenge
 * @returns the render function
 */
function rows(title: string, challenges: readonly FixtureChallenge[], trackLosses = true, gauntlet?: { lives: number; livesPerChallenge: boolean }) {
  return () => {
    const winnie = ref({
      ...STANDARD,
      ...(gauntlet && { gameMode: "gauntlet" as const, ...gauntlet }),
      trackLosses,
      challenges: challenges.map(c => ({ ...c })),
    });
    const toasts = ref<Toast[]>([]);
    const onLoss = (id: string) => {
      predictLoss(winnie.value, id, 1);
      const recorded = winnie.value.challenges.find(c => c.id === id)!;
      toasts.value = [
        ...toasts.value,
        {
          id: `${id}-${recorded.losses}`,
          kind: "info",
          ttl: null,
          message: lossSentences(winnie.value, id, t).recorded,
          action: {
            label: t("workspace.losses.undo"),
            run: () => predictLoss(winnie.value, id, -1),
          },
        },
      ];
    };
    return () => h("div", [
      page(title, h("div", { style: "max-width:1080px;padding-top:12px" }, [
        challengeList(winnie.value.challenges, "paused", {
          trackLosses: lossesTracked(winnie.value),
          onLoss,
        }),
      ])),
      h(UiToastStack, {
        toasts: toasts.value,
        onDismiss: (id: string) => (toasts.value = toasts.value.filter(toast => toast.id !== id)),
      }),
    ]);
  };
}
const recordName = (subject: string, count: number) => t("ui.lossCounter.recordFor", { subject, count }, count);
const shown = (count: number) => `${count} ${t("ui.lossCounter.word", {}, count)}`;
/**
 * The checks of an open counter: named by its count and its Challenge, a press records one Loss and the toast's Undo
 * takes it back.
 * @param canvasElement the part's container
 */
async function recordAndUndo(canvasElement: HTMLElement) {
  const scope = within(canvasElement);
  const counter = await scope.findByRole("button", {
    name: recordName("Elden Ring", 31),
  });
  expect(counter).toHaveTextContent(shown(31));
  await expectTooltip(counter, t("ui.lossCounter.record"), false);

  await userEvent.click(counter);
  await waitFor(() => expect(counter).toHaveAccessibleName(recordName("Elden Ring", 32)));
  const stack = scope.getByRole("region", {
    name: t("common.notifications"),
  });
  const toast = await within(stack).findByText(t("workspace.losses.recorded", { game: "Elden Ring", count: 32 }, 32));
  await waitFor(() => expect(toast).toBeVisible());

  await userEvent.click(within(stack).getByRole("button", {
    name: t("workspace.losses.undo"),
  }));
  await waitFor(() => expect(counter).toHaveAccessibleName(recordName("Elden Ring", 31)));
  await waitFor(() => expect(within(stack).queryByRole("button", {
    name: t("workspace.losses.undo"),
  })).toBeNull());
}
/**
 * The checks of a Won Challenge's counter: it shows its count, is locked and says why.
 * @param canvasElement the part's container
 */
async function locked(canvasElement: HTMLElement) {
  const scope = within(canvasElement);
  const hades = await scope.findByRole("button", {
    name: t("ui.lossCounter.lockedFor", { subject: "Hades", count: 17 }, 17),
  });
  expect(hades).toHaveTextContent(shown(17));
  // Locked, not `disabled`: it keeps its focus, so its tooltip can say why it does not react.
  expect(hades).toHaveAttribute("aria-disabled", "true");
  expect(hades).not.toBeDisabled();
  await userEvent.click(hades);
  hades.focus();
  await userEvent.keyboard("{Enter}");
  expect(hades).toHaveTextContent(shown(17));
  expect(scope.queryByRole("region", {
    name: t("common.notifications"),
  })?.textContent ?? "").toBe("");
  hades.blur();
  await expectTooltip(hades, t("ui.lossCounter.locked"), true);
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Row Loss counter", () => {
  it("on", async () => {
    const canvasElement = await mount({
      setup: rows("Loss counter on", [ELDEN_RING, CUPHEAD, TETRIS]),
    }, { motion: MOTION });
    const scope = within(canvasElement);

    await step("a press records one Loss and the toast's Undo takes it back", () => recordAndUndo(canvasElement));

    await step("a Challenge without Losses shows 0, beside its Counter", async () => {
      const cuphead = scope.getByRole("button", {
        name: recordName("Cuphead", 0),
      });
      expect(cuphead).toHaveTextContent(shown(0));
    });

    await step("at 9999 a press is refused: the count stays and no toast shows", async () => {
      const tetris = scope.getByRole("button", {
        name: recordName("Tetris Effect", 9999),
      });
      await userEvent.click(tetris);
      expect(tetris).toHaveAccessibleName(recordName("Tetris Effect", 9999));
      expect(scope.queryByText(t("workspace.losses.recorded", { game: "Tetris Effect", count: 10000 }, 10000))).toBeNull();
    });

    await step("under Reduce motion the number changes without its motion", () => withMotion("reduce", async () => {
      const cuphead = scope.getByRole("button", {
        name: recordName("Cuphead", 0),
      });
      await userEvent.click(cuphead);
      await waitFor(() => expect(cuphead).toHaveAccessibleName(recordName("Cuphead", 1)));
      const frame = cuphead.closest<HTMLElement>("[data-loss-counter]")!;
      expect(live().filter(a => frame.contains((a.effect as KeyframeEffect | null)?.target as Node | null))).toEqual([]);
    }));

    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // The toast a recorded Loss shows, with its Undo, in the stack beside the rows.
  it("recorded, with its Undo toast", async () => {
    const canvasElement = await mount({
      setup: rows("Loss recorded", [ELDEN_RING, CUPHEAD]),
    }, { motion: MOTION });
    const scope = within(canvasElement);
    await userEvent.click(await scope.findByRole("button", {
      name: recordName("Elden Ring", 31),
    }));
    const stack = scope.getByRole("region", {
      name: t("common.notifications"),
    });
    const toast = await within(stack).findByRole("status");
    expect(toast).toHaveTextContent(t("workspace.losses.recorded", { game: "Elden Ring", count: 32 }, 32));
    await waitFor(() => expect(within(toast).getByRole("button", {
      name: t("workspace.losses.undo"),
    })).toBeVisible());
    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("on, auf Deutsch", async () => {
    const canvasElement = await mount({
      setup: rows("Niederlagen-Zähler an", [ELDEN_RING, CUPHEAD]),
    }, {
      globals: { locale: "de" },
      motion: MOTION,
    });
    await recordAndUndo(canvasElement);
    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("off", async () => {
    const canvasElement = await mount({
      setup: rows("Loss counter off", [ELDEN_RING, CUPHEAD, HADES], false),
    }, { motion: MOTION });
    const scope = within(canvasElement);
    await waitFor(() => expect(scope.getAllByRole("listitem")).toHaveLength(3));
    // Off hides the counters; the counts are kept, out of sight.
    expect(canvasElement.querySelector("[data-loss-counter]")).toBeNull();
    expect(scope.queryByRole("button", {
      name: recordName("Elden Ring", 31),
    })).toBeNull();
    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("locked on a Won Challenge", async () => {
    const canvasElement = await mount({
      setup: rows("Loss counter locked", [HADES, ELDEN_RING]),
    }, { motion: MOTION });
    await locked(canvasElement);
    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  it("locked, auf Deutsch", async () => {
    const canvasElement = await mount({
      setup: rows("Niederlagen festgeschrieben", [HADES, ELDEN_RING]),
    }, {
      globals: { locale: "de" },
      motion: MOTION,
    });
    await locked(canvasElement);
    stillLoops(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // A Gauntlet's Loss with Lives left (spec #698, frame 25c): it costs a Life, its toast names the Lives left and keeps
  // its Undo, which gives the Life back.
  it("25c A Loss with Lives left", async () => {
    const canvasElement = await mount({
      setup: rows("A Gauntlet's Loss", [
        { ...ELDEN_RING, runLosses: 2 },
        { ...CUPHEAD, runLosses: 0 },
      ], false, { lives: 5, livesPerChallenge: false }),
    }, { motion: MOTION });
    const scope = within(canvasElement);
    // A Gauntlet counts Losses with Track losses off
    const counter = await scope.findByRole("button", {
      name: recordName("Elden Ring", 31),
    });

    await userEvent.click(counter);
    await waitFor(() => expect(counter).toHaveAccessibleName(recordName("Elden Ring", 32)));
    const stack = scope.getByRole("region", {
      name: t("common.notifications"),
    });
    const toast = await within(stack).findByText(t("workspace.losses.gauntletRecorded", { game: "Elden Ring", left: 2, lives: 5 }, 5));
    await waitFor(() => expect(toast).toBeVisible());

    await userEvent.click(within(stack).getByRole("button", {
      name: t("workspace.losses.undo"),
    }));
    await waitFor(() => expect(counter).toHaveAccessibleName(recordName("Elden Ring", 31)));

    await userEvent.click(counter);
    await within(stack).findByText(t("workspace.losses.gauntletRecorded", { game: "Elden Ring", left: 2, lives: 5 }, 5));
    await parkPointer();
    await finish(canvasElement);
  });
});
