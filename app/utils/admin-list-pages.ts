import type { Ref } from "vue";
import type { AdminListPage, AdminPaging } from "../../shared/utils/admin-pages";
import type { AdminPagesState } from "./admin-list-view";
import { computed, ref, watch } from "vue";
import { listPageCount } from "./pages";

// One of the admin panel's lists in pages (spec #808 stories 1 to 6, #832) as its page holds it between reads, without
// Nuxt: `useAdminPages` hands it the read, the address and the toast, so a node test drives it with its own.

/** What the list reads and where its address stands. */
export interface AdminListSource<Row> {
  /** The page's read: its answer, none before it and after a read that failed. */
  data: Readonly<Ref<AdminListPage<Row> | undefined>>;
  /** Why the last read failed; none once one answered. */
  error: Readonly<Ref<unknown>>;
  /** The page and size the address asks for. */
  asked: Readonly<Ref<AdminPaging>>;
  /** Reads the page the address asks for again. */
  refresh: () => Promise<unknown>;
  /** Goes to another page of the address, as a new history entry. */
  goTo: (page: number) => void;
  /** Says a read failed: the usual toast. */
  failed: (error: unknown) => void;
}

/**
 * The rows a list shows and where it stands. A read that fails after the first leaves both as they were, and says so:
 * the page never empties for a failure (the first read's failure is the page's, which shows the error page).
 * @param source what the list reads, and its address
 * @returns the rows, where the list stands, and the means to go to a page and to show a row's change
 */
export function adminListPages<Row extends { id: string }>(source: AdminListSource<Row>) {
  const rows = ref([]) as Ref<Row[]>;
  const total = ref(0);
  const page = ref(1);
  watch(source.data, (answer) => {
    if (!answer)
      return;
    rows.value = answer.rows;
    total.value = answer.total;
    page.value = answer.page;
  }, { immediate: true });
  watch(source.error, (error) => {
    if (error)
      source.failed(error);
  });

  const paging = computed<AdminPagesState>(() => ({
    page: page.value,
    pageCount: listPageCount(total.value, source.asked.value.size),
    size: source.asked.value.size,
    total: total.value,
  }));

  /**
   * Shows another page, as a new history entry.
   * @param next the page, the first being 1
   */
  function showPage(next: number) {
    source.goTo(next);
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

  return { rows, paging, showPage, update };
}
