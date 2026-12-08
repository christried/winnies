import z from "zod";
import { AVATAR_CHOICES, LANGUAGES, THEME_PREFERENCE } from "../constants";

export const themePreferenceSchema = z.enum(THEME_PREFERENCE);

export const languageSchema = z.enum(LANGUAGES);

export const avatarChoiceSchema = z.enum(AVATAR_CHOICES);
