// Vue and the modules are imported explicitly, as `use-winnies-motion.ts` does, so a story can import this file.
import { onBeforeUnmount, onMounted } from "vue";
import { startEntrance } from "../utils/motion/entrance";
import { pendingArrival } from "../utils/section-arrival";
import { useWinniesMotion } from "./use-winnies-motion";

/** The `useState` key that says the Landing's entrance was had in this page load. */
const PLAYED = "landing:entrance-played";

/**
 * Whether the page load starts at the hero (#650): not on its way to a section (`pendingArrival`, #639), and with the
 * hero in view at the place the page starts, the place a reload goes back to (the router's, `history.state.scroll`) or
 * where it is now.
 * @param hero the hero's section, if any
 * @returns true when the hero is in view at the start
 */
function startsAtHero(hero: HTMLElement | null): boolean {
  if (pendingArrival())
    return false;
  if (!hero)
    return true;
  const saved = (history.state as { scroll?: { top?: number } } | null)?.scroll?.top;
  const top = saved ?? window.scrollY;
  return top < hero.getBoundingClientRect().bottom + window.scrollY;
}

/**
 * The Landing's parts below the hero come in as they scroll into view (#650): every `[data-entrance]` under the
 * Landing's root, in the page's order (`utils/motion/entrance.ts`). Once per page load, on the Landing's first mount
 * in it, as the hero's wordmark drops once per page load: a later visit in the same page load shows every part at
 * once. A page load that starts away from the hero (`/#get-started`, a reload further down) does not hold its parts
 * for the hero clip's turn. Browser only: `onMounted` does not run on the server, which renders every part at rest. Call it in the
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
    ], {
      heroInView: startsAtHero(el.querySelector<HTMLElement>("[data-landing-hero]")),
    });
  });
  onBeforeUnmount(() => stop());
}
