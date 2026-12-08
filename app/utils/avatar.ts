import type { AvatarChoice } from "../../shared/constants";
import type { MessageKey, Translate } from "./translate";
import { AVATAR_SENT_SIZE, AVATAR_TYPES, MAX_AVATAR_FILE_BYTES } from "../../shared/constants";
import { avatarInitial } from "./nav";

// An Owner's Avatar (#614, spec #602) as the browser needs it: which one shows for a choice, which file the picker
// takes, and the square it cuts out of one. Pure, so a node test runs it; the cutting itself is `avatar-shrink.ts`.

/** What of an Owner decides their Avatar: the session's user has all of it. */
export interface AvatarOwner {
  name: string;
  /** The picture the first sign-in brought, if any. */
  image?: string | null;
  /** What the Owner chose; absent reads as the sign-in picture. */
  avatar?: AvatarChoice | null;
  /** The content hash of their uploaded picture, if they have one. */
  avatarHash?: string | null;
}

/** What an Avatar draws: a picture's address, or the Owner's initial. */
export type ShownAvatar = { picture: string } | { initial: string };

/**
 * The address the Owner's own uploaded picture loads from. The hash is in it, so a new upload is a new address and the
 * browser may keep the old one for good.
 *
 * @param hash the upload's content hash
 * @returns the address, from the site's root
 */
export function uploadedAvatarPath(hash: string): string {
  return `/api/user/avatar/${hash}`;
}

/**
 * The Avatar an Owner's choice shows: the upload, the sign-in picture or the initial. A choice whose picture is not
 * there falls back: the upload to the sign-in picture, the sign-in picture to the initial.
 *
 * @param owner the Owner, as the session carries them
 * @returns the picture's address, or the initial
 */
export function shownAvatar(owner: AvatarOwner): ShownAvatar {
  if (owner.avatar === "upload" && owner.avatarHash) {
    return {
      picture: uploadedAvatarPath(owner.avatarHash),
    };
  }
  if (owner.avatar !== "initial" && owner.image)
    return { picture: owner.image };
  return {
    initial: avatarInitial(owner.name),
  };
}

/** Why the picker refuses a file before sending it. */
export type AvatarFileRefusal = "wrong-type" | "too-big";

/**
 * Checks a picked file before anything is sent: its type, then its size.
 *
 * @param file the file's type and size, as the browser reports them
 * @param file.type its MIME type
 * @param file.size its size in bytes
 * @returns why it is refused, or null for a file the picker takes
 */
export function avatarFileRefusal(file: { type: string; size: number }): AvatarFileRefusal | null {
  if (!(AVATAR_TYPES as readonly string[]).includes(file.type))
    return "wrong-type";
  if (file.size > MAX_AVATAR_FILE_BYTES)
    return "too-big";
  return null;
}

/**
 * The centred square of a picture and the side it is sent with: at most `AVATAR_SENT_SIZE`, never bigger than it is.
 *
 * @param width the picture's width in pixels
 * @param height the picture's height in pixels
 * @returns where the square starts, its side, and the side of what is sent
 */
export function avatarCrop(width: number, height: number): { left: number; top: number; side: number; size: number } {
  const side = Math.min(width, height);
  return {
    left: Math.floor((width - side) / 2),
    top: Math.floor((height - side) / 2),
    side,
    size: Math.min(side, AVATAR_SENT_SIZE),
  };
}

const CHOSEN: Record<AvatarChoice, MessageKey> = {
  "sign-in": "profile.avatar.chosen.signIn",
  "upload": "profile.avatar.chosen.upload",
  "initial": "profile.avatar.chosen.initial",
};

/**
 * What a toast says once the Owner's choice of Avatar is saved (spec #602 story 80), as Save picture and Remove picture
 * say theirs.
 * @param choice the Avatar chosen
 * @param t the reader's translate function
 * @returns the sentence
 */
export function avatarChoiceMessage(choice: AvatarChoice, t: Translate): string {
  return t(CHOSEN[choice]);
}
