import { genreBodySchema } from "~~/shared/schemas/genre";
import { editGenre } from "../../../../db/queries/genres";

// An Admin's rename of a Genre and its line (ADR 0014, spec #808 story 42, #836): its key, its place and its Games stay.
// A name another Genre has is refused. The Games that fit no Genre are asked again.
export default defineAdminEventHandler(async (event) => {
  const { key } = routeParams(event, genreParamSchema);
  const body = await readValidatedBody(event, genreBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const edited = await editGenre(key, body.data);
  if (edited === "taken")
    throw apiError("genre-name-taken");
  if (edited === "not-found")
    throw apiError("genre-not-found");

  logAdminWrite({ adminId: event.context.user.id, action: "genre.edit", targetId: key });
  return edited;
});
