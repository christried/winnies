/** Where the page load's section waits on `window` until the page has laid out: `{ path, hash }`. */
export const SECTION_ARRIVAL_KEY = "__winniesSectionArrival";

/**
 * Keeps the browser from jumping to the section of the address it loads (#639): the page renders at its top and
 * `plugins/section-arrival.client.ts` glides there once the page has laid out. Inline in <head>, before the body is
 * parsed, it takes the hash out of the address and leaves it on `window` under {@link SECTION_ARRIVAL_KEY}: a browser
 * scrolls to the section of the address it has when the document is parsed. Under Reduce motion, the Preference's
 * (`<html data-motion="reduce">`, written by the server) or the device's, it leaves the address alone, and the browser
 * jumps to the section as it always has. Inline as the theme's script is, and under the same CSP note.
 */
export const SECTION_ARRIVAL_SCRIPT = `(function(){var h=location.hash;if(h.length<2||document.documentElement.getAttribute("data-motion")==="reduce"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;window.${SECTION_ARRIVAL_KEY}={path:location.pathname,hash:h};history.replaceState(history.state,"",location.pathname+location.search)})()`;
