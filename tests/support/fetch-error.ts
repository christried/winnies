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
 * What a Challenge-creating route throws when the Challenge Quota refuses (`claimChallengeOn`): an add or a Duplicate.
 *
 * @param retryAt when one more is left, or null when nothing is counted
 * @returns the error `$fetch` throws
 */
export function challengeQuotaError(retryAt: string | null): Error & FakeFetchErrorFields {
  const refusal = {
    message: "You can add 200 Challenges per day.",
    reason: "challenge-quota",
    limit: 200,
    left: 0,
    retryAt,
  };
  return fakeFetchError({
    response: { status: 429 },
    data: { statusCode: 429, message: refusal.message, data: refusal },
  });
}
