import type { GenreBody } from "../../shared/schemas/genre";
import type { Translate } from "./translate";
import { z } from "zod";
import { genreBodySchema } from "../../shared/schemas/genre";
import { fieldErrorMessage } from "./api-error";

// The Genres tab (ADR 0014, #836): what its dialog refuses before it sends.

/**
 * What a save of this Genre is refused with, under the shared schema the API checks too (#836): both names from 1 to 40
 * characters and the line Winnies sorts by from 1 to 300, each counted trimmed.
 * @param t the Admin's translate function
 * @param body what was typed
 * @returns each refused field's message; none when the Genre can be sent
 */
export function genreFormProblems(t: Translate, body: GenreBody): Partial<Record<keyof GenreBody, string>> {
  const result = genreBodySchema.safeParse(body);
  if (result.success)
    return {};
  const { fieldErrors } = z.flattenError(result.error);
  return Object.fromEntries(Object.entries(fieldErrors)
    .filter((entry): entry is [string, string[]] => (entry[1]?.length ?? 0) > 0)
    .map(([field, codes]) => [
      field,
      fieldErrorMessage(codes[0], t),
    ]));
}
