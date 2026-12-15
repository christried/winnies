import type { Language, Look } from "../../../shared/constants";

/**
 * The variants of the component run (ADR 0015), and of the story run until #818: one Vitest project per variant, each
 * mounting its parts with these globals (theme, Dialect, motion, language and Look, set on the part's root by `mount` of
 * `./mount.ts`; in a story, by the decorator in `.storybook/preview.ts`), running the test's steps and running axe on
 * it. axe's contrast check depends on the theme and the Dialect, so a component's test runs in each of them; a frame's
 * runs only where its page exists (`runsIn`). The German run (#549) mounts the frames of every surface in German, so
 * their steps and axe run in German too. The run takes no picture: the maintainer checks the look on staging (ADR-0006).
 * CI's `components` and `stories` jobs run one variant per matrix entry, and list their names.
 *
 * The Minimal Look (spec #653) has variants of its own, light and dark, for the Workspace and Broadcast: they run the
 * tests of the components Minimal changes, which say so with the tag `look:minimal`, in both Looks. Showcase has none,
 * as its pages stay Kawaii.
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
   * The variant runs the frames only, each in its own Dialect (a frame's tag pins it, as for the reduced-motion run):
   * the German run, which checks that every surface's page reads and passes axe in German.
   */
  framesOnly?: boolean;
}

/** A surface's look as a variant names it: the two Dialects, and `workspace` for the Workspace, which speaks none. */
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
  // The person's own system setting (#345): the engine reads the media query as well as `<html data-motion>`, and a global
  // cannot set it. `motion` stays "full" on purpose: the attribute is absent, so only the media query reduces, which is
  // the case this variant exists for. It runs every test, not the ones that take full motion: a check after a skipped
  // full-motion step fails here and nowhere else (#377), and no test can forget a tag that is not there.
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
  // Every surface's frames in German (#549): a frame pins its own Dialect, so the variant's Workspace one renders the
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
  // The Minimal Look (spec #653): the Workspace's and Broadcast's, light and dark, for the tests tagged `look:minimal`.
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

/** The tag a test (or a story) declares to run in the Minimal variants too. */
export const MINIMAL_TAG = "look:minimal";

/**
 * Whether a test (or a story) runs in a variant. A frame (a whole page, as a frame of the handoff draws it) runs in its
 * own Dialect's light and dark, in the reduced-motion run and in the German run: in any other Dialect it is a page that
 * never exists. Any other part runs in the seven English Kawaii variants, because axe's contrast check depends on the
 * theme and the Dialect. A Minimal variant runs only the parts tagged for Minimal (`MINIMAL_TAG`), a frame only in its
 * own Dialect's: never a Showcase frame, whose page stays Kawaii.
 * @param variant the variant
 * @param frame the Dialect a frame declares (`frameTag`); none for any other part
 * @param minimal whether the part is tagged for Minimal
 * @returns whether the variant runs the test
 */
export function runsIn(variant: Pick<Variant, "globals" | "emulateReducedMotion" | "framesOnly">, frame?: Dialect, minimal = false): boolean {
  if (variant.globals.look === "minimal")
    return minimal && (frame === undefined || variant.globals.dialect === frame);
  if (frame === undefined)
    return variant.framesOnly !== true;
  return variant.emulateReducedMotion === true || variant.framesOnly === true || variant.globals.dialect === frame;
}

/**
 * The tag a frame declares its Dialect with: `tags: ["frame:broadcast"]` on a component test's `describe` (or, as a
 * literal, in a story's meta). The component run mounts a tagged test in that Dialect in every variant it runs in
 * (`./mount.ts`), so the reduced-motion run, whose Dialect is the Workspace's, renders it in its own. A story also sets
 * `globals: { dialect: "<its Dialect>" }` for it: Storybook's Vitest plugin reads the tags from the story file without
 * running it, so a tag built by a call is not seen.
 * @param dialect the Dialect
 * @returns the tag
 */
export function frameTag(dialect: Dialect) {
  return `frame:${dialect}`;
}

/** Every tag a component test may carry: Vitest refuses a tag its config does not define. */
export const TAGS: readonly string[] = [
  ...DIALECTS.map(frameTag),
  MINIMAL_TAG,
];

/**
 * The Dialect a test's frame tag names.
 * @param tags the test's tags, its `describe`'s included
 * @returns the Dialect, or undefined for a test that is no frame
 */
export function frameOf(tags: readonly string[]): Dialect | undefined {
  return DIALECTS.find(dialect => tags.includes(frameTag(dialect)));
}

declare module "vitest" {
  /** What each project of `vitest.components.config.ts` hands its tests: its variant, read with `inject("variant")`. */
  export interface ProvidedContext {
    variant: Variant;
  }
}
