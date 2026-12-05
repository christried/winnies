import type { ZodError } from "zod";
import { z } from "zod";

/**
 * Transforms a validation error into a proper 422 to send to the client.
 * @param error The error object generated from a request.
 * @param statusCode 422 unless the endpoint answers a bad request otherwise (Play this myself!'s 400, #489).
 */
export function throwValidationError(error: ZodError, statusCode = 422): never {
  const { fieldErrors } = z.flattenError(error);
  const summary = z.prettifyError(error);

  throw createError(
    {
      statusCode,
      statusMessage: summary,
      data: {
        message: summary,
        fieldErrors,
      },
    },
  );
}
