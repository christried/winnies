/**
 * The variants of the story run: one Vitest project per variant, each rendering every story with these globals (the
 * toolbar's theme, dialect and motion, set through the decorator in preview.ts), running its play function and running
 * axe on it. axe's contrast check depends on the theme and the Dialect, so every story runs in each of them. The run
 * takes no picture: the maintainer checks the look on staging (ADR-0006).
 */
export interface Variant {
  name: string;
  globals: { theme: "light" | "dark"; dialect: "workspace" | "broadcast" | "showcase"; motion: "full" | "reduce" };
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
