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
