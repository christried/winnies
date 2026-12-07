import type { Role } from "../../shared/constants";

// What the nav's container and its drawing parts agree on (#394): the nav's form and the Owner it shows.

/** The three forms of the nav (spec #384): an Owner with Winnies, an Owner with none, and a signed-out visitor. */
export const NAV_FORMS = ["owner", "no-winnies", "signed-out"] as const;
/** One form of the nav. */
export type NavForm = (typeof NAV_FORMS)[number];

/** The signed-in Owner as the nav draws them: the session's name and its picture, from Discord or Twitch. */
export interface NavUser {
  name: string;
  image?: string | null;
  /** The Owner's role: an Admin's account menu leads to the admin panel (#584). */
  role?: Role | null;
}

/**
 * The letter the avatar draws when there is no picture.
 *
 * @param name the Owner's name
 * @returns its first character, upper case; an empty name gives an empty string
 */
export function avatarInitial(name: string): string {
  return [
    ...name.trim(),
  ][0]?.toUpperCase() ?? "";
}
