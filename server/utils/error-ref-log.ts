import type { H3Error } from "h3";
import { makeErrorRef } from "~~/shared/utils/error-ref";

/** Where the line goes: the server's error log, which the host keeps for a while (#326 decision 15). */
type Log = (line: string, error: unknown) => void;

/**
 * Gives a server error its ref (#402): logs the ref with the error and the path, and puts the ref into the error's data,
 * where the error page reads it. The log line holds the ref, the error and the path only: no query, no user.
 *
 * An unexpected error (one the code did not throw on purpose) has its own message hidden from the page by the server;
 * it is marked as expected here so its data reaches the page, so its message is replaced by the generic one first. The
 * log gets the original error.
 *
 * @param error the error the server is about to answer with
 * @param path the request's path, maybe with a query
 * @param log where the line goes, the server's error log unless a test hands its own
 * @returns the ref, or null for an error below 500, which gets none
 */
export function refServerError(error: H3Error, path: string, log: Log = console.error): string | null {
  if ((error.statusCode || 500) < 500)
    return null;

  const ref = makeErrorRef();
  log(`[error ref ${ref}] ${path.split("?")[0]}`, error.unhandled
    ? error.cause ?? error
    : error);

  const data = typeof error.data === "object" && error.data !== null
    ? error.data
    : {};
  error.data = { ...data, ref };
  if (error.unhandled) {
    error.unhandled = false;
    error.message = "Server Error";
  }
  return ref;
}
