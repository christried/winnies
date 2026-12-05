import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHold, HOLD_HINT_MS, HOLD_MS } from "./hold-to-confirm";
import { realToastClock } from "./toast-timer";

// The rule of a button that is held instead of clicked (#507). What a caller sees is which of the four events fire and
// when: the fake timers stand in for the clock.
describe("hold to confirm", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const hold = () => {
    const on = {
      started: vi.fn(),
      confirmed: vi.fn(),
      cancelled: vi.fn(),
      hint: vi.fn(),
    };
    const rule = createHold(on, {
      ...realToastClock,
      now: () => Date.now(),
    });
    return { on, rule };
  };

  it("holds for one second", () => {
    expect(HOLD_MS).toBe(1000);
  });

  it("confirms at the duration and not before, without waiting for the release", () => {
    const { on, rule } = hold();
    rule.press("pointer");
    expect(on.started).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(999);
    expect(on.confirmed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(on.confirmed).toHaveBeenCalledTimes(1);
    rule.release("pointer");
    expect(on.cancelled).not.toHaveBeenCalled();
    expect(on.hint).not.toHaveBeenCalled();
  });

  it("confirms Space or Enter held for the duration", () => {
    const { on, rule } = hold();
    rule.press("key");
    vi.advanceTimersByTime(HOLD_MS);
    expect(on.confirmed).toHaveBeenCalledTimes(1);
  });

  it("a release before the duration cancels, reports how far it got, and shows the hint for a moment", () => {
    const { on, rule } = hold();
    rule.press("pointer");
    vi.advanceTimersByTime(250);
    rule.release("pointer");
    expect(on.cancelled).toHaveBeenCalledWith(0.25);
    expect(on.hint).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(HOLD_MS);
    expect(on.confirmed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(HOLD_HINT_MS - HOLD_MS - 1);
    expect(on.hint).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(on.hint).toHaveBeenLastCalledWith(false);
  });

  it("a key released early cancels too", () => {
    const { on, rule } = hold();
    rule.press("key");
    vi.advanceTimersByTime(500);
    rule.release("key");
    expect(on.cancelled).toHaveBeenCalledWith(0.5);
    vi.advanceTimersByTime(HOLD_MS);
    expect(on.confirmed).not.toHaveBeenCalled();
  });

  it("leaving, a pointer cancel, blur and the dialog closing cancel without a hint", () => {
    const { on, rule } = hold();
    rule.press("pointer");
    vi.advanceTimersByTime(400);
    rule.cancel();
    expect(on.cancelled).toHaveBeenCalledWith(0.4);
    vi.advanceTimersByTime(HOLD_MS);
    expect(on.confirmed).not.toHaveBeenCalled();
    expect(on.hint).not.toHaveBeenCalled();
  });

  it("a cancel or a release with nothing held does nothing", () => {
    const { on, rule } = hold();
    rule.cancel();
    rule.release("pointer");
    expect(on.cancelled).not.toHaveBeenCalled();
    expect(on.hint).not.toHaveBeenCalled();
  });

  it("only the source that holds releases it", () => {
    const { on, rule } = hold();
    rule.press("pointer");
    rule.release("key");
    vi.advanceTimersByTime(HOLD_MS);
    expect(on.cancelled).not.toHaveBeenCalled();
    expect(on.confirmed).toHaveBeenCalledTimes(1);
  });

  it("key repeat doesn't restart a running hold", () => {
    const { on, rule } = hold();
    rule.press("key");
    vi.advanceTimersByTime(600);
    rule.press("key", { repeat: true });
    vi.advanceTimersByTime(400);
    expect(on.started).toHaveBeenCalledTimes(1);
    expect(on.confirmed).toHaveBeenCalledTimes(1);
  });

  it("key repeat after a confirm starts no second hold", () => {
    const { on, rule } = hold();
    rule.press("key");
    vi.advanceTimersByTime(HOLD_MS);
    rule.press("key", { repeat: true });
    vi.advanceTimersByTime(HOLD_MS);
    rule.release("key");
    expect(on.started).toHaveBeenCalledTimes(1);
    expect(on.confirmed).toHaveBeenCalledTimes(1);
    expect(on.hint).not.toHaveBeenCalled();
  });

  it("a disabled or busy button never starts a hold", () => {
    const { on, rule } = hold();
    rule.press("pointer", { inert: true });
    rule.press("key", { inert: true });
    vi.advanceTimersByTime(HOLD_MS);
    rule.release("pointer");
    expect(on.started).not.toHaveBeenCalled();
    expect(on.confirmed).not.toHaveBeenCalled();
    expect(on.hint).not.toHaveBeenCalled();
  });

  it("a press its caller refuses starts no hold, and its release no hint (#509)", () => {
    const { on, rule } = hold();
    const mayStart = vi.fn(() => false);
    rule.press("pointer", { mayStart });
    vi.advanceTimersByTime(HOLD_MS);
    rule.release("pointer");
    expect(mayStart).toHaveBeenCalledTimes(1);
    expect(on.started).not.toHaveBeenCalled();
    expect(on.confirmed).not.toHaveBeenCalled();
    expect(on.hint).not.toHaveBeenCalled();
  });

  it("a press its caller allows holds as any other (#509)", () => {
    const { on, rule } = hold();
    rule.press("key", {
      mayStart: () => true,
    });
    vi.advanceTimersByTime(HOLD_MS);
    expect(on.confirmed).toHaveBeenCalledTimes(1);
  });

  it("the caller is not asked for a repeat, an inert button or while a hold runs (#509)", () => {
    const { rule } = hold();
    const mayStart = vi.fn(() => true);
    rule.press("key", { mayStart, inert: true });
    rule.press("key", { mayStart });
    rule.press("key", { mayStart, repeat: true });
    rule.press("pointer", { mayStart });
    expect(mayStart).toHaveBeenCalledTimes(1);
  });

  it("a new press takes the hint away", () => {
    const { on, rule } = hold();
    rule.press("pointer");
    rule.release("pointer");
    rule.press("pointer");
    expect(on.hint).toHaveBeenLastCalledWith(false);
  });

  it("nothing fires after stop", () => {
    const { on, rule } = hold();
    rule.press("pointer");
    rule.stop();
    vi.advanceTimersByTime(HOLD_MS * 3);
    expect(on.confirmed).not.toHaveBeenCalled();
    expect(on.cancelled).not.toHaveBeenCalled();
  });
});
