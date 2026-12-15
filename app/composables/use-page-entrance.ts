// Vue and the modules are imported explicitly, as `use-winnies-motion.ts` does, so a component test can import this file.
import type { EntrancePage, EntrancesHad, EntranceStart } from "../utils/motion/entrance";
import { onBeforeUnmount, onMounted, watch } from "vue";
import { startEntrance, takeEntrance } from "../utils/motion/entrance";
import { useWinniesMotion } from "./use-winnies-motion";

/** The `useState` key that holds the pages that have had their entrance in this page load. */
export const ENTRANCES_HAD = "page:entrances-had";

/**
 * A page's entrance (#650, #729): every `[data-entrance]` under the page's root comes in as `startEntrance` brings it
 * (`utils/motion/entrance.ts`). Once per page load and page (`takeEntrance`): a later visit of the page in the same load
 * shows every part at once. Browser only: `onMounted` does not run on the server, which renders every part at rest. A
 * root that is not there at the mount, as a Shared View still loading, starts it when it comes, in the same render.
 *
 * @param page the page, whose turn it is
 * @param root the page's root element
 * @param start how it starts, asked as it starts; the browser's own environment always
 * @returns the stop function, which shows every part at rest: the page calls it when the entrance must be over
 */
export function usePageEntrance(page: EntrancePage, root: () => HTMLElement | null | undefined, start: () => Omit<EntranceStart, "env"> = () => ({})): () => void {
  const m = useWinniesMotion();
  const had = useState<EntrancesHad>(ENTRANCES_HAD, () => ({}));
  let stop = () => {};
  let unwatch = () => {};

  /**
   * Starts the entrance under the root, if it is there and the page has its turn.
   * @param el the root
   * @returns true when the root was there
   */
  function begin(el: HTMLElement | null | undefined): boolean {
    if (!el)
      return false;
    if (takeEntrance(had.value, page)) {
      stop = startEntrance(m, [
        ...el.querySelectorAll<HTMLElement>("[data-entrance]"),
      ], start());
    }
    return true;
  }

  onMounted(() => {
    if (begin(root()))
      return;
    unwatch = watch(root, (el) => {
      if (begin(el))
        unwatch();
    }, { flush: "post" });
  });
  onBeforeUnmount(() => {
    unwatch();
    stop();
  });
  return () => stop();
}
