// The clock's module is not imported, not even its types: it names Nuxt auto-imports, which this tsconfig does not know.

/** A tab whose visibility a test flips, for `createSurfaceClock`'s `visibility` (`ClockVisibility`). */
export interface FakeVisibility {
  /** Whether the tab is hidden now. */
  hidden: () => boolean;
  /** Calls back on every change; returns the unsubscribe. */
  subscribe: (cb: () => void) => () => void;
  /** Hides or shows the tab, and tells every subscriber. */
  set: (value: boolean) => void;
  /** How many listeners the clock keeps on the tab. */
  readonly subscribers: number;
}

/**
 * A tab whose visibility the test flips.
 * @param hidden whether the tab starts out hidden
 * @returns the stand-in for the document's visibility
 */
export function fakeVisibility(hidden = false): FakeVisibility {
  let current = hidden;
  const subscribers = new Set<() => void>();
  return {
    hidden: () => current,
    subscribe: (cb: () => void) => {
      subscribers.add(cb);
      return () => subscribers.delete(cb);
    },
    set(value: boolean) {
      current = value;
      [...subscribers].forEach(cb => cb());
    },
    get subscribers() {
      return subscribers.size;
    },
  };
}
