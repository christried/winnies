import type { Mock } from "vitest";
import type { FakeClock } from "../support/fake-clock";
import { waitFor } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, provide } from "vue";
import UiHoldButton from "../../../app/components/ui/hold-button.vue";
import { HOLD_HINT_MS, HOLD_MS, holdClockKey } from "../../../app/utils/hold-to-confirm";
import { createFakeClock } from "../support/fake-clock";
import { frames } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { findButton, labelled, page } from "../support/ui-kit";

// The kit's button in its hold form (#507): held for one second instead of clicked, first on Delete Winnie's confirm.
// Every story hands the buttons a clock it moves by hand, so "not yet" and "now" are exact moments; the fill itself is
// the browser's animation and runs on the real time.

let clock: FakeClock;

interface Spied { onConfirm: Mock }
const spied = (args: unknown) => (args as Spied).onConfirm;

/**
 * A page of hold buttons on a clock of the story's own.
 * @param title the page's heading
 * @param props what every button gets on top of its variant and label
 * @param onConfirm the spy
 * @returns the render
 */
function buttons(title: string, props: Record<string, unknown>, onConfirm: Mock) {
  clock = createFakeClock();
  provide(holdClockKey, clock);
  return () => page(
    title,
    labelled("danger", h(UiHoldButton, {
      variant: "danger",
      icon: "delete",
      label: "Delete Winnie",
      busyLabel: "Deleting…",
      onConfirm,
      ...props,
    })),
    labelled("primary", h(UiHoldButton, {
      variant: "primary",
      icon: "content_copy",
      label: "Make my copy",
      busyLabel: "Copying…",
      onConfirm,
      ...props,
    })),
  );
}

/** A pointer goes down on the button and stays down, as a finger or a mouse would. */
function pointerDown(button: HTMLElement) {
  button.dispatchEvent(new PointerEvent("pointerdown", {
    bubbles: true,
    button: 0,
    pointerId: 1,
    pointerType: "mouse",
  }));
}

/** Whether a hint bubble is up on the page. */
function hintShown(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll("[data-tooltip]"),
  ].some(p => p.matches(":popover-open") && p.textContent?.includes("Hold to confirm"));
}

/** The fill's running animations: one while held, under reduced motion too. */
const fillOf = (button: HTMLElement) => button.querySelector<HTMLElement>("[data-hold-fill]")!;

