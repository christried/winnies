// Vue and the modules are imported explicitly, as `use-winnies-motion.ts` does, so a story can import this file.
import { onBeforeUnmount, onMounted } from "vue";
import { startEntrance } from "../utils/motion/entrance";
import { useWinniesMotion } from "./use-winnies-motion";

/** The `useState` key that says the Landing's entrance was had in this page load. */
const PLAYED = "landing:entrance-played";

/**
 * The Landing's parts below the hero come in as they scroll into view (#650): every `[data-entrance]` under the
 * Landing's root, in the page's order (`utils/motion/entrance.ts`). Once per page load, on the Landing's first mount
 * in it, as the hero's wordmark drops once per page load: a later visit in the same page load shows every part at
 * once. Browser only: `onMounted` does not run on the server, which renders every part at rest. Call it in the
 * Landing's container; its `onMounted` runs after the hero's, which starts the drop, and before the layout's, which
 * drops the on-load poses, so a part goes from its pose to its wait without showing.
 *
 * @param root the Landing's root element
 */
export function useLandingEntrance(root: () => HTMLElement | null | undefined): void {
  const m = useWinniesMotion();
  const played = useState(PLAYED, () => false);
  let stop = () => {};
  onMounted(() => {
    const el = root();
    if (played.value || !el)
      return;
    played.value = true;
    stop = startEntrance(m, [
      ...el.querySelectorAll<HTMLElement>("[data-entrance]"),
    ]);
  });
  onBeforeUnmount(() => stop());
}
