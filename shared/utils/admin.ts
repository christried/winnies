import type { Role } from "../constants";

const ADMIN: Role = "admin";

/**
 * Whether someone is an Admin (`GLOSSARY.md`): an Owner with the role `admin`. The one rule every guard of the admin
 * panel asks (#584): the admin API's handler, the pages' middleware and the account menu.
 * @param user the Owner as a session or a database row carries them, or nobody
 * @returns true only for the role `admin`, exactly
 */
export function isAdmin(user: { role?: unknown } | null | undefined): boolean {
  return user?.role === ADMIN;
}
