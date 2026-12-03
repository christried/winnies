/**
 * The pictures the screenshot suite takes: one Vitest project per variant, each rendering every story with these
 * globals (the toolbar's theme, dialect and motion, set through the decorator in preview.ts). Every story is rendered
 * in every variant, so axe runs on each of them; the variant decides which of those renders are also compared with a
 * baseline in `stories/__screenshots__/<variant>/<story id>.png`.
 *
 * The rule is the one for reduced motion: a variant is shot only where its picture differs from the Workspace shot of
 * the same theme, and the shots were compared byte for byte to decide it (#265). Light and dark under Workspace are the
 * reference and are shot for every story. A story added later is shot in every variant that shoots all stories, and its
 * baselines come from the pinned Playwright image (ADR-0004). The motion stories (`UNSHOT_PREFIXES`) and the
 * stories in `UNSHOT_STORIES` are the exception: they are rendered and run in every variant, and shot in none. One
 * variant, `browser-prefers-reduced`, shoots nothing and runs every story, with the browser's own preference for
 * reduced motion emulated (#345, #377): a story that passes with full motion must also pass there.
 */
export interface Variant {
  name: string;
  globals: { theme: "light" | "dark"; dialect: "workspace" | "broadcast" | "showcase"; motion: "full" | "reduce" };
  /** Only these stories are shot; the others are rendered and checked by axe only. */
  only?: readonly string[];
  /** These stories are rendered and checked by axe, but not shot: their picture equals the Workspace one. */
  skip?: readonly string[];
  /**
   * The Chromium context emulates `prefers-reduced-motion: reduce` (Playwright's `reducedMotion`): the browser's own
   * preference, whatever `globals.motion` says.
   */
  emulateReducedMotion?: boolean;
}

