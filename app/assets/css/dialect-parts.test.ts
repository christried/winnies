import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A part with its own Dialect inside a Showcase page (#462): `dialect-parts.css` gives it back the tokens Showcase
// redeclares on <body>. The list there is written by hand, so this test holds it to the token file: a token a later
// handoff adds to a Showcase block and nobody adds here would leak into the Landing's Workspace card.

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The custom properties declared in the rules whose selector passes `match`. */
function declared(css: string, match: (selector: string) => boolean): Set<string> {
  const names = new Set<string>();
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!match(selector!.trim()))
      continue;
    for (const [, name] of body!.matchAll(/(--[\w-]+)\s*:/g))
      names.add(name!);
  }
  return names;
}

const tokens = read("./winnies-tokens.css");
const parts = read("./dialect-parts.css");

describe("a part with its own Dialect", () => {
  const showcase = declared(tokens, selector => selector.includes("[data-dialect=\"showcase\"]"));

  it("the token file's Showcase blocks are found", () => {
    expect(showcase).toContain("--card-radius");
    expect(showcase).toContain("--shadow-raised-lg");
    expect(showcase.size).toBeGreaterThan(15);
  });

  it("keeps the root's value of every token a Showcase block redeclares", () => {
    const kept = declared(parts, selector => selector === ":root");

    expect([...kept].sort()).toEqual([...showcase].map(name => `--root${name.slice(1)}`).sort());
  });

  it("gets each of them back", () => {
    const part = parts.match(/:where\(\[data-dialect\]:not\(\[data-dialect="showcase"\]\)\)\s*\{([^{}]*)\}/)?.[1] ?? "";

    for (const name of showcase)
      expect(part).toContain(`${name}: var(--root${name.slice(1)});`);
  });
});
