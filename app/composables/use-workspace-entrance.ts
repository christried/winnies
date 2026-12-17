import { useWinnieStore } from "~/stores/winnies";
import { WORKSPACE_ENTRANCE } from "~/utils/motion/entrance";

/**
 * The Workspace's entrance (#729, #821): the summary, the Reset's note, the Bench, the add row and the rows in view at first paint
 * come in one after another, in both Looks, and every other row stands at rest (`firstScreen`). Once per page load
 * (`usePageEntrance`). A Winnie switch and rows that the live Workspace's poll (#669) brings show at once: the parts
 * were picked at the start, so a row that comes later is none of them.
 *
 * The entrance is over before any row travel can start. A travel follows the Owner's press or key (a Won, a pin, a
 * drag, an add, a delete) or the poll's change from another device, and each of them, as a Winnie switch, ends every
 * entrance still under way at rest first: a row's measured place is then where it stands.
 *
 * @param root the Workspace's root element
 */
export function useWorkspaceEntrance(root: () => HTMLElement | null | undefined): void {
  const stop = usePageEntrance("workspace", root, () => ({ ...WORKSPACE_ENTRANCE }));
  const { currentWinnie, changedElsewhere } = storeToRefs(useWinnieStore());
  const unwatch = watch([
    () => currentWinnie.value?.id,
    changedElsewhere,
  ], () => end(), { flush: "sync" });
  const options = { capture: true, passive: true };
  /** Ends the entrance at rest, once, and stops listening. */
  function end() {
    unwatch();
    window.removeEventListener("pointerdown", end, options);
    window.removeEventListener("keydown", end, options);
    stop();
  }
  onMounted(() => {
    window.addEventListener("pointerdown", end, options);
    window.addEventListener("keydown", end, options);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("pointerdown", end, options);
    window.removeEventListener("keydown", end, options);
    unwatch();
  });
}
