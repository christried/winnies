import type { Look } from "../constants";
import { LOOKS } from "../constants";

/**
 * Reads the Look cookie.
 * @param raw The cookie's decoded value: anything the browser sent.
 * @returns The Look it names, or undefined for anything else, which counts as absent.
 */
export function parseLookCookie(raw: unknown): Look | undefined {
  return LOOKS.find(look => look === raw);
}

/**
 * The `data-look` value on <html> for a Look (spec #653): Kawaii carries none, so its CSS stays as it is.
 * @param look The Look in force.
 * @returns "minimal" for Minimal; undefined (no attribute) for Kawaii.
 */
export function lookAttribute(look: Look) {
  return look === "minimal"
    ? "minimal"
    : undefined;
}
