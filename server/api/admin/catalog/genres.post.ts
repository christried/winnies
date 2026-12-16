import { genreBodySchema } from "~~/shared/schemas/genre";
import { genreKeyOf } from "~~/shared/utils/genres";
import { addGenre } from "../../../db/queries/genres";

// An Admin's new Genre (ADR 0014, spec #808 story 41, #836): both names and the line Winnies sorts by, at the end of the
// list, keyed by its English name. A name another Genre has, or a key the list has, is refused. The Games that fit no
// Genre are asked again.
export default defineAdminEventHandler(async (event) => {
  const body = await readValidatedBody(event, genreBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const key = genreKeyOf(body.data.nameEn);
  if (!key)
    throw fieldError("nameEn", "invalid");

  const added = await addGenre(key, body.data);
  if (added === "taken")
    throw apiError("genre-name-taken");

  logAdminWrite({ adminId: event.context.user.id, action: "genre.add", targetId: key });
  return added;
});
