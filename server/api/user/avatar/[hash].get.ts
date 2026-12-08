import { findAvatar } from "~~/server/db/queries/avatar";

// An Owner's uploaded Avatar (#614, spec #602), served to that Owner and nobody else: the picture is looked up under
// the asking Owner's own id, so another Owner's address answers what an address of no picture answers. The address
// carries the content hash, so the picture under it never changes: the Owner's browser, and no shared cache, may keep
// it for good.
export default defineAuthenticatedEventHandler(async (event) => {
  const bytes = await findAvatar(event.context.user.id, getRouterParam(event, "hash") ?? "");
  if (!bytes)
    throw apiError("avatar-not-found");

  setResponseHeaders(event, {
    "content-type": "image/webp",
    "cache-control": "private, max-age=31536000, immutable",
    // The bytes are a picture and nothing else, whatever a browser would guess
    "x-content-type-options": "nosniff",
  });
  return bytes;
});
