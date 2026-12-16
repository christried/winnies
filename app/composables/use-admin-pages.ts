import type { MaybeRefOrGetter } from "vue";
import type { AdminListPage, AdminPageSize } from "#shared/utils/admin-pages";
import { adminListPages } from "~/utils/admin-list-pages";
import { adminAddressWrites, adminPagingQuery, adminViewQuery, readAdminPaging } from "~/utils/admin-list-view";

/**
 * One of the admin panel's lists in pages (spec #808 stories 1 to 6, #832): the page and its size held in the address,
 * the page read with the page, and again whenever the address or the list's query changes. A read that fails after the
 * first is a toast, and the rows shown stay (`adminListPages`). A change of the address asked while another is on its
 * way joins it (`adminAddressWrites`). The Games, the Time checks, the Winnies and the Owners use it.
 * @param path the admin API's list
 * @param query what the list is asked for besides its page: its search, filters and sort
 * @param inList whether the list still has a row as it shows now, after a write: a row it no longer has moves the page
 *   asked for next (`adminPageAfterLeaving`); every row by default
 * @returns the page's rows, where the list stands (`paging`), the first read's error, and the means to go to a page, to
 *   choose a size, to change what the list shows, to show a row's change and to read the page again
 */
export async function useAdminPages<Row extends { id: string }>(path: string, query: MaybeRefOrGetter<Record<string, string>> = {}, inList?: (row: Row) => boolean) {
  const route = useRoute();
  const router = useRouter();
  const asked = computed(() => readAdminPaging(route.query));
  const write = adminAddressWrites({
    query: () => route.query,
    navigate: (query, entry) => entry === "replace"
      ? router.replace({ query })
      : router.push({ query }),
  });
  const { data, error, refresh } = await useFetch<AdminListPage<Row>>(path, {
    query: computed(() => ({
      ...toValue(query),
      page: String(asked.value.page),
      size: String(asked.value.size),
    })),
  });

  const { rows, paging, showPage, update } = adminListPages<Row>({
    data,
    error,
    asked,
    refresh,
    goTo: page => write(query => adminPagingQuery(query, {
      ...readAdminPaging(query),
      page,
    })),
    failed: failure => toastApiError(failure),
  }, inList);

  /**
   * Shows pages of another size, from page 1, as a new history entry.
   * @param size the rows a page shows
   */
  function showSize(size: AdminPageSize) {
    write(query => adminPagingQuery(query, { page: 1, size }));
  }

  /**
   * Changes what the list shows, such as its search or a filter, and goes back to page 1.
   * @param changes each address key's new text, undefined to leave it out
   * @param how `replace` to write over the address's entry, as a search being typed does
   */
  function showView(changes: Record<string, string | undefined>, how?: "replace") {
    write(query => adminViewQuery(query, changes), how);
  }

  return {
    rows,
    paging,
    error,
    showPage,
    showSize,
    showView,
    update,
    refresh,
  };
}
