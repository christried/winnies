import type { FieldErrorCode } from "../utils/api-error";
import z from "zod";
import { AVATAR_CHOICES, LANGUAGES, LOOKS, MAX_DISPLAY_NAME_LENGTH, THEME_PREFERENCE } from "../constants";

export const themePreferenceSchema = z.enum(THEME_PREFERENCE);

export const languageSchema = z.enum(LANGUAGES);

export const lookSchema = z.enum(LOOKS);

const NAME_REQUIRED: FieldErrorCode = "name-required";
const NAME_TOO_LONG: FieldErrorCode = "name-too-long";

// An Owner's Display name (#613, spec #602): trimmed, 1 to 30 characters, refused with the codes a Winnie name has. The
// Profile's field checks it in the browser (`app/utils/display-name.ts`), the Owner's route on the server.
export const displayNameSchema = z.string().trim().min(1, NAME_REQUIRED).max(MAX_DISPLAY_NAME_LENGTH, NAME_TOO_LONG);

export const avatarChoiceSchema = z.enum(AVATAR_CHOICES);
