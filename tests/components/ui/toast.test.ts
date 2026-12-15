import type { Mock } from "vitest";
import type { MaterialIconName } from "../../../app/utils/material-icons";
import type { ToastKind } from "../../../app/utils/toast-timer";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, provide, ref } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import UiToast from "../../../app/components/ui/toast.vue";
import { materialCut } from "../../../app/utils/material-icons";
import { toastClockKey } from "../../../app/utils/toast-timer";
import { expectQuietAfter, finish, parkPointer } from "../support/component-checks";
import { createFakeClock } from "../support/fake-clock";
import { chip } from "../support/html";
import { mount } from "../support/mount";
import { cutMarkup, page, sleep } from "../support/ui-kit";

// The app's own UiToast (#315): the handoff's toast card (03-components.md, `toast`; the prototype's card where the reference CSS
// differs). It animates nothing itself: the stack plays R08 and R09. What it owns is the countdown, which hover and focus
// pause. Every string below is story copy, not product copy. No toast has a second line: an error shows its message only.

/** A 420px panel, the width of a toast in the stack, with the story's label under it. */
function labelled(story: string, ...body: ReturnType<typeof h>[]) {
  return h("div", {
    style: "display:flex;flex-direction:column;align-items:flex-start;gap:12px;width:420px;box-sizing:content-box;"
      + "padding:16px;background:var(--color-surface);border-radius:var(--radius-xl)",
  }, [
    ...body.map(child => h("div", { style: "width:100%" }, [child])),
    h("div", {
      innerHTML: chip(story),
    }),
  ]);
}

interface Spied { onDismiss: Mock }
const spied = (args: unknown) => args as Spied;

const MESSAGES: Record<ToastKind, string> = {
  success: "Timer reset",
  info: "Your Overlay updates live.",
  error: "Couldn't copy the link",
};
const ICONS: Record<ToastKind, MaterialIconName> = { success: "check", info: "info", error: "error" };

/** The markup of the disc's glyph: the cut a toast wears, read back the way the browser serialises it. */
const iconMarkup = (name: MaterialIconName) => cutMarkup(name, materialCut(600, true));

const dismissOf = (toast: HTMLElement) => within(toast).getByRole("button", { name: "Dismiss" });

function kindRender(kind: ToastKind, args: unknown) {
  return () => page(`Toast ${kind}`, labelled(`kind ${kind}`, h(UiToast, {
    kind,
    ttl: null,
    onDismiss: spied(args).onDismiss,
  }, () => MESSAGES[kind])));
}

async function kindPlay(kind: ToastKind, { canvasElement, args }: { canvasElement: HTMLElement; args: unknown }) {
  const spy = spied(args).onDismiss;
  spy.mockClear();
  const toast = await within(canvasElement).findByRole(kind === "error"
    ? "alert"
    : "status");
  expect(toast).toHaveAttribute("data-kind", kind);
  expect(within(toast).getByText(MESSAGES[kind])).toBeVisible();

  // The kind reads by shape and colour, not by colour alone: the disc's glyph is this kind's own.
  const glyph = toast.querySelector("svg")!;
  expect(glyph.innerHTML).toBe(iconMarkup(ICONS[kind]));
  for (const other of (Object.keys(ICONS) as ToastKind[]).filter(k => k !== kind))
    expect(glyph.innerHTML).not.toBe(iconMarkup(ICONS[other]));

  // The message and nothing else: no second line, whatever the kind (the human, 2026-11-13).
  // The Dismiss button's tooltip (#311) is a hidden sibling of the button, not a part of the card.
  const parts = [...toast.children].filter(el => el.getAttribute("role") !== "tooltip");
  expect(parts).toHaveLength(3);
  expect(parts[1]!.textContent!.trim()).toBe(MESSAGES[kind]);
  expect(parts[1]!.children).toHaveLength(0);

  // Reduced first: a finished full-motion animation would stay in the document and fail the quiet check. The card
  // animates nothing, with or without the preference.
  await expectQuietAfter(async () => {
    await userEvent.click(dismissOf(toast));
  });
  // It only asks: the parent decides, so the toast stays, and a second press asks nothing more.
  expect(spy).toHaveBeenCalledTimes(1);
  expect(toast).toBeVisible();
  await userEvent.click(dismissOf(toast));
  expect(spy).toHaveBeenCalledTimes(1);

  await parkPointer();
  await finish(canvasElement);
}

