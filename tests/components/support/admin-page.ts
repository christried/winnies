// An admin panel page in a story (#584, #585): its content inside the page's `main`, as the admin layout shows it.
import type { VNode } from "vue";
import { h } from "vue";

/** The admin layout's width (`app/layouts/admin.vue`). */
export const ADMIN_PAGE_WIDTH = "1240px";

/**
 * The content inside the page's `main`, at a width.
 *
 * @param content what the page shows
 * @param width the page's width
 * @returns the page
 */
export function adminPage(content: VNode, width = ADMIN_PAGE_WIDTH) {
  return h("main", { style: `box-sizing:border-box;width:100%;max-width:${width};padding:16px` }, [content]);
}
