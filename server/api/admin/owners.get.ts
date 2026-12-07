import { findAllOwners } from "../../db/queries/admin";

// The admin panel's Owners (#586): every Owner, with their email, join date, number of Winnies and role.
export default defineAdminEventHandler(() => findAllOwners());
