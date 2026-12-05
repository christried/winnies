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
