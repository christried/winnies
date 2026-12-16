import type { ZodError } from "zod";
import type { FieldErrorCode, InvalidStatus } from "../../shared/utils/api-error";
import { z } from "zod";
import { fieldErrorCode } from "../../shared/utils/api-error";

/**
 * Transforms a validation error into the API's refusal `invalid` (spec #483): per field the codes it was refused with
 * (`FieldErrorCode`), `formErrors` for a refusal of the body as a whole. No sentence leaves, the validation library's
 * own included.
 * @param error The error object generated from a request.
 * @param statusCode 422 unless the route answers a bad request (`INVALID_BAD_REQUEST`).
 */
export function throwValidationError(error: ZodError, statusCode?: InvalidStatus): never {
  const { formErrors, fieldErrors } = z.flattenError(error, issue => fieldErrorCode(issue.message));

  throw apiError("invalid", { formErrors, fieldErrors }, statusCode);
}

/**
 * The refusal `invalid` of one field, as a schema's would read, for a check only the write can make: one that reads
 * the database, such as the floor of a Gauntlet's Lives (spec #698).
 * @param field the field's name in the request's body
 * @param code what it is refused with
 * @returns the error to throw
 */
export function fieldError(field: string, code: FieldErrorCode) {
  return apiError("invalid", {
    formErrors: [],
    fieldErrors: {
      [field]: [code],
    },
  });
}
