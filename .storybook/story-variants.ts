import type { Variant } from "../tests/components/support/variants";
import { DIALECTS, frameTag, MINIMAL_TAG, runsIn } from "../tests/components/support/variants";

// The variants are the component run's (ADR 0015): the story run, until #818, runs the same twelve. What is left here is
// how Storybook's Vitest plugin is told which stories a variant's project runs: by tags, read from the story files.

export type { Dialect, Variant } from "../tests/components/support/variants";
export { contextOptions, DIALECTS, frameTag, MINIMAL_TAG, runsIn, VARIANTS } from "../tests/components/support/variants";

/**
 * The tags a variant's project leaves out: those of the frame stories that do not run in it (`runsIn`).
 * @param variant the variant
 * @returns the tags, in the order of the Dialects
 */
export function excludedTags(variant: Pick<Variant, "globals" | "emulateReducedMotion" | "framesOnly">): string[] {
  return DIALECTS.filter(dialect => !runsIn(variant, dialect, true)).map(frameTag);
}

/**
 * The tags a variant's project runs: every story (Storybook's own `test` tag), for a variant that runs the frames only
 * the frame stories' tags, and for a Minimal variant the stories tagged for Minimal.
 * @param variant the variant
 * @returns the tags, in the order of the Dialects for the frames
 */
export function includedTags(variant: Pick<Variant, "framesOnly"> & { globals: Pick<Variant["globals"], "look"> }): string[] {
  if (variant.globals.look === "minimal")
    return [MINIMAL_TAG];
  return variant.framesOnly === true
    ? DIALECTS.map(frameTag)
    : ["test"];
}
