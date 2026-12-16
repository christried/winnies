import type { FieldErrorCode } from "../utils/api-error";
import { z } from "zod";
import { MAX_GENRE_DESCRIPTION_LENGTH, MAX_GENRE_NAME_LENGTH } from "../utils/genres";

const NAME_REQUIRED: FieldErrorCode = "name-required";
const NAME_TOO_LONG: FieldErrorCode = "name-too-long";
const DESCRIPTION_REQUIRED: FieldErrorCode = "description-required";
const DESCRIPTION_TOO_LONG: FieldErrorCode = "description-too-long";

// A Genre's name in one language (ADR 0014, #836): its words as an Admin typed them, the blanks around them dropped.
const genreNameSchema = z.string(NAME_REQUIRED).trim().min(1, NAME_REQUIRED).max(MAX_GENRE_NAME_LENGTH, NAME_TOO_LONG);

// An Admin's new Genre, or a Genre renamed and described (#836): both names, and the one line in English Winnies sorts
// by. A new one's key is its English name's (`genreKeyOf`), the route's to make. The Genres tab checks it before it
// sends, and the API checks it again.
export const genreBodySchema = z.object({
  nameEn: genreNameSchema,
  nameDe: genreNameSchema,
  description: z.string(DESCRIPTION_REQUIRED)
    .trim()
    .min(1, DESCRIPTION_REQUIRED)
    .max(MAX_GENRE_DESCRIPTION_LENGTH, DESCRIPTION_TOO_LONG),
});

/** What an Admin sends for a Genre. */
export type GenreBody = z.input<typeof genreBodySchema>;
