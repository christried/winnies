import type { Language, Look, ThemePreference } from "~~/shared/constants";
import { and, eq, ne } from "drizzle-orm";
import { releaseSeenAfter } from "~~/shared/utils/release-seen";
import { db } from "..";
import { user } from "../schema";
import { deletingChallengesOf } from "./catalog";

/**
 * Stores a user's theme preference.
 * @param userId The signed in user.
 * @param theme The user's preference for theme mode.
 * @returns The successfully stored preference.
 */
export async function updateUserTheme(userId: string, theme: ThemePreference) {
  const [updatedThemePreference] = await db
    .update(user)
    .set({ theme })
    .where(eq(user.id, userId))
    .returning({ theme: user.theme });

  // The account was deleted while its session was still alive
  if (!updatedThemePreference)
    throw apiError("account-not-found");

  return updatedThemePreference;
}

/**
 * Stores a user's reduce-motion preference.
 * @param userId The signed in user.
 * @param reduceMotion Whether the user wants motion reduced.
 * @returns The successfully stored preference.
 */
export async function updateUserReduceMotion(userId: string, reduceMotion: boolean) {
  const [updatedMotionPreference] = await db
    .update(user)
    .set({ reduceMotion })
    .where(eq(user.id, userId))
    .returning({ reduceMotion: user.reduceMotion });

  // The account was deleted while its session was still alive
  if (!updatedMotionPreference)
    throw apiError("account-not-found");

  return updatedMotionPreference;
}

/**
 * Stores a user's language.
 * @param userId The signed in user.
 * @param language The language the user chose.
 * @returns The successfully stored preference.
 */
export async function updateUserLanguage(userId: string, language: Language) {
  const [updatedLanguagePreference] = await db
    .update(user)
    .set({ language })
    .where(eq(user.id, userId))
    .returning({ language: user.language });

  // The account was deleted while its session was still alive
  if (!updatedLanguagePreference)
    throw apiError("account-not-found");

  return updatedLanguagePreference;
}

/**
 * Stores a user's Look (#715).
 * @param userId The signed in user.
 * @param look The Look the user chose.
 * @returns The successfully stored preference.
 */
export async function updateUserLook(userId: string, look: Look) {
  const [updatedLookPreference] = await db
    .update(user)
    .set({ look })
    .where(eq(user.id, userId))
    .returning({ look: user.look });

  // The account was deleted while its session was still alive
  if (!updatedLookPreference)
    throw apiError("account-not-found");

  return updatedLookPreference;
}

/**
 * Marks a Release as seen (What's new, #631): the account remembers the higher of the two versions, never one above the
 * current version (`releaseSeenAfter`). Read and written in one transaction, the row locked, so two devices that mark
 * at once never lower it.
 * @param userId The signed in user.
 * @param version The version marked as seen.
 * @param current The version of this build.
 * @returns The version the account remembers now.
 */
export async function markReleaseSeen(userId: string, version: string, current: string) {
  return db.transaction(async (tx) => {
    const [stored] = await tx
      .select({ releaseSeen: user.releaseSeen })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");

    // The account was deleted while its session was still alive
    if (!stored)
      throw apiError("account-not-found");

    const [saved] = await tx
      .update(user)
      .set({
        releaseSeen: releaseSeenAfter(stored.releaseSeen, version, current),
      })
      .where(eq(user.id, userId))
      .returning({ releaseSeen: user.releaseSeen });
    return saved!;
  });
}

/**
 * Stores an Owner's Display name (#613). Only this write changes it: a later sign-in or a link leaves it.
 * @param userId The signed in user.
 * @param name The name, as `displayNameSchema` reads it.
 * @returns The stored name.
 */
export async function updateUserName(userId: string, name: string) {
  const [updatedName] = await db
    .update(user)
    .set({ name })
    .where(eq(user.id, userId))
    .returning({ name: user.name });

  // The account was deleted while its session was still alive
  if (!updatedName)
    throw apiError("account-not-found");

  return updatedName;
}

/**
 * Deletes an Owner's own account (#616). Their Winnies, Challenges, Quota records, sessions, sign-in accounts and
 * Avatar go with them, by the cascading foreign keys on `user.id`, as with the admin panel's `deleteOwner`, and their
 * Challenges' Games are named again without them. Never an Admin's: the role is read in the same statement, so a role
 * given a moment ago counts and the panel never loses its last Admin.
 * @param userId the signed-in Owner
 * @throws `admin-account` when the Owner is an Admin, `account-not-found` when the account is gone already
 */
export async function deleteOwnAccount(userId: string): Promise<void> {
  const deleted = await db.transaction(async (tx) => {
    return deletingChallengesOf(tx, { ownerId: userId }, async () => {
      const [row] = await tx
        .delete(user)
        .where(and(eq(user.id, userId), ne(user.role, "admin")))
        .returning({ id: user.id });
      return row;
    });
  });
  if (deleted)
    return;

  const [kept] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId));
  throw apiError(kept ? "admin-account" : "account-not-found");
}
