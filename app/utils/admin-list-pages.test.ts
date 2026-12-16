import type { AdminListPage, AdminPaging } from "../../shared/utils/admin-pages";
import { describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { adminListPages } from "./admin-list-pages";

// One of the admin panel's lists in pages (spec #808 stories 1 to 6, #832), as its page holds it between reads: what a
// failed read leaves, and where a page change goes once rows left the page shown. The read, the address and the toast
// are the test's.

interface Row {
  id: string;
  given: boolean;
}

/**
 * A page of rows, none given.
 * @param ids the rows' ids
 * @param page the page answered
 * @param total how many the list has
 * @returns the page as the API answers it
 */
function answer(ids: string[], page = 1, total = 30): AdminListPage<Row> {
  return {
    rows: ids.map(id => ({ id, given: false })),
    total,
    page,
  };
}

/**
 * The list over a read the test answers.
 * @param first the first read's answer
 * @param asked the page and size the address asks for
 * @returns the list, its read's data and error, and the spies of the read, the address and the toast
 */
function setup(first: AdminListPage<Row>, asked: AdminPaging = { page: 1, size: 10 }) {
  const data = ref<AdminListPage<Row> | undefined>(first);
  const error = ref<unknown>();
  const refresh = vi.fn(async () => {});
  const goTo = vi.fn();
  const failed = vi.fn();
  const list = effectScope().run(() => adminListPages<Row>({
    data,
    error,
    asked: ref(asked),
    refresh,
    goTo,
    failed,
  }, row => !row.given))!;
  return {
    list,
    data,
    error,
    refresh,
    goTo,
    failed,
  };
}

const PAGE_ONE = [
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
];

describe("a read of the list that fails", () => {
  it("leaves the rows and where the list stands as they were, and says so", async () => {
    const { list, data, error, failed } = setup(answer(PAGE_ONE));
    const failure = new Error("503");

    // As Nuxt's `useFetch` leaves a failed read: no data, and the error
    data.value = undefined;
    error.value = failure;
    await nextTick();

    expect(list.rows.value.map(row => row.id)).toEqual(PAGE_ONE);
    expect(list.paging.value).toMatchObject({ page: 1, pageCount: 3, total: 30 });
    expect(failed).toHaveBeenCalledExactlyOnceWith(failure);
  });

  it("says each failure, and shows the next answer", async () => {
    const { list, data, error, failed } = setup(answer(PAGE_ONE));

    data.value = undefined;
    error.value = new Error("first");
    await nextTick();
    error.value = new Error("second");
    await nextTick();
    data.value = answer(["k", "l"], 2);
    error.value = undefined;
    await nextTick();

    expect(failed).toHaveBeenCalledTimes(2);
    expect(list.rows.value.map(row => row.id)).toEqual(["k", "l"]);
    expect(list.paging.value.page).toBe(2);
  });
});

describe("a page change once rows left the page shown", () => {
  it("goes to the page asked for while every row shown is still in the list", () => {
    const { list, goTo, refresh } = setup(answer(PAGE_ONE));

    list.showPage(2);

    expect(goTo).toHaveBeenCalledExactlyOnceWith(2);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("reads the page shown again in place of the next one, which now starts on it, so no row is skipped", () => {
    const { list, goTo, refresh } = setup(answer(PAGE_ONE));

    for (const id of PAGE_ONE)
      list.update(id, { given: true });
    list.showPage(2);

    expect(refresh).toHaveBeenCalledOnce();
    expect(goTo).not.toHaveBeenCalled();
  });

  it("goes one page back for a later page, and as asked for an earlier one", () => {
    const { list, goTo } = setup(answer(PAGE_ONE.map(id => `${id}3`), 3), { page: 3, size: 10 });

    list.update("a3", { given: true });
    list.showPage(5);
    list.showPage(2);

    expect(goTo.mock.calls).toEqual([
      [4],
      [2],
    ]);
  });
});
