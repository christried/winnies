import env from "../../../utils/env";

// Sort into Genres (spec #655 stories 1 to 7, #712): Winnies asks Claude to sort up to 100 of the Games it may sort, and
// answers how many were sorted, fit no Genre, failed and are left. Without a key for Claude it refuses.
export default defineAdminEventHandler(async (event) => {
  const result = await sortIntoGenres(env.ANTHROPIC_API_KEY);
  if ("off" in result)
    throw apiError(result.off);

  logAdminWrite({ adminId: event.context.user.id, action: "catalog.genres.sort" });
  return result;
});
