import type { Ref } from "vue";

/** How the drop is drawn: `wordmarkDrop`'s options. */
interface DropOptions {
  /** The wordmark's size over the hero's, which the drop's heights are written for. */
  scale?: number;
  /** The sparkle burst of the hero's own drop. */
  sparkles?: boolean;
}

/**
 * A wordmark's letter drop (S03, #511), once per page load: the Landing hero's, and every nav's and header's. The state
 * lives as long as the app, so another page without a reload does not drop again; it is only set in the browser, where
 * `onMounted` runs. A wordmark that does not drop, or whose drop was had already, is done at once.
 * @param root the wordmark, whose `[data-wordmark-letter]` boxes drop
 * @param flag the `useState` key that says the drop was had
 * @param options read on mount: the drop's scale and sparkles, whether this wordmark drops at all, and `onDrop`, called
 * when the drop starts with its settling: what waits for the letters to land (the hero's headline and buttons, #639).
 * `onDrop` is not called when there is no drop.
 * @returns true once the letters rest: the wave may start
 */
export function useWordmarkDrop(
  root: () => HTMLElement | null | undefined,
  flag: string,
  options: () => DropOptions & { drop?: boolean; onDrop?: (landed: Promise<void>) => void } = () => ({}),
): Readonly<Ref<boolean>> {
  const m = useWinniesMotion();
  const had = useState(flag, () => false);
  const done = ref(false);
  onMounted(() => {
    const { drop = true, onDrop, ...look } = options();
    if (!drop)
      return;
    const el = root();
    if (had.value || !el) {
      done.value = true;
      return;
    }
    had.value = true;
    const landed = m.wordmarkDrop([
      ...el.querySelectorAll<HTMLElement>("[data-wordmark-letter]"),
    ], el, look);
    onDrop?.(landed);
    void landed.then(() => {
      done.value = true;
    });
  });
  return readonly(done);
}
