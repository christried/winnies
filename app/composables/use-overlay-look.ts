import type { Ref } from "vue";
import type { Look } from "~~/shared/constants";
import { DEFAULT_LOOK } from "~~/shared/constants";

/**
 * The Overlay's own Look (spec #653, #720), which its page and its layout share: the page knows it from its Owner's
 * Overlay settings and writes it here, and the layout provides it (`provideLook`) above the page, so the layout's own
 * parts, the particle layer among them, see it too. Kawaii until the page writes it. Part of the payload, so the browser
 * starts from the Look the server rendered.
 * @returns the Overlay's Look, writable
 */
export function useOverlayLook(): Ref<Look> {
  return useState<Look>("overlay:look", () => DEFAULT_LOOK);
}
