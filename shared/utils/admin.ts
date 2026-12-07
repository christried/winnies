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

/**
 * Whether an Admin may delete an Owner or change their role in the admin panel (#586): anyone's account but their own,
 * so that no Admin locks themselves out (spec #566, story 48). The admin API refuses the rest, and the panel offers it
 * not.
 * @param adminId the acting Admin
 * @param ownerId the Owner the write is about, as the route or the list names them
 * @returns false for the Admin's own account, in whatever case its uuid is written
 */
export function mayChangeAccount(adminId: string, ownerId: string): boolean {
  return adminId.toLowerCase() !== ownerId.toLowerCase();
}
