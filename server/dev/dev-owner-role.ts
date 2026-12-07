import type { Role } from "../../shared/constants";

// Which dev Owner is an Admin (#584), apart from the handler: no database and no auth import, so
// dev-owner-role.test.ts can run it. It lives in this folder, so only the builds that carry the dev sign-in carry it.

/** The dev Owner the dev sign-in makes an Admin: `/api/dev/sign-in?as=admin`. */
export const ADMIN_OWNER_NAME = "admin";

/**
 * What the dev sign-in writes about a dev Owner's role, on creating them and on signing them in again.
 *
 * @param ownerName the dev Owner's name, as `parseSignInQuery` read it
 * @returns the role `admin` for the dev Owner `admin`; nothing for any other, so a new one gets the column's default
 *   and one who was given a role in the admin panel keeps it
 */
export function devOwnerRole(ownerName: string): { role?: Role } {
  return ownerName === ADMIN_OWNER_NAME
    ? { role: "admin" }
    : {};
}
