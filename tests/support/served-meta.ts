/**
 * The content of a `<meta>` tag in served HTML, found by its `property` (`og:title`) or its `name` (`robots`).
 *
 * @param html the served HTML
 * @param key the tag's `property` or `name`
 * @returns the decoded `content`, or undefined when the server rendered no such tag
 */
export function servedMeta(html: string, key: string): string | undefined {
  for (const tag of html.match(/<meta\b[^>]*>/g) ?? []) {
    const named = tag.match(/\s(?:property|name)="([^"]*)"/)?.[1];
    if (named === key) {
      const content = tag.match(/\scontent="([^"]*)"/)?.[1];
      return content
        ?.replaceAll("&quot;", "\"")
        .replaceAll("&#39;", "'")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&");
    }
  }
  return undefined;
}
