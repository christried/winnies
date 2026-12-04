// How the app's cookies are read. Nuxt's default `decode` of `useCookie` throws on a value that is not valid
// percent-encoding, and a throw while a page renders is a 500 on every load until the cookie is gone. A cookie is
// whatever the browser sends, so one nobody can read counts as absent here.

/**
 * A cookie's raw text as a value: percent-decoded, then JSON where it is JSON (`true`, a number, an object), as Nuxt's
 * own default reads it. A malformed percent-encoding is absent instead of an error.
 *
 * @param raw the cookie's value as the browser sent it
 * @returns the value, or undefined for an empty, an unreadable or an `undefined` cookie
 */
export function decodeCookieValue(raw: string): unknown {
  let text: string;
  try {
    text = decodeURIComponent(raw);
  }
  catch {
    return undefined;
  }
  if (text === "" || text === "undefined")
    return undefined;
  try {
    const parsed: unknown = JSON.parse(text);
    // "007" is a text, not the number 7.
    return typeof parsed === "number" && String(parsed) !== text
      ? text
      : parsed;
  }
  catch {
    return text;
  }
}

/**
 * The Winnie the selection cookie names.
 *
 * @param raw the cookie's value as the browser sent it
 * @returns the id, or null when the cookie holds none that can be read
 */
export function currentWinnieIdOf(raw: string): string | null {
  const value = decodeCookieValue(raw);
  return typeof value === "string"
    ? value
    : null;
}
