import { deleteGenre } from "../../../../db/queries/genres";

// An Admin's delete of a Genre (ADR 0014, spec #808 stories 43 and 44, #836): every Game loses it, and one left with none
// is handed back to Winnies, who sorts it again. The Games that fit no Genre are asked again. The list's last Genre stays.
export default defineAdminEventHandler(async (event) => {
  const { key } = routeParams(event, genreParamSchema);

  const deleted = await deleteGenre(key);
  if (deleted === "not-found")
    throw apiError("genre-not-found");
  if (deleted === "last-genre")
    throw apiError("last-genre");

  logAdminWrite({ adminId: event.context.user.id, action: "genre.delete", targetId: key });
  return deleted;
});
