import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Kawaii clay cursors (#630): `cursors.css` gives the arrow, the pointer, the text bar and the open and closed hand
// the Claude Design export's pictures (#642), each at its hotspot with the system's cursor last, as the export's
// `cursors.md` writes them. Wait, progress and not-allowed stay the system's, and the Overlay, which sets
// `data-cursor="system"`, keeps the system's cursor everywhere. The look itself is Chris's to check (ADR 0006).

const root = new URL("../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const bytes = (path: string) => readFileSync(new URL(path, root));

/** The export's table: file stem, CSS fallback and hotspot of each cursor. */
const exported = [
  ...read("docs/design_handoff_winnies/cursors/cursors.md").matchAll(/^\| `(cursor-[a-z]+)` \| [^|]+ \| `([a-z]+)` \| \*\*(\d+), (\d+)\*\* \|/gm),
]
  .map(([, stem, keyword, x, y]) => ({ stem: stem!, keyword: keyword!, hotspot: `${x} ${y}` }));

/**
 * Splits a selector list at its own commas, not at those inside `:where()` or `:is()`.
 * @param list the selector list
 * @returns each selector, trimmed
 */
function splitTopLevel(list: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const char of list) {
    if (char === "(")
      depth++;
    if (char === ")")
      depth--;
    if (char === "," && depth === 0)
      parts.push("");
    else
      parts[parts.length - 1] += char;
  }
  return parts.map(part => part.trim());
}

/** The stylesheet's rules, without comments and on one line each: each selector of a list, and its declarations. */
const rules = [
  ...read("app/assets/css/cursors.css")
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/\s+/g, " ")
    .replaceAll("( ", "(")
    .replaceAll(" )", ")")
    .matchAll(/([^{};]+)\{([^{}]*)\}/g),
]
  .map(([, list, body]) => ({
    selectors: splitTopLevel(list!),
    declarations: body!.split(";").map(declaration => declaration.trim()).filter(Boolean),
  }));

describe("the clay cursors", () => {
  it("are the export's five", () => {
    expect(exported.map(cursor => cursor.stem).sort()).toEqual([
      "cursor-arrow",
      "cursor-grab",
      "cursor-grabbing",
      "cursor-pointer",
      "cursor-text",
    ]);
  });

  it.each(exported)("$stem is the export's picture at its hotspot, sharp at 2×, with the system's cursor last", ({ stem, keyword, hotspot }) => {
    for (const size of ["", "-2x"])
      expect(bytes(`public/cursors/${stem}${size}.png`).equals(bytes(`docs/design_handoff_winnies/cursors/${stem}${size}.png`))).toBe(true);

    const png = `url("/cursors/${stem}.png")`;
    const sharp = `${png} 1x, url("/cursors/${stem}-2x.png") 2x`;
    const using = rules.filter(rule => rule.declarations.some(declaration => declaration.includes(png)));
    expect(using.length).toBeGreaterThan(0);
    for (const rule of using) {
      expect(rule.declarations).toEqual([
        `cursor: ${png} ${hotspot}, ${keyword}`,
        `cursor: -webkit-image-set(${sharp}) ${hotspot}, ${keyword}`,
        `cursor: image-set(${sharp}) ${hotspot}, ${keyword}`,
      ]);
    }
  });

  it("are the closed hand on the whole page while a Challenge is dragged", () => {
    const page = rules.find(rule => rule.selectors.some(selector => selector.endsWith("[data-dragging] *")));
    expect(page?.declarations.join()).toContain(`url("/cursors/cursor-grabbing.png")`);
  });

  it("leave wait, progress and not-allowed to the system", () => {
    for (const selector of rules.flatMap(rule => rule.selectors))
      expect(selector).not.toMatch(/cursor-(?:wait|progress|not-allowed|help)/);
  });

  it("stay off the Overlay, which keeps the system's cursor", () => {
    const selectors = rules.flatMap(rule => rule.selectors);
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors)
      expect(selector).toMatch(/^:root:not\(\[data-cursor="system"\]\)/);
    expect(read("app/pages/s/[segment]/overlay.vue")).toMatch(/"data-cursor": "system"/);
  });
});
