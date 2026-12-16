import { readAdminGenres } from "../../../db/queries/genres";

// The Genres tab (ADR 0014, spec #808 stories 39 and 40, #836): every Genre of the list in its order, with both names,
// the line Winnies sorts by and how many Games have it.
export default defineAdminEventHandler(() => readAdminGenres());
