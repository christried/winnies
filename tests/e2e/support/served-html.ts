import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * The opening tag of an element in served HTML: what the server rendered on it, before any script runs. Fails the
 * test when the page has none, so a check on the tag's attributes cannot pass on an empty string (an error body, a
 * redirect, a page that is not HTML).
 *
 * @param html the served HTML
 * @param tag the element
 * @returns the tag with its attributes, e.g. `<html lang="en" data-theme="dark">`
 */
export function openingTag(html: string, tag: "html" | "body") {
  const found = new RegExp(`<${tag}\\b[^>]*>`).exec(html)?.[0];
  if (found === undefined) {
    throw new Error(`The served HTML has no opening <${tag}> tag. It starts: ${JSON.stringify(html.slice(0, 200))}`);
  }
  return found;
}

/**
 * The HTML the server sends for a path, read raw (`request.get`): what a browser gets before any script runs.
 *
 * @param page the page whose cookies the request carries
 * @param path the path to read
 * @returns the served HTML of an answer that is OK
 */
export async function servedHtml(page: Page, path: string): Promise<string> {
  const response = await page.request.get(path);
  expect(response.ok()).toBe(true);
  return response.text();
}

/**
 * The theme the server rendered on `<html>`.
 *
 * @param html the served HTML
 * @returns the `data-theme` value, or undefined when the server left it off (Match system)
 */
export function servedThemeOf(html: string): string | undefined {
  return openingTag(html, "html").match(/\sdata-theme="([^"]*)"/)?.[1];
}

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
