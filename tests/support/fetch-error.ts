import type { ApiErrorCode } from "../../shared/utils/api-error";
import { API_ERROR_STATUS } from "../../shared/utils/api-error";

// A stand-in for what ofetch throws, for the unit tests of code that reads a failed request (#401).

/** The parts of ofetch's FetchError that the app reads. */
export interface FakeFetchErrorFields {
  /** The answer, when one came; absent when the request got none. */
  response?: unknown;
  /** The answer's parsed body. */
  data?: unknown;
  /** What fetch itself threw, when no answer came. */
  cause?: unknown;
}

/**
 * An error shaped like ofetch's FetchError.
 *
 * @param fields the answer, its body and the cause, as far as the test needs them
 * @returns an Error named "FetchError" carrying the fields
 */
export function fakeFetchError(fields: FakeFetchErrorFields): Error & FakeFetchErrorFields {
  return Object.assign(new Error("[POST] \"/api/winnies\": <no response>"), { name: "FetchError", ...fields });
}

/**
 * The body of the API's answer with a code (spec #483), as the routes send it: the code as the status message and in
 * `data`, with the code's values beside it. For a test that fulfils a request itself.
 *
 * @param code what the API refused or failed with
 * @param values the code's values, e.g. a Quota's limit and when it frees up
 * @returns the answer's JSON
 */
export function apiErrorBody(code: ApiErrorCode, values: object = {}) {
  return {
    statusCode: API_ERROR_STATUS[code],
    statusMessage: code,
    message: code,
    data: { ...values, code },
  };
}

/**
 * What `$fetch` throws when the API answers with a code (spec #483).
 *
 * @param code what the API refused or failed with
 * @param values the code's values, e.g. a Quota's limit and when it frees up
 * @returns the error `$fetch` throws
 */
export function apiError(code: ApiErrorCode, values: object = {}): Error & FakeFetchErrorFields {
  const body = apiErrorBody(code, values);
  return fakeFetchError({
    response: { status: body.statusCode },
    data: body,
  });
}

/**
 * What a Challenge-creating route throws when the Challenge Quota refuses (`claimChallengeOn`): an add or a Duplicate.
 *
 * @param retryAt when one more is left, or null when nothing is counted
 * @returns the error `$fetch` throws
 */
export function challengeQuotaError(retryAt: string | null): Error & FakeFetchErrorFields {
  return apiError("challenge-quota", {
    limit: 200,
    left: 0,
    asked: 1,
    retryAt,
  });
}
