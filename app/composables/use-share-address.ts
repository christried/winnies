import type { InternalApi } from "nitropack/types";
import type { FirstLoadError } from "./use-shared-poll";
import { shareCodeOf } from "#shared/utils/share-links";

// A segment that ends in no share code leads to no Winnie: Gone, as the API's 404 says it, without asking.
const NO_SUCH_SHARE_LINK: FirstLoadError = { statusCode: 404 };

/** The surface of a Share Link: the Shared View, or the Overlay, whose snapshot carries its Owner's settings (#688). */
export type ShareSurface = "view" | "overlay";

/** The snapshot a surface loads and polls. */
export type ShareSnapshot<S extends ShareSurface> = S extends "overlay"
  ? InternalApi["/api/share/:code/overlay"]["get"]
  : InternalApi["/api/share/:code"]["get"];

/**
 * Where a surface of a Share Link asks for its snapshot: the Shared View's carries no Overlay settings, the Overlay's
 * does (#688, spec #477).
 *
 * @param code the Share Link's code, out of the address
 * @param surface the surface asking
 * @returns the API's path
 */
export function shareSnapshotPath(code: string, surface: ShareSurface) {
  return surface === "overlay"
    ? `/api/share/${code}/overlay`
    : `/api/share/${code}`;
}

/**
 * The first load of a Share Link's surface (ADR 0009, #610): the share code out of the address's segment, and the
 * Winnie it leads to. The Shared View and the Overlay start from it. The page stays rendered on the server with its
 * data (spec #432 "First load"): `lazy` lets a navigation in the browser go on before the answer, and the server's
 * render still waits for it.
 *
 * @param surface the surface asking, whose snapshot it loads (`shareSnapshotPath`)
 * @returns once awaited: `code`, null when the segment ends in none; `data`, the first snapshot; and `error`, the
 *   first load's, a 404 when there is no code to ask by
 */
export function useShareAddress<S extends ShareSurface = "view">(surface: S = "view" as S) {
  const code = shareCodeOf(String(useRoute().params.segment));

  return useFetch<ShareSnapshot<S>>(shareSnapshotPath(code ?? "", surface), { lazy: true, immediate: code !== null }).then(({ data, error }) => ({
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