// One action on a toast of any kind (#392). An error that carries one stays sticky; using the action dismisses the toast,
// unless the caller asks for its text to be replaced instead.
const actionSpies = {
  run: vi.fn(),
  dismiss: vi.fn(),
};

const ERROR_WITH_ACTION = "Couldn’t sign you in with Discord.";

const SUCCESS_WITH_ACTION = "Your Overlay updates live. No need to refresh OBS.";
const REPLACED = "Copied. Paste it into your OBS Browser Source.";
// The held toast's time, and a focus that holds it for longer than that.
const ACTION_TTL = 2000;
const HOLD_ACTION_MS = 2600;
const RESUME_ACTION_TIMEOUT_MS = 3000;

const successSpies = {
  heldRun: vi.fn(),
  heldDismiss: vi.fn(),
  replacedRun: vi.fn(),
  replacedDismiss: vi.fn(),
};

const LONG_TEXT = "The server took longer than it should have to answer, so this change was not saved. Check your connection and "
  + "try it again in a moment; nothing you typed was lost on this page.";
const NO_SPACES = "Winnie_".repeat(10).slice(0, 70);

// The pause, on a clock the story moves by hand (#453): the toasts read their time and set their timers on it, so nothing
// below waits on the real clock and every moment is exact. Each step says what it is for.
const FIRST_TTL = 3000;
// Into the countdown before the pointer arrives: 2000 ms are left.
const HOVER_AFTER_MS = 1000;
// More than the whole time to live: a toast that was not paused would have gone twice over.
const HOLD_FIRST_MS = 3500;
const FIRST_LEFT_MS = FIRST_TTL - HOVER_AFTER_MS;
// The second and third toast: a short time that focus and hover then hold for longer than it.
const SHORT_TTL = 2000;
const HOLD_SHORT_MS = 2600;

/** The clock of the story on screen: the render makes it, the play moves it. */
let clock = createFakeClock();

const timerSpies = {
  first: vi.fn(),
  second: vi.fn(),
  third: vi.fn(),
};

/** Puts the keyboard focus on the button with Tab, from the top of the page. */
async function tabTo(button: HTMLElement) {
  (document.activeElement as HTMLElement | null)?.blur();
  for (let i = 0; i < 8 && document.activeElement !== button; i++)
    await userEvent.tab();
  expect(button).toHaveFocus();
}