describe("UI/Hold button", () => {
  it("rest", async () => {
    const args = {
      onConfirm: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => buttons("Hold button", {}, spied(args)),
    }, {
      motion: {},
    });
    for (const label of ["Delete Winnie", "Make my copy"]) {
      const button = await findButton(canvasElement, `${label}, hold to confirm`);
      // The visible words come first in the name, so a voice command by the label finds it.
      expect(button).toHaveTextContent(label);
      expect(button).toHaveAttribute("type", "button");
      expect(fillOf(button).getAnimations()).toHaveLength(0);
    }
  });

  it("held", async () => {
    const args = {
      onConfirm: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => buttons("Hold button held", {}, spied(args)),
    }, {
      motion: {},
    });
    const confirm = spied(args);
    confirm.mockClear();
    const button = await findButton(canvasElement, "Delete Winnie, hold to confirm");
    pointerDown(button);
    // The fill runs for the whole hold, under reduced motion too: it is progress.
    await waitFor(() => expect(fillOf(button).getAnimations()).toHaveLength(1));
    expect(fillOf(button).getAnimations()[0]!.effect!.getComputedTiming().duration).toBe(HOLD_MS);
    clock.advance(HOLD_MS - 1);
    expect(confirm).not.toHaveBeenCalled();
    // Still held: the story ends on it.
  });

  it("hinted", async () => {
    const args = {
      onConfirm: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => buttons("Hold button hinted", {}, spied(args)),
    }, {
      motion: {},
    });
    const confirm = spied(args);
    confirm.mockClear();
    const button = await findButton(canvasElement, "Delete Winnie, hold to confirm");
    // A click is a press too short: nothing confirms, and the hint shows at the button.
    await userEvent.click(button);
    await waitFor(() => expect(hintShown(canvasElement)).toBe(true));
    clock.advance(HOLD_HINT_MS - 1);
    expect(confirm).not.toHaveBeenCalled();
    expect(hintShown(canvasElement)).toBe(true);
    // For a moment only.
    clock.advance(1);
    expect(hintShown(canvasElement)).toBe(false);
    // Shown again, as the story ends.
    await userEvent.click(button);
    await waitFor(() => expect(hintShown(canvasElement)).toBe(true));
    await frames();
  });

  it("busy", async () => {
    const args = {
      onConfirm: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => buttons("Hold button busy", { busy: true }, spied(args)),
    }, {
      motion: {},
    });
    const confirm = spied(args);
    confirm.mockClear();
    // One session, so a key or a button pressed in one call is still down in the next.
    const user = userEvent.setup();
    const button = await findButton(canvasElement, "Deleting…");
    expect(button).toHaveAttribute("aria-busy", "true");
    // A busy button never starts a hold, by pointer or by key.
    pointerDown(button);
    button.focus();
    await user.keyboard("[Space>]");
    clock.advance(HOLD_MS * 2);
    await user.keyboard("[/Space]");
    expect(fillOf(button)?.getAnimations() ?? []).toHaveLength(0);
    expect(confirm).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement | null)?.blur();
  });

  it("disabled", async () => {
    const args = {
      onConfirm: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => buttons("Hold button disabled", { disabled: true }, spied(args)),
    }, {
      motion: {},
    });
    const confirm = spied(args);
    confirm.mockClear();
    const button = await findButton(canvasElement, "Delete Winnie, hold to confirm");
    expect(button).toBeDisabled();
    await userEvent.click(button);
    clock.advance(HOLD_MS * 2);
    expect(confirm).not.toHaveBeenCalled();
    expect(hintShown(canvasElement)).toBe(false);
  });

  it("holding", async () => {
    const args = {
      onConfirm: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => buttons("Hold button holding", {}, spied(args)),
    }, {
      motion: {},
    });
    const confirm = spied(args);
    // One session, so a key or a button pressed in one call is still down in the next.
    const user = userEvent.setup();
    const button = await findButton(canvasElement, "Delete Winnie, hold to confirm");

    await step("a pointer held for the hold confirms, the moment it is full", async () => {
      confirm.mockClear();
      await user.pointer({ keys: "[MouseLeft>]", target: button });
      clock.advance(HOLD_MS - 1);
      expect(confirm).not.toHaveBeenCalled();
      clock.advance(1);
      expect(confirm).toHaveBeenCalledTimes(1);
      await user.pointer({ keys: "[/MouseLeft]", target: button });
      expect(confirm).toHaveBeenCalledTimes(1);
    });

    await step("moving off the button cancels", async () => {
      confirm.mockClear();
      await user.pointer({ keys: "[MouseLeft>]", target: button });
      clock.advance(HOLD_MS / 2);
      button.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse" }));
      clock.advance(HOLD_MS);
      await user.pointer({
        keys: "[/MouseLeft]",
        target: canvasElement.querySelector("h1")!,
      });
      expect(confirm).not.toHaveBeenCalled();
    });

    await step("Space and Enter held for the hold confirm; key repeat does not restart it", async () => {
      for (const key of ["Space", "Enter"]) {
        confirm.mockClear();
        button.focus();
        await user.keyboard(`[${key}>]`);
        clock.advance(HOLD_MS / 2);
        button.dispatchEvent(new KeyboardEvent("keydown", {
          bubbles: true,
          key: key === "Space"
            ? " "
            : "Enter",
          repeat: true,
        }));
        clock.advance(HOLD_MS / 2);
        expect(confirm).toHaveBeenCalledTimes(1);
        await user.keyboard(`[/${key}]`);
        expect(confirm).toHaveBeenCalledTimes(1);
      }
    });

    await step("a key released early cancels, and blur cancels", async () => {
      confirm.mockClear();
      button.focus();
      await user.keyboard("[Space>]");
      clock.advance(HOLD_MS / 2);
      await user.keyboard("[/Space]");
      clock.advance(HOLD_MS);
      expect(confirm).not.toHaveBeenCalled();
      expect(button).toHaveFocus();
      await user.keyboard("[Enter>]");
      clock.advance(HOLD_MS / 2);
      button.blur();
      expect(button).not.toHaveFocus();
      clock.advance(HOLD_MS);
      await user.keyboard("[/Enter]");
      expect(confirm).not.toHaveBeenCalled();
    });
    clock.advance(HOLD_HINT_MS);
  });
});
