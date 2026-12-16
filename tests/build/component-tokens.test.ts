import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The component run loads the tokens itself (#818): its setup file imports the app's stylesheet, which no app entry
// reaches there. Storybook's build test of the tokens went with Storybook (ADR 0015); this one holds the component run to
// the stylesheet the app loads, so its parts are mounted with the app's own tokens and nothing else. Like the other build
// tests it reads files: the component run serves the CSS unminified, so there is no build of it to read.
const ROOT = resolve(import.meta.dirname, "../..");
const SETUP = join(ROOT, "tests/components/support/setup.ts");

/** The files a source imports for their side effects only (`import "./x.css";`), resolved from the source's folder. */
function sideEffectImports(file: string) {
  return [
    ...readFileSync(file, "utf8").matchAll(/^import "([^"]+)";$/gm),
  ].map(([, path = ""]) => resolve(dirname(file), path));
}

/** The stylesheets a CSS file imports (`@import "./x.css";`), resolved from its folder; packages such as tailwindcss left out. */
function cssImports(file: string) {
  return [
    ...readFileSync(file, "utf8").matchAll(/^@import "(\.[^"]+)";$/gm),
  ].map(([, path = ""]) => resolve(dirname(file), path));
}

describe("the tokens in the component run", () => {
  it("come from the stylesheet the app loads", () => {
    const appStylesheets = [
      ...readFileSync(join(ROOT, "nuxt.config.ts"), "utf8").matchAll(/^ {2}css: \[([^\]]*)\]/gm),
    ]
      .flatMap(([, list = ""]) => [
        ...list.matchAll(/"~\/([^"]+)"/g),
      ].map(([, path = ""]) => join(ROOT, "app", path)));
    expect(appStylesheets).toEqual([
      join(ROOT, "app/assets/css/main.css"),
    ]);

    expect(sideEffectImports(SETUP).filter(file => file.endsWith(".css"))).toEqual(appStylesheets);
  });

  it("are the token file's, which that stylesheet imports", () => {
    expect(cssImports(join(ROOT, "app/assets/css/main.css"))).toContain(join(ROOT, "app/assets/css/winnies-tokens.css"));
  });
});
