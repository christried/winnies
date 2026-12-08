import type { Language, ThemePreference } from "~~/shared/constants";
import { eq } from "drizzle-orm";
import { db } from "..";
import { user } from "../schema";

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
