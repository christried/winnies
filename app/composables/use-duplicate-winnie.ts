import type { WinnieWithChallenges } from "~/stores/winnies";
import { duplicateRefusal } from "~/utils/duplicate-winnie";

/**
 * Duplicate Winnie (R3a's server action), shared by the Winnie's menu (#413) and the Complete area's "Run it again"
 * (#424). The copy is added and selected; a Quota's refusal says which Quota in an error toast and leaves the selection
 * where it was, as nothing was copied. The success toast is the caller's: the two say different things.
 * @returns `duplicating`, true while a copy is asked for (one request at a time, wherever it was asked), and
 * `duplicate()`, which resolves to the selected copy, or null when nothing was copied
 */
export function useDuplicateWinnie() {
  const winnieStore = useWinnieStore();
  const { currentWinnie, totalCount } = storeToRefs(winnieStore);
  const clock = useSurfaceClock();
  const duplicating = useState("duplicating-winnie", () => false);

  async function duplicate(): Promise<WinnieWithChallenges | null> {
    const winnie = currentWinnie.value;
    if (!winnie || duplicating.value)
      return null;
    const original = { name: winnie.name, challengeCount: totalCount.value };
    duplicating.value = true;
    try {
      const copy = await $fetch(`/api/winnies/${winnie.id}/duplicate`, { method: "POST" });
      winnieStore.addDuplicate(copy);
      return copy;
    }
    catch (error) {
      const refusal = duplicateRefusal(error, original, clock.now.value);
      if (refusal)
        useToast().error(refusal);
      else
        toastApiError(error);
      return null;
    }
    finally {
      duplicating.value = false;
    }
  }

  return {
    duplicating: readonly(duplicating),
    duplicate,
  };
}
