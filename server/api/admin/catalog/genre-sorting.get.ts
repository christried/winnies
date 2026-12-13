import env from "../../../utils/env";

// What the Catalog's page shows by Sort into Genres (spec #655, #712): how many Games Winnies may sort, and whether it
// can, which takes a key for Claude.
export default defineAdminEventHandler(() => genreSortingState(env.ANTHROPIC_API_KEY));
