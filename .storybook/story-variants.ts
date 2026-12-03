/**
 * The variants of the story run: one Vitest project per variant, each rendering its stories with these globals (the
 * toolbar's theme, dialect and motion, set through the decorator in preview.ts), running its play function and running
 * axe on it. axe's contrast check depends on the theme and the Dialect, so a component story runs in each of them; a
 * frame story runs only where its page exists (`runsIn`). The run takes no picture: the maintainer checks the look on
 * staging (ADR-0006). CI's `stories` job runs one variant per matrix entry, and lists their names.
 */
export interface Variant {
  name: string;
  globals: { theme: "light" | "dark"; dialect: Dialect; motion: "full" | "reduce" };
  /**
   * The Chromium context emulates `prefers-reduced-motion: reduce` (Playwright's `reducedMotion`): the browser's own
   * preference, whatever `globals.motion` says.
   */
  emulateReducedMotion?: boolean;
}

/** A surface's look as the toolbar names it: the two Dialects, and `workspace` for the Workspace, which speaks none. */
export type Dialect = "workspace" | "broadcast" | "showcase";

export const DIALECTS: readonly Dialect[] = ["workspace", "broadcast", "showcase"];

export const VARIANTS: readonly Variant[] = [
  {
    name: "workspace-light",
    globals: { theme: "light", dialect: "workspace", motion: "full" },
  },
  {
    name: "workspace-dark",
    globals: { theme: "dark", dialect: "workspace", motion: "full" },
  },
  // The person's own system setting (#345): the engine reads the media query as well as `<html data-motion>`, and a toolbar
  // value cannot set it. `motion` stays "full" on purpose: the attribute is absent, so only the media query reduces, which is
  // the case this variant exists for. It runs every story, not the ones that take full motion: a check after a skipped
  // full-motion step fails here and nowhere else (#377), and no story can forget a tag that is not there.
  {
    name: "browser-prefers-reduced",
    globals: { theme: "light", dialect: "workspace", motion: "full" },
    emulateReducedMotion: true,
  },
  {
    name: "showcase-light",
    globals: { theme: "light", dialect: "showcase", motion: "full" },
  },
  {
    name: "showcase-dark",
    globals: { theme: "dark", dialect: "showcase", motion: "full" },
  },
  {
    name: "broadcast-light",
    globals: { theme: "light", dialect: "broadcast", motion: "full" },
  },
  {
    name: "broadcast-dark",
    globals: { theme: "dark", dialect: "broadcast", motion: "full" },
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

/**
 * Whether a story runs in a variant. A frame story (a whole page, as a frame of the handoff draws it) runs in its own
 * Dialect's light and dark and in the reduced-motion run: in any other Dialect it is a page that never exists. Any other
 * story runs in all seven, because axe's contrast check depends on the theme and the Dialect.
 * @param variant the variant
 * @param frame the Dialect a frame story declares (`frameTag`); none for any other story
 * @returns whether the variant runs the story
 */
export function runsIn(variant: Pick<Variant, "globals" | "emulateReducedMotion">, frame?: Dialect): boolean {
  return frame === undefined || variant.emulateReducedMotion === true || variant.globals.dialect === frame;
}

/**
 * The tags a variant's project leaves out: those of the frame stories that do not run in it (`runsIn`).
 * @param variant the variant
 * @returns the tags, in the order of the Dialects
 */
export function excludedTags(variant: Pick<Variant, "globals" | "emulateReducedMotion">): string[] {
  return DIALECTS.filter(dialect => !runsIn(variant, dialect)).map(frameTag);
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