export const VARIANTS: readonly Variant[] = [
  {
    name: "workspace-light",
    globals: { theme: "light", dialect: "workspace", motion: "full" },
  },
  {
    name: "workspace-dark",
    globals: { theme: "dark", dialect: "workspace", motion: "full" },
  },
  // `--dur-hover` and `--motion-gain` resolve differently under data-motion="reduce"; no other token story reads them.
  {
    name: "workspace-light-reduced",
    globals: { theme: "light", dialect: "workspace", motion: "reduce" },
    only: ["tokens-switches--default"],
  },
  // The person's own system setting (#345): the engine reads the media query as well as `<html data-motion>`, and a toolbar
  // value cannot set it. `motion` stays "full" on purpose: the attribute is absent, so only the media query reduces, which is
  // the case this variant exists for. `only: []` shoots nothing; every story is rendered, played and checked by axe. It is
  // every story, not the ones that take full motion: a check after a skipped full-motion step fails here and nowhere else
  // (#377), and no story can forget a tag that is not there.
  {
    name: "browser-prefers-reduced",
    globals: { theme: "light", dialect: "workspace", motion: "full" },
    only: [],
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
  // Spacing draws nothing a Broadcast dialect changes.
  {
    name: "broadcast-light",
    globals: { theme: "light", dialect: "broadcast", motion: "full" },
    skip: ["tokens-spacing--default"],
  },
  {
    name: "broadcast-dark",
    globals: { theme: "dark", dialect: "broadcast", motion: "full" },
    skip: ["tokens-spacing--default"],
  },
];

/**
 * Story ids starting with one of these are rendered and checked by axe and play functions, never shot: a still of
 * motion shows its end state only (ADR-0004), and `storybook-` stories check Storybook's own plumbing, which is no design.
 */
export const UNSHOT_PREFIXES = ["motion-", "storybook-"] as const;

/**
 * Story ids that are rendered, checked and played in every variant, and shot in none, matched exactly. The icon button's
 * Focus picture flaked on a commit that changed nothing, and no cause was found; the human deleted the picture on
 * 2026-11-15 (#358). The play function checks the ring in the DOM instead: its colour, width and offset. The menu's two
 * narrow stories play `Open` and `Fallback` again at 390px (#376): their page is those stories' page, only narrower.
 */
export const UNSHOT_STORIES: readonly string[] = [
  "ui-icon-button--focus",
  "ui-menu--open-narrow",
  "ui-menu--fallback-narrow",
  // #396: all three end with the popover closed, so their picture adds nothing; their plays are what they are for.
  "shell-share-menu--copy",
  "shell-share-menu--clipboard-blocked",
  "ui-popover--close-on-focus-out",
  // #397: these end with the popover closed, so their picture is the nav's; their plays are what they are for.
  "shell-theme-popover--wipe",
  "shell-theme-popover--reduce-motion",
  "shell-theme-popover--closing",
  "shell-theme-popover--signed-out",
  // #408: it ends on one Ready Face, which `ui-face--moods` already shows; its play is what it is for.
  "ui-face--mood-change",
  // #409: one ends on Party, which `ui-winniebert--moods` already shows, the other with no Winniebert; their plays are
  // what they are for.
  "ui-winniebert--mood-change",
  "ui-winniebert--unmount",
  // #435: it ends with the popover closed, so its picture is frame 17b's; its play is what it is for.
  "shared-frames--theme-popover",
  // #442: it ends as frame 17b does, with Copy link back to its label; its play is what it is for.
  "shared-frames--copy-link",
  // #436: it ends on a list of one row, which no frame draws; its play is what it is for.
  "shared-frames--first-challenge-arrives",
  // #447: it ends on one row, which `overlay-row--states` already shows; its play is what it is for.
  "overlay-row--count-rolls",
];

/**
 * Story ids starting with one of these are shot in the one variant named, and rendered and checked in all the others.
 * The Overlay's stories set their own theme and dialect (light only, Broadcast: #171, spec #432), so every variant draws
 * the same picture (#447).
 */
export const ONE_VARIANT_PREFIXES: Readonly<Record<string, string>> = {
  "overlay-": "broadcast-light",
};

/** Whether a story rendered in this variant is also compared with a baseline. */
export function shotIn(variant: Pick<Variant, "name" | "only" | "skip">, storyId: string) {
  if (UNSHOT_PREFIXES.some(prefix => storyId.startsWith(prefix))) {
    return false;
  }
  if (UNSHOT_STORIES.includes(storyId)) {
    return false;
  }
  const one = Object.entries(ONE_VARIANT_PREFIXES).find(([prefix]) => storyId.startsWith(prefix));
  if (one) {
    return variant.name === one[1];
  }
  return variant.only
    ? variant.only.includes(storyId)
    : !variant.skip?.includes(storyId);
}

/**
 * The options of the browser context a variant's tests run in: `reducedMotion` for a variant that emulates the
 * preference, nothing (the browser's defaults, as before) for the others.
 */
export function contextOptions(variant: Pick<Variant, "emulateReducedMotion">) {
  return variant.emulateReducedMotion
    ? { reducedMotion: "reduce" as const }
    : undefined;
}

/** Whether a story rendered in the variant of that name is also compared with a baseline. */
export function isShot(variantName: string | undefined, storyId: string) {
  const variant = VARIANTS.find(({ name }) => name === variantName);
  if (!variant) {
    throw new Error(`Unknown screenshot variant ${String(variantName)}.`);
  }
  return shotIn(variant, storyId);
}

/**
 * The name a story's screenshot goes by. Vitest turns any name into a file name by collapsing runs of hyphens, which
 * makes `tokens-colours--default` the file `tokens-colours-default.png`; doing it here, before Vitest does (it is
 * idempotent), lets the variants test list the files that come out.
 */
export function screenshotName(storyId: string) {
  return storyId.replace(/-{2,}/g, "-");
}

/**
 * Where the baseline of a story in a variant lives, relative to the repository root. The path has no platform in it:
 * every baseline comes from the one image (ADR-0004). The screenshot config resolves its baselines with this, and the
 * variants test lists the baselines on disk against it.
 */
export function baselinePath(variantName: string, storyId: string, ext = ".png") {
  return `stories/__screenshots__/${variantName}/${screenshotName(storyId)}${ext}`;
}
