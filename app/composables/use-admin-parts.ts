import type { MaybeRefOrGetter, Ref } from "vue";
import type { AdminPart } from "#shared/utils/admin-catalog";

/**
 * One of the admin panel's long lists, loaded a part at a time (spec #654, #702): the first part with the page, again
 * whenever the query changes, and each next one on "Show more", asked for after the last row shown (`AdminPart`) and
 * added below. The lists of Games and of Time checks (#705) use it.
 * @param path the admin API's list
 * @param query what the list is asked for: its filter and search, without the part
 * @returns the rows loaded so far, whether more follow, the first read's error, and the means to load more, to show a
 *   row's change and to read the list again from its first part
 */
export async function useAdminParts<Row extends { id: string }>(path: string, query: MaybeRefOrGetter<Record<string, string>>) {
  const asked = computed(() => toValue(query));
  const { data, error, refresh } = await useFetch<AdminPart<Row>>(path, { query: asked });

  const rows = ref([]) as Ref<Row[]>;
  const more = ref(false);
  const loadingMore = ref(false);
  watch(data, (part) => {
    rows.value = part?.rows ?? [];
    more.value = part?.more ?? false;
  }, { immediate: true });

  /** Loads the part after the last row shown. A part for a query changed meanwhile is dropped; a failure is a toast. */
  async function showMore() {
    const last = rows.value.at(-1);
    if (!last || loadingMore.value)
      return;
    const forQuery = asked.value;
    loadingMore.value = true;
    try {
      const part = await $fetch<AdminPart<Row>>(path, {
        query: { ...forQuery, after: last.id },
      });
      if (forQuery !== asked.value)
        return;
      // A row a write moved past the part's edge meanwhile is shown once
      const shown = new Set(rows.value.map(row => row.id));
      rows.value = [
        ...rows.value,
        ...part.rows.filter(row => !shown.has(row.id)),
      ];
      more.value = part.more;
    }
    catch (failure) {
      toastApiError(failure);
    }
    finally {
      loadingMore.value = false;
    }
  }

  /**
   * Shows a write's answer in its row, where it stands: a row the write takes out of the list's filter stays until the
   * list is read again.
   * @param id the row
   * @param change what the write changed
   */
  function update(id: string, change: Partial<Row>) {
    rows.value = rows.value.map(row => row.id === id
      ? {
          ...row,
          ...change,
        }
      : row);
  }

  return {
    rows,
    more,
    loadingMore,
    error,
    showMore,
    update,
    refresh,
  };
}
