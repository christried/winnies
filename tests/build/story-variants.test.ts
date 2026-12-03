import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contextOptions, VARIANTS } from "../../.storybook/visual-variants";

// The story run renders every story in each variant, plays it and runs axe on it, and takes no picture (ADR-0006).
// Unlike the other build tests it reads no build: it reads the variants file and the story run's own files.
const ROOT = resolve(import.meta.dirname, "../..");

describe("the story run's variants", () => {
  it("are light and dark in each of the three Dialects, and the run with the browser's reduced motion", () => {
    expect(VARIANTS).toEqual([
      {
        name: "workspace-light",
        globals: { theme: "light", dialect: "workspace", motion: "full" },
      },
      {
        name: "workspace-dark",
        globals: { theme: "dark", dialect: "workspace", motion: "full" },
      },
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
    ]);
  });

  it("emulate the browser's preference for reduced motion in the reduced-motion run only", () => {
    const emulating = VARIANTS.filter(variant => contextOptions(variant)?.reducedMotion === "reduce");
    expect(emulating.map(({ name }) => name)).toEqual(["browser-prefers-reduced"]);
  });
});

describe("the story run", () => {
  it("has no baseline picture under stories/", () => {
    const pictures = readdirSync(join(ROOT, "stories"), { recursive: true, encoding: "utf8" })
      .filter(file => file.endsWith(".png"));
    expect(pictures).toEqual([]);
    expect(existsSync(join(ROOT, "stories", "__screenshots__"))).toBe(false);
  });

  it.each([".storybook/vitest.setup.ts", "vitest.storybook.config.ts"])("has no screenshot matcher in %s", (file) => {
    expect(readFileSync(join(ROOT, file), "utf8")).not.toMatch(/toMatchScreenshot|screenshot/i);
  });

  it("has no script that draws or updates a picture", () => {
    const { scripts } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(Object.entries(scripts).filter(([, command]) => /--update|-u\b/.test(command))).toEqual([]);
  });
});
