import type { ApiErrorCode, InvalidStatus } from "../../shared/utils/api-error";
import { API_ERROR_STATUS } from "../../shared/utils/api-error";

/**
 * The error a route refuses or fails with (spec #483): the code as the status message and in `data`, with the code's
 * values beside it, and no sentence. The client words it (`app/utils/api-error.ts`).
 * @param code what happened
 * @param values the code's values, e.g. a Quota's limit and when it frees up
 * @param status only for `invalid`: `INVALID_BAD_REQUEST` where the route answers a bad request
 * @returns the error to throw
 */
export function apiError<Code extends ApiErrorCode>(
  code: Code,
  values: object = {},
  ...status: Code extends "invalid" ? [statusCode?: InvalidStatus] : []
) {
  return createError({
    statusCode: status[0] ?? API_ERROR_STATUS[code],
    statusMessage: code,
    data: { ...values, code },
  });
}

/**
 * The 404 an address without a route answers, for a route that must not say it exists (the admin API, #584): the same
 * status, status message and body, so a caller cannot tell the two apart. `tests/api/admin-guard.test.ts` compares
 * them. Its sentence is the one exception to "never a sentence" (CODING_STANDARDS.md § Copy): Nitro's own 404 says it.
 * @param path the request's path, as the answer names it
 * @returns the error to throw
 */
export function noSuchRoute(path: string) {
  return createError({
    statusCode: 404,
    statusMessage: `Page not found: ${path}`,
    data: { path },
  });
}
