import type { MaybeRefOrGetter, Ref } from "vue";
import type { AdminListPage, AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminPagesState } from "~/utils/admin-list-view";
import { adminPagingQuery, adminViewQuery, readAdminPaging } from "~/utils/admin-list-view";
import { listPageCount } from "~/utils/pages";

/**
 * One of the admin panel's lists in pages (spec #808 stories 1 to 6, #832): the page and its size held in the address,
 * the page read with the page, and again whenever the address or the list's query changes. The Games, the Time checks,
 * the Winnies and the Owners use it.
 * @param path the admin API's list
 * @param query what the list is asked for besides its page: its search, filters and sort
 * @returns the page's rows, where the list stands (`paging`), the first read's error, and the means to go to a page, to
 *   choose a size, to change what the list shows, to show a row's change and to read the page again
 */
export async function useAdminPages<Row extends { id: string }>(path: string, query: MaybeRefOrGetter<Record<string, string>> = {}) {
  const route = useRoute();
  const router = useRouter();
  const asked = computed(() => readAdminPaging(route.query));
  const { data, error, refresh } = await useFetch<AdminListPage<Row>>(path, {
    query: computed(() => ({
      ...toValue(query),
      page: String(asked.value.page),
      size: String(asked.value.size),
    })),
  });

  const rows = ref([]) as Ref<Row[]>;
  const total = ref(0);
  const page = ref(1);
  watch(data, (answer) => {
    rows.value = answer?.rows ?? [];
    total.value = answer?.total ?? 0;
    page.value = answer?.page ?? 1;
  }, { immediate: true });

  const paging = computed<AdminPagesState>(() => ({
    page: page.value,
    pageCount: listPageCount(total.value, asked.value.size),
    size: asked.value.size,
    total: total.value,
  }));

  /**
   * Shows another page, as a new history entry.
   * @param next the page, the first being 1
   */
  function showPage(next: number) {
    void router.push({
      query: adminPagingQuery(route.query, { ...asked.value, page: next }),
    });
  }

  /**
   * Shows pages of another size, from page 1, as a new history entry.
   * @param size the rows a page shows
   */
  function showSize(size: AdminPageSize) {
    void router.push({
      query: adminPagingQuery(route.query, { page: 1, size }),
    });
  }

  /**
   * Changes what the list shows, such as its search or a filter, and goes back to page 1.
   * @param changes each address key's new text, undefined to leave it out
   * @param how `replace` to write over the address's entry, as a search being typed does
   */
  function showView(changes: Record<string, string | undefined>, how?: "replace") {
    const to = {
      query: adminViewQuery(route.query, changes),
    };
    void (how === "replace"
      ? router.replace(to)
      : router.push(to));
  }

  /**
   * Shows a write's answer in its row, where it stands: a row the write takes out of the list's filter stays until the
   * page is read again.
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
    paging,
    error,
    showPage,
    showSize,
    showView,
    update,
    refresh,
  };
}
