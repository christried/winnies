import z from "zod";
import { LANGUAGES, THEME_PREFERENCE } from "../constants";

export const themePreferenceSchema = z.enum(THEME_PREFERENCE);

export const languageSchema = z.enum(LANGUAGES);
