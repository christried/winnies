import type { H3Event } from "h3";

/**
 * Reads the current user, if it exists.
 * @param event The incoming request including the header that includes the session cookie.
 * @returns The signed-in user or null.
 */
export async function getSessionUser(event: H3Event) {
  const session = await auth.api.getSession({ headers: event.headers });

  return session?.user ?? null;
}

/**
 * Rewrites the session Better Auth caches in a cookie from the database, on this response. The cache holds the
 * account's Preference, so a save that skipped this would leave the browser's next page loads on the old one until
 * the cache ran out.
 * @param event The request that changed the signed-in user's row.
 */
export async function refreshSessionCache(event: H3Event) {
  const { headers } = await auth.api.getSession({
    headers: event.headers,
    query: { disableCookieCache: true },
    returnHeaders: true,
  });

  for (const cookie of headers.getSetCookie())
    appendResponseHeader(event, "set-cookie", cookie);
}
