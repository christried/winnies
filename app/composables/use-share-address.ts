import type { FirstLoadError } from "./use-shared-poll";
import { shareCodeOf } from "#shared/utils/share-links";

// A segment that ends in no share code leads to no Winnie: Gone, as the API's 404 says it, without asking.
const NO_SUCH_SHARE_LINK: FirstLoadError = { statusCode: 404 };

/**
 * The first load of a Share Link's surface (ADR 0009, #610): the share code out of the address's segment, and the
 * Winnie it leads to. The Shared View and the Overlay start from it. The page stays rendered on the server with its
 * data (spec #432 "First load"): `lazy` lets a navigation in the browser go on before the answer, and the server's
 * render still waits for it.
 *
 * @returns once awaited: `code`, null when the segment ends in none; `data`, the first snapshot; and `error`, the
 *   first load's, a 404 when there is no code to ask by
 */
export function useShareAddress() {
  const code = shareCodeOf(String(useRoute().params.segment));

  return useFetch(`/api/share/${code}`, { lazy: true, immediate: code !== null }).then(({ data, error }) => ({
    code,
    data,
    error: code === null
      ? shallowRef<FirstLoadError | null | undefined>(NO_SUCH_SHARE_LINK)
      : error,
  }));
}

/**
 * Leads an address that is not the Winnie's current one to it (ADR 0009): an older name part, anyone's own words, or
 * an alias of the page. On the server the answer is a permanent redirect that keeps the query; in the browser the
 * address is replaced. Call it once the first load is in.
 *
 * @param path the surface's current path, from the Winnie's name and share code
 * @returns the navigation, to await; nothing when the address is the current one already
 */
export function leadToShareAddress(path: string) {
  const route = useRoute();
  if (route.path === path)
    return;
  return navigateTo({ path, query: route.query, hash: route.hash }, { redirectCode: 308, replace: true });
}
