import type { Buffer } from "node:buffer";
import type { AvatarChoice } from "~~/shared/constants";
import { and, eq } from "drizzle-orm";
import { db } from "..";
import { avatar, user } from "../schema";
import { claimQuota } from "./quota";

// An Owner's Avatar (#614): the uploaded picture's row and, on the user, the choice and the copy of the hash that the
// session carries. A write changes both in one transaction, so the session never names a picture that is not there.

/** What the session's user carries of the Avatar. */
const SESSION_AVATAR = { avatar: user.avatar, avatarHash: user.avatarHash };

/**
 * Stores an Owner's uploaded picture in place of the one before it, and makes the upload their Avatar. The upload is
 * taken out of the Owner's Avatar upload Quota (#636), Admins' too; refused, nothing is stored.
 * @param userId The signed in user.
 * @param picture The stored picture: its bytes and their content hash.
 * @param picture.bytes The 256 × 256 WebP.
 * @param picture.hash Its content hash.
 * @returns The choice and the hash, as the session carries them now; throws a 429 with a `QuotaRefusal` when the
 * Quota has no upload left.
 */
export async function saveAvatar(userId: string, picture: { bytes: Buffer; hash: string }) {
  return db.transaction(async (tx) => {
    // First the user: without one there is nothing to hang the picture on
    const [saved] = await tx
      .update(user)
      .set({ avatar: "upload", avatarHash: picture.hash })
      .where(eq(user.id, userId))
      .returning(SESSION_AVATAR);

    // The account was deleted while its session was still alive
    if (!saved)
      throw apiError("account-not-found");

    // Throwing takes the user's change back
    await claimQuota(tx, userId, { avatars: 1 });

    await tx
      .insert(avatar)
      .values({ userId, ...picture })
      .onConflictDoUpdate({
        target: avatar.userId,
        set: {
          ...picture,
          createdAt: new Date(),
        },
      });

    return saved;
  });
}

/**
 * Remove picture: deletes an Owner's uploaded picture and sets their Avatar back to the sign-in picture.
 * @param userId The signed in user.
 * @returns The choice and the hash, as the session carries them now.
 */
export async function removeAvatar(userId: string) {
  return db.transaction(async (tx) => {
    await tx.delete(avatar).where(eq(avatar.userId, userId));

    const [saved] = await tx
      .update(user)
      .set({ avatar: "sign-in", avatarHash: null })
      .where(eq(user.id, userId))
      .returning(SESSION_AVATAR);

    // The account was deleted while its session was still alive
    if (!saved)
      throw apiError("account-not-found");

    return saved;
  });
}

/**
 * Stores which Avatar an Owner chose. The uploaded picture stays whatever they choose; only Remove picture deletes it.
 * @param userId The signed in user.
 * @param choice The sign-in picture, the upload or the initial.
 * @returns The choice and the hash, as the session carries them now.
 */
export async function chooseAvatar(userId: string, choice: AvatarChoice) {
  return db.transaction(async (tx) => {
    const [saved] = await tx
      .update(user)
      .set({ avatar: choice })
      .where(eq(user.id, userId))
      .returning(SESSION_AVATAR);

    // The account was deleted while its session was still alive
    if (!saved)
      throw apiError("account-not-found");

    // Throwing takes the choice back
    if (choice === "upload" && !saved.avatarHash)
      throw apiError("no-avatar-upload");

    return saved;
  });
}

/**
 * Reads an Owner's own uploaded picture by its address.
 * @param userId The signed in user.
 * @param hash The content hash in the address.
 * @returns The picture's bytes, or undefined when the Owner has no picture with that hash.
 */
export async function findAvatar(userId: string, hash: string) {
  const [found] = await db
    .select({ bytes: avatar.bytes })
    .from(avatar)
    .where(and(eq(avatar.userId, userId), eq(avatar.hash, hash)));

  return found?.bytes;
}
