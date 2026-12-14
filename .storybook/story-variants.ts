import type { Language, Look } from "../shared/constants";

/**
 * The variants of the story run: one Vitest project per variant, each rendering its stories with these globals (the
 * toolbar's theme, dialect, motion and language, set through the decorator in preview.ts), running its play function and
 * running axe on it. axe's contrast check depends on the theme and the Dialect, so a component story runs in each of them;
 * a frame story runs only where its page exists (`runsIn`). The German run (#549) renders the frames of every surface in
 * German, so their play functions and axe run in German too. The run takes no picture: the maintainer checks the look on
 * staging (ADR-0006). CI's `stories` job runs one variant per matrix entry, and lists their names.
 *
 * The Minimal Look (spec #653) has variants of its own, light and dark, for the Workspace and Broadcast: they run the
 * stories of the components Minimal changes, which say so with the literal tag `look:minimal`, in both Looks. Showcase
 * has none, as its pages stay Kawaii.
 */
export interface Variant {
  name: string;
  globals: { theme: "light" | "dark"; dialect: Dialect; motion: "full" | "reduce"; locale: Language; look: Look };
  /**
   * The Chromium context emulates `prefers-reduced-motion: reduce` (Playwright's `reducedMotion`): the browser's own
   * preference, whatever `globals.motion` says.
   */
  emulateReducedMotion?: boolean;
  /**
   * The variant runs the frame stories only, each in its own Dialect (the frames pin it, as for the reduced-motion run):
   * the German run, which checks that every surface's page reads and passes axe in German.
   */
  framesOnly?: boolean;
}

/** A surface's look as the toolbar names it: the two Dialects, and `workspace` for the Workspace, which speaks none. */
export type Dialect = "workspace" | "broadcast" | "showcase";

export const DIALECTS: readonly Dialect[] = ["workspace", "broadcast", "showcase"];

export const VARIANTS: readonly Variant[] = [
  {
    name: "workspace-light",
    globals: {
      theme: "light",
      dialect: "workspace",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
  },
  {
    name: "workspace-dark",
    globals: {
      theme: "dark",
      dialect: "workspace",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
  },
  // The person's own system setting (#345): the engine reads the media query as well as `<html data-motion>`, and a toolbar
  // value cannot set it. `motion` stays "full" on purpose: the attribute is absent, so only the media query reduces, which is
  // the case this variant exists for. It runs every story, not the ones that take full motion: a check after a skipped
  // full-motion step fails here and nowhere else (#377), and no story can forget a tag that is not there.
  {
    name: "browser-prefers-reduced",
    globals: {
      theme: "light",
      dialect: "workspace",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
    emulateReducedMotion: true,
  },
  {
    name: "showcase-light",
    globals: {
      theme: "light",
      dialect: "showcase",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
  },
  {
    name: "showcase-dark",
    globals: {
      theme: "dark",
      dialect: "showcase",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
  },
  {
    name: "broadcast-light",
    globals: {
      theme: "light",
      dialect: "broadcast",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
  },
  {
    name: "broadcast-dark",
    globals: {
      theme: "dark",
      dialect: "broadcast",
      motion: "full",
      locale: "en",
      look: "kawaii",
    },
  },
  // Every surface's frames in German (#549): a frame pins its own Dialect, so the toolbar's Workspace one renders the
  // Workspace's and the others render theirs.
  {
    name: "german",
    globals: {
      theme: "light",
      dialect: "workspace",
      motion: "full",
      locale: "de",
      look: "kawaii",
    },
    framesOnly: true,
  },
  // The Minimal Look (spec #653): the Workspace's and Broadcast's, light and dark, for the stories tagged `look:minimal`.
  {
    name: "workspace-minimal-light",
    globals: {
      theme: "light",
      dialect: "workspace",
      motion: "full",
      locale: "en",
      look: "minimal",
    },
  },
  {
    name: "workspace-minimal-dark",
    globals: {
      theme: "dark",
      dialect: "workspace",
      motion: "full",
      locale: "en",
      look: "minimal",
    },
  },
  {
    name: "broadcast-minimal-light",
    globals: {
      theme: "light",
      dialect: "broadcast",
      motion: "full",
      locale: "en",
      look: "minimal",
    },
  },
  {
    name: "broadcast-minimal-dark",
    globals: {
      theme: "dark",
      dialect: "broadcast",
      motion: "full",
      locale: "en",
      look: "minimal",
    },
  },
];

/**
 * The options of the browser context a variant's tests run in: `reducedMotion` for a variant that emulates the
 * preference, nothing (the browser's defaults) for the others.
 */
export function contextOptions(variant: Pick<Variant, "emulateReducedMotion">) {
  return variant.emulateReducedMotion
    ? { reducedMotion: "reduce" as const }
    : undefined;
}

/** The tag a story declares to run in the Minimal variants too, as a literal in its meta or its story. */
export const MINIMAL_TAG = "look:minimal";

/**
 * Whether a story runs in a variant. A frame story (a whole page, as a frame of the handoff draws it) runs in its own
 * Dialect's light and dark, in the reduced-motion run and in the German run: in any other Dialect it is a page that never
 * exists. Any other story runs in the seven English Kawaii variants, because axe's contrast check depends on the theme
 * and the Dialect. A Minimal variant runs only the stories tagged for Minimal (`MINIMAL_TAG`), a frame only in its own
 * Dialect's: never a Showcase frame, whose page stays Kawaii.
 * @param variant the variant
 * @param frame the Dialect a frame story declares (`frameTag`); none for any other story
 * @param minimal whether the story is tagged for Minimal
 * @returns whether the variant runs the story
 */
export function runsIn(variant: Pick<Variant, "globals" | "emulateReducedMotion" | "framesOnly">, frame?: Dialect, minimal = false): boolean {
  if (variant.globals.look === "minimal")
    return minimal && (frame === undefined || variant.globals.dialect === frame);
  if (frame === undefined)
    return variant.framesOnly !== true;
  return variant.emulateReducedMotion === true || variant.framesOnly === true || variant.globals.dialect === frame;
}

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

/**
 * The tag a frame story declares its Dialect with, as a literal in its meta: `tags: ["frame:broadcast"]`. Storybook's
 * Vitest plugin reads the tags from the story file without running it, so a tag built by a call is not seen. A frame of
 * the Broadcast or Showcase Dialect also sets `globals: { dialect: "<its Dialect>" }`, so that the reduced-motion run,
 * whose toolbar Dialect is the Workspace's, renders it in its own.
 * @param dialect the Dialect
 * @returns the tag
 */
export function frameTag(dialect: Dialect) {
  return `frame:${dialect}`;
}
