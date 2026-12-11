import type { Runs } from "#shared/utils/runs";
import { apiErrorMessage } from "~/utils/api-error";

/**
 * A Gauntlet's Runs as a Runs dialog loads them (#736): each time it opens, from the Owner's read or the public one. A
 * later load wins over an earlier one, and a failure is worded for the dialog.
 * @param path where to load them from, read at each load; null loads nothing
 * @returns the Runs once loaded, why they were not, and the load
 */
export function useRuns(path: () => string | null) {
  const { t } = useI18n();
  const runs = ref<Runs | null>(null);
  const error = ref<string | undefined>();
  let loads = 0;

  /** Loads the Runs afresh. */
  async function load() {
    const from = path();
    if (!from)
      return;
    const current = ++loads;
    runs.value = null;
    error.value = undefined;
    try {
      const answer = await $fetch<Runs>(from);
      if (current === loads)
        runs.value = answer;
    }
    catch (failure) {
      if (current === loads)
        error.value = apiErrorMessage(failure, t);
    }
  }

  return { runs, error, load };
}