describe("UI/Toast", () => {
  it("success", async () => {
    const args = {
      onDismiss: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => kindRender("success", args),
    }, {
      motion: {},
    });
    await kindPlay("success", { canvasElement, args });
  });

  it("info", async () => {
    const args = {
      onDismiss: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => kindRender("info", args),
    }, {
      motion: {},
    });
    await kindPlay("info", { canvasElement, args });
  });

  it("error", async () => {
    const args = {
      onDismiss: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => kindRender("error", args),
    }, {
      motion: {},
    });
    await kindPlay("error", { canvasElement, args });
  });

  it("error with action", async () => {
    const canvasElement = await mount(() => page("Toast error with action", labelled("kind error, action Try again", h(UiToast, {
      kind: "error",
      action: { label: "Try again", run: actionSpies.run },
      onDismiss: actionSpies.dismiss,
    }, () => ERROR_WITH_ACTION))), {
      motion: {},
    });
    for (const spy of Object.values(actionSpies))
      spy.mockClear();
    const toast = await within(canvasElement).findByRole("alert");
    const action = within(toast).getByRole("button", { name: "Try again" });

    // Pressed: the caller's action runs once, and the toast asks to be dismissed once.
    await userEvent.click(action);
    expect(actionSpies.run).toHaveBeenCalledTimes(1);
    expect(actionSpies.dismiss).toHaveBeenCalledTimes(1);
    // The parent decides: here it keeps the toast, and a second press runs nothing more.
    expect(toast).toBeVisible();
    await userEvent.click(action);
    expect(actionSpies.run).toHaveBeenCalledTimes(1);
    expect(actionSpies.dismiss).toHaveBeenCalledTimes(1);

    await parkPointer();
    await finish(canvasElement);
  });

  it("success with action", async () => {
    const canvasElement = await mount(() => page("Toast success with action", labelled(
      "kind success, ttl 2000; then one whose action replaces its text",
      h(UiToast, {
        "kind": "success",
        "ttl": ACTION_TTL,
        "action": { label: "Copy Overlay link", run: successSpies.heldRun },
        "onDismiss": successSpies.heldDismiss,
        "data-testid": "held",
      }, () => SUCCESS_WITH_ACTION),
      h(UiToast, {
        "kind": "success",
        "ttl": null,
        "action": { label: "Copy Overlay link", run: successSpies.replacedRun, replaceWith: REPLACED },
        "onDismiss": successSpies.replacedDismiss,
        "data-testid": "replaced",
      }, () => SUCCESS_WITH_ACTION),
    )), {
      motion: {},
    });
    for (const spy of Object.values(successSpies))
      spy.mockClear();
    await parkPointer();
    const canvas = within(canvasElement);
    const held = await canvas.findByTestId("held");
    const replaced = await canvas.findByTestId("replaced");
    const actionOf = (toast: HTMLElement) => within(toast).getByRole("button", { name: "Copy Overlay link" });

    // The action is in the tab order, and while it has the focus the countdown is held, longer than the whole time.
    await tabTo(actionOf(held));
    await sleep(HOLD_ACTION_MS);
    expect(successSpies.heldDismiss).not.toHaveBeenCalled();
    actionOf(held).blur();
    await waitFor(() => expect(successSpies.heldDismiss).toHaveBeenCalledTimes(1), { timeout: RESUME_ACTION_TIMEOUT_MS });
    expect(successSpies.heldRun).not.toHaveBeenCalled();

    // Pressed from the keyboard, an action that replaces the text runs once and keeps the toast: the new text in place of
    // the message, no button any more, and the focus on Dismiss, still in the toast.
    await tabTo(actionOf(replaced));
    await userEvent.keyboard("{Enter}");
    expect(successSpies.replacedRun).toHaveBeenCalledTimes(1);
    expect(successSpies.replacedDismiss).not.toHaveBeenCalled();
    expect(replaced).toHaveAttribute("role", "status");
    expect(within(replaced).getByText(REPLACED)).toBeVisible();
    expect(within(replaced).queryByText(SUCCESS_WITH_ACTION)).toBeNull();
    expect(within(replaced).queryByRole("button", { name: "Copy Overlay link" })).toBeNull();
    await waitFor(() => expect(dismissOf(replaced)).toHaveFocus());

    await parkPointer();
    await finish(canvasElement);
  });

  it("long message", async () => {
    const args = {
      onDismiss: vi.fn(),
    };
    const canvasElement = await mount(() => page("Toast long message", labelled(
      "160 characters, then 70 with no space",
      h(UiToast, {
        "kind": "success",
        "ttl": null,
        "data-testid": "long",
        "onDismiss": spied(args).onDismiss,
      }, () => LONG_TEXT),
      h(UiToast, {
        "kind": "info",
        "ttl": null,
        "data-testid": "unbroken",
        "onDismiss": spied(args).onDismiss,
      }, () => NO_SPACES),
    )), {
      motion: {},
    });
    expect(LONG_TEXT.length).toBeGreaterThanOrEqual(160);
    expect(NO_SPACES).toHaveLength(70);
    const canvas = within(canvasElement);
    for (const id of ["long", "unbroken"]) {
      const card = await canvas.findByTestId(id);
      expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
      const box = card.getBoundingClientRect();
      const button = dismissOf(card).getBoundingClientRect();
      expect(button.right).toBeLessThanOrEqual(box.right);
      // More than one line of the message (15px at 1.4 is 21px a line).
      expect(card.children[1]!.getBoundingClientRect().height).toBeGreaterThan(30);
    }

    await parkPointer();
    await finish(canvasElement);
  });

  it("timer", async () => {
    const canvasElement = await mount({
      setup() {
        clock = createFakeClock();
        provide(toastClockKey, clock);
        const second = ref(false);
        const third = ref(false);
        return () => page(
          "Toast timer",
          labelled(
            "ttl 3000, then 2000 and 2000",
            h(UiToast, {
              "kind": "success",
              "ttl": FIRST_TTL,
              "onDismiss": timerSpies.first,
              "data-testid": "first",
            }, () => "First, 3 s"),
            ...(second.value
              ? [
                  h(UiToast, {
                    "kind": "success",
                    "ttl": SHORT_TTL,
                    "onDismiss": timerSpies.second,
                    "data-testid": "second",
                  }, () => "Second, 2 s"),
                ]
              : []),
            ...(third.value
              ? [
                  h(UiToast, {
                    "kind": "info",
                    "ttl": SHORT_TTL,
                    "onDismiss": timerSpies.third,
                    "data-testid": "third",
                  }, () => "Third, 2 s"),
                ]
              : []),
          ),
          h("div", { style: "display:flex;gap:8px" }, [
            h(UiButton, {
              onClick: () => (second.value = true),
            }, () => "Show second"),
            h(UiButton, {
              onClick: () => (third.value = true),
            }, () => "Show third"),
          ]),
        );
      },
    }, {
      motion: {},
    });
    for (const spy of Object.values(timerSpies))
      spy.mockClear();
    // The real mouse stays where the last story left it: over a toast it would hold the countdown.
    await parkPointer();
    const canvas = within(canvasElement);
    const first = await canvas.findByTestId("first");

    // Hovered 1 s in, held longer than the whole time, then released: it resumes with the 2 s that were left, to the
    // millisecond.
    clock.advance(HOVER_AFTER_MS);
    expect(timerSpies.first).not.toHaveBeenCalled();
    await userEvent.hover(first);
    clock.advance(HOLD_FIRST_MS);
    expect(timerSpies.first).not.toHaveBeenCalled();
    await userEvent.unhover(first);
    clock.advance(FIRST_LEFT_MS - 1);
    expect(timerSpies.first).not.toHaveBeenCalled();
    clock.advance(1);
    expect(timerSpies.first).toHaveBeenCalledTimes(1);

    // Focused is held too, and leaving the focus lets it go.
    await userEvent.click(await canvas.findByRole("button", { name: "Show second" }));
    const second = await canvas.findByTestId("second");
    await tabTo(dismissOf(second));
    clock.advance(HOLD_SHORT_MS);
    expect(timerSpies.second).not.toHaveBeenCalled();
    dismissOf(second).blur();
    clock.advance(SHORT_TTL - 1);
    expect(timerSpies.second).not.toHaveBeenCalled();
    clock.advance(1);
    expect(timerSpies.second).toHaveBeenCalledTimes(1);

    // Hovered and focused at once: the focus leaves, the pointer stays, and the toast stays held.
    await userEvent.click(await canvas.findByRole("button", { name: "Show third" }));
    const third = await canvas.findByTestId("third");
    await tabTo(dismissOf(third));
    await userEvent.hover(third);
    dismissOf(third).blur();
    clock.advance(HOLD_SHORT_MS);
    expect(timerSpies.third).not.toHaveBeenCalled();
    await userEvent.unhover(third);
    clock.advance(SHORT_TTL - 1);
    expect(timerSpies.third).not.toHaveBeenCalled();
    clock.advance(1);
    expect(timerSpies.third).toHaveBeenCalledTimes(1);

    // The countdown asks and nothing more: every toast is still on the page.
    for (const toast of [first, second, third])
      expect(toast).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });
});
