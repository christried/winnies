import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { useDelayed } from "./use-delayed";

// The 200 ms rule (ACCEPTED_LOADING_DELAY): a skeleton shows only for a wait that lasted. The source is the page's
// "no data yet" flag; the clock is the test's.
function setup(initial: boolean, delayMs?: number) {
  const source = ref(initial);
  const scope = effectScope();
  const delayed = scope.run(() => useDelayed(source, delayMs))!;
  return { source, delayed, scope };
}

describe("useDelayed", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is false while the wait is shorter than 200 ms", () => {
    const { delayed } = setup(true);

    vi.advanceTimersByTime(199);

    expect(delayed.value).toBe(false);
  });

  it("is true once the wait has lasted 200 ms", () => {
    const { delayed } = setup(true);

    vi.advanceTimersByTime(200);

    expect(delayed.value).toBe(true);
  });

  it("never turns true when the wait ends within 200 ms", async () => {
    const { source, delayed } = setup(true);

    vi.advanceTimersByTime(150);
    source.value = false;
    await nextTick();
    vi.advanceTimersByTime(1000);

    expect(delayed.value).toBe(false);
  });

  it("turns false again when the wait ends", async () => {
    const { source, delayed } = setup(true);
    vi.advanceTimersByTime(300);

    source.value = false;
    await nextTick();

    expect(delayed.value).toBe(false);
  });

  it("starts its 200 ms again for a second wait", async () => {
    const { source, delayed } = setup(true);
    vi.advanceTimersByTime(300);
    source.value = false;
    await nextTick();

    source.value = true;
    await nextTick();
    vi.advanceTimersByTime(199);

    expect(delayed.value).toBe(false);
    vi.advanceTimersByTime(1);
    expect(delayed.value).toBe(true);
  });

  it("takes the delay it is given", () => {
    const { delayed } = setup(true, 50);

    vi.advanceTimersByTime(50);

    expect(delayed.value).toBe(true);
  });

  it("sets nothing once its scope is gone", () => {
    const { delayed, scope } = setup(true);

    scope.stop();
    vi.advanceTimersByTime(500);

    expect(delayed.value).toBe(false);
  });
});
