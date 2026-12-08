import { Buffer } from "node:buffer";
import { saveAvatar } from "~~/server/db/queries/avatar";
import { MAX_AVATAR_UPLOAD_BYTES } from "~~/shared/constants";

// An Owner uploads their Avatar (#614, spec #602): the request's body is the picture file itself, as the browser
// shrank it. At most 1 MB; what is stored is made here (`avatarPicture`), whatever was sent. The upload becomes the
// Owner's Avatar at once.
export default defineAuthenticatedEventHandler(async (event) => {
  // Refused before the body is read where the request says its size; a body that says nothing is measured after.
  if (Number(getRequestHeader(event, "content-length")) > MAX_AVATAR_UPLOAD_BYTES)
    throw apiError("avatar-too-large");

  const upload = await readRawBody(event, false);
  if (upload && upload.length > MAX_AVATAR_UPLOAD_BYTES)
    throw apiError("avatar-too-large");

  const picture = await avatarPicture(upload ?? Buffer.alloc(0));

  const saved = await saveAvatar(event.context.user.id, picture);
  await refreshSessionCache(event);

  return saved;
});
