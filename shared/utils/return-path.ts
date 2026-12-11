// Where a sign-in may send the browser afterwards (#492): the one guard against an open redirect, for a
// sign-in's return path (`startSignIn`) and the dev sign-in's `to` (server/dev/sign-in-query.ts). A pure module,
// tested by its table (return-path.test.ts).

/** Where a sign-in lands when it was given no return path, or one the guard refuses. */
export const DEFAULT_RETURN_PATH = "/";

// Only a path inside the app: one `/`, not followed by `/` or `\` (`/\evil.com` counts as `//evil.com` to a browser).
// Browsers also strip tab and newline from a URL, so `/<tab>/evil.com` would become `//evil.com`, and a newline cannot
// sit in a header at all: no control or format character, whitespace or backslash anywhere.
const PATH_PATTERN = /^\/(?![/\\])[^\\\s\p{Cc}\p{Cf}]*$/u;

// How many readings of a path the guard checks before it gives up on it: the path as given, then each decoding of the
// one before. A real path is the same after one decoding.
const MAX_READINGS = 5;

// Any origin that is not the app's: the guard only asks whether a path stays on the origin it is resolved against.
const ANY_ORIGIN = "https://origin.invalid";

/**
 * Whether one reading of the path stays inside the app: by the pattern, and by resolving it the way a browser does.
 * @param path the path, as given or decoded
 * @returns true when it is root-relative and resolves to the same origin
 */
function staysInside(path: string): boolean {
  if (!PATH_PATTERN.test(path))
    return false;
  try {
    return new URL(path, ANY_ORIGIN).origin === ANY_ORIGIN;
  }
  catch {
    return false;
  }
}

/**
 * The path a sign-in returns to: the one asked for when it is a root-relative path of this app, `/` otherwise.
 *
 * Refused are an absolute or protocol-relative URL, a backslash, whitespace and control characters, and anything that
 * is not a string. A percent-encoding is read too, however many times it is nested: `/%2Fevil.com` and `/%5Cevil.com`
 * are refused like what they decode to, since a proxy or a later redirect may decode what this guard let through. An
 * encoding that cannot be decoded is refused as well.
 *
 * @param path the return path asked for, from anywhere: a query, a caller
 * @returns `path` unchanged when it is safe, `/` when it is not
 */
export function returnPath(path: unknown): string {
  if (typeof path !== "string")
    return DEFAULT_RETURN_PATH;

  let reading = path;
  for (let round = 0; round < MAX_READINGS; round++) {
    if (!staysInside(reading))
      return DEFAULT_RETURN_PATH;
    let decoded: string;
    try {
      decoded = decodeURIComponent(reading);
    }
    catch {
      return DEFAULT_RETURN_PATH;
    }
    if (decoded === reading)
      return path;
    reading = decoded;
  }
  // Still changing after every round: nothing a real path does.
  return DEFAULT_RETURN_PATH;
}

/** The Landing's query that names where its sign-in returns to (spec #477 story 13): `/?returnTo=%2Foverlay`. */
export const RETURN_TO_QUERY = "returnTo";

/**
 * The Landing, where the sign-in is, for a visitor sent there from a page that brings them back once signed in.
 * @param path the page to come back to; a path the guard refuses comes back to `/`
 * @returns the Landing's address, with the return path in its query
 */
export function signInFirst(path: string): string {
  return `${DEFAULT_RETURN_PATH}?${RETURN_TO_QUERY}=${encodeURIComponent(returnPath(path))}`;
}
