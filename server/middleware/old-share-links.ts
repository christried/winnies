import { findShareAddressBySlug } from "~~/server/db/queries/winnie";
import { oldShareAddress, overlayPath, sharePath } from "~~/shared/utils/share-links";

// A Share Link from before 1.5.0 (ADR 0009, #610): `/shared/<uuid>` and its `/overlay` answer a permanent redirect to
// the Winnie's address of today, query included, since an Overlay pasted into OBS and a link in a chat cannot be
// updated. A UUID no Winnie has is left to the page, which shows Gone. Every other request passes untouched and
// unread: the database is asked only for an old address.
export default defineEventHandler(async (event) => {
  if (event.method !== "GET" && event.method !== "HEAD")
    return;

  const url = getRequestURL(event);
  const old = oldShareAddress(url.pathname);
  if (!old)
    return;

  const winnie = await findShareAddressBySlug(old.shareSlug);
  if (!winnie)
    return;

  const path = old.overlay
    ? overlayPath(winnie)
    : sharePath(winnie);
  return sendRedirect(event, `${path}${url.search}`, 308);
});
