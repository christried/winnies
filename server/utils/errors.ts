import type { ZodError } from "zod";
import { z } from "zod";
import { fieldErrorCode } from "../../shared/utils/api-error";

/**
 * Transforms a validation error into a proper 422 to send to the client: the code `invalid`, and per field the codes
 * it was refused with (`FieldErrorCode`), `formErrors` for a refusal of the body as a whole. No sentence leaves, the validation library's own included (spec #483).
 * @param error The error object generated from a request.
 * @param statusCode 422 unless the endpoint answers a bad request otherwise (Play this myself!'s 400, #489).
 */
export function throwValidationError(error: ZodError, statusCode = 422): never {
  const { formErrors, fieldErrors } = z.flattenError(error, issue => fieldErrorCode(issue.message));

  throw createError(
    {
      statusCode,
      statusMessage: "invalid",
      data: {
        code: "invalid",
        formErrors,
        fieldErrors,
      },
    },
  );
}
