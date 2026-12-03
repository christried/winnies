/** A Winnie's two public addresses. */
export interface ShareLinks {
  /** The Shared View: the Share Link. */
  view: string;
  /** The Overlay, for OBS. */
  overlay: string;
}

/**
 * A Winnie's Shared View and Overlay addresses (#396). The Share menu and the Complete area (#424) hand out the same.
 * @param origin the site's origin, e.g. "https://winnies.example"
 * @param shareSlug the Winnie's Share Link slug
 * @returns both addresses
 */
export function shareLinks(origin: string, shareSlug: string): ShareLinks {
  const view = `${origin}/shared/${shareSlug}`;
  return { view, overlay: `${view}/overlay` };
}
