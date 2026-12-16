import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Kawaii clay cursors (#630): `cursors.css` gives the arrow, the pointer, the text bar, the open and closed hand
// (#642), the pencil over a Challenge's game (#665), and help, not-allowed and progress (#726) the Claude Design export's
// pictures, each at its hotspot with the system's cursor last, as the export's `cursors.md` writes them. Wait stays the
// system's (the export has none), and the Overlay, which sets `data-cursor="system"`, keeps the system's cursor everywhere, as
// does Minimal (spec #653). The look itself is Chris's to check (ADR 0006).

const root = new URL("../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const bytes = (path: string) => readFileSync(new URL(path, root));

/** The export's table: file stem, CSS fallback and hotspot of each cursor. */
const exported = [
  ...read("docs/design_handoff_winnies/cursors/cursors.md").matchAll(/^\| `(cursor-[a-z-]+)` \| [^|]+ \| `([a-z-]+)` \| \*\*(\d+), (\d+)\*\* \|/gm),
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

/** The stylesheet without comments, on one line. */
const sheet = read("app/assets/css/cursors.css")
  .replaceAll(/\/\*[\s\S]*?\*\//g, "")
  .replaceAll(/\s+/g, " ")
  .replaceAll("( ", "(")
  .replaceAll(" )", ")");

/** Each `@supports` block, in the sheet's order: its condition and the one rule it holds. */
const supports = [
  ...sheet.matchAll(/@supports \(([^{]*)\) \{ ([^{}]*\{[^{}]*\}) \}/g),
].map(([block, condition, body]) => ({ block: block!, condition: condition!, body: body! }));

/**
 * A stylesheet's rules: each selector of a list, and its declarations.
 * @param css the stylesheet, on one line
 * @returns its rules, those inside an at-rule included
 */
function rulesOf(css: string) {
  return [
    ...css.matchAll(/([^{};]+)\{([^{}]*)\}/g),
  ]
    .map(([, list, body]) => ({
      selectors: splitTopLevel(list!),
      declarations: body!.split(";").map(declaration => declaration.trim()).filter(Boolean),
    }));
}

/** Every rule of the sheet. */
const rules = rulesOf(sheet);

/** The rules outside the `@supports` blocks: the plain PNGs, and the rules that read the values. */
const plainRules = rulesOf(supports.reduce((css, { block }) => css.replace(block, ""), sheet));

describe("the clay cursors", () => {
  it("are the export's nine", () => {
    expect(exported.map(cursor => cursor.stem).sort()).toEqual([
      "cursor-arrow",
      "cursor-grab",
      "cursor-grabbing",
      "cursor-help",
      "cursor-not-allowed",
      "cursor-pencil",
      "cursor-pointer",
      "cursor-progress",
      "cursor-text",
    ]);
  });

  it("have the hotspots the export gives help, not-allowed and progress", () => {
    expect(Object.fromEntries(exported.map(({ stem, hotspot, keyword }) => [stem, `${hotspot} ${keyword}`]))).toMatchObject({
      "cursor-help": "3 2 help",
      "cursor-not-allowed": "16 15 not-allowed",
      "cursor-progress": "3 2 progress",
    });
  });

  it.each(exported)("$stem is the export's picture at its hotspot, sharp at 2×, with the system's cursor last, written once", ({ stem, keyword, hotspot }) => {
    for (const size of ["", "-2x"])
      expect(bytes(`public/cursors/${stem}${size}.png`).equals(bytes(`docs/design_handoff_winnies/cursors/${stem}${size}.png`))).toBe(true);

    const property = `--clay-${stem}`;
    const png = `url("/cursors/${stem}.png")`;
    const sharp = `${png} 1x, url("/cursors/${stem}-2x.png") 2x`;
    const defines = (declarations: string[]) => declarations.filter(declaration => declaration.startsWith(`${property}:`));

    // The plain PNG, for every browser.
    expect(plainRules.flatMap(rule => defines(rule.declarations))).toEqual([
      `${property}: ${png} ${hotspot}, ${keyword}`,
    ]);
    // The sharp forms, each where the browser reads it as a cursor, the standard one last so it wins where both are read.
    const sharpForms = supports.filter(({ body }) => body.includes(`${property}:`));
    expect(sharpForms.map(({ condition }) => condition.replace(/\(.*/, ""))).toEqual([
      "cursor: -webkit-image-set",
      "cursor: image-set",
    ]);
    expect(sharpForms.flatMap(({ body }) => rulesOf(body).flatMap(rule => defines(rule.declarations)))).toEqual([
      `${property}: -webkit-image-set(${sharp}) ${hotspot}, ${keyword}`,
      `${property}: image-set(${sharp}) ${hotspot}, ${keyword}`,
    ]);
    // Read by at least one rule.
    expect(rules.some(rule => rule.declarations.includes(`cursor: var(${property})`))).toBe(true);
  });

  it("set every cursor from those values, never a picture of its own", () => {
    const cursors = rules.flatMap(rule => rule.declarations).filter(declaration => declaration.startsWith("cursor:"));
    expect(cursors.length).toBeGreaterThan(0);
    for (const declaration of cursors)
      expect(exported.map(({ stem }) => `cursor: var(--clay-${stem})`)).toContain(declaration);
  });

  it("are the pointing hand over links and over enabled buttons and button-like controls, not disabled ones", () => {
    const pointing = rules.find(rule => rule.declarations.includes("cursor: var(--clay-cursor-pointer)")
      && rule.selectors.some(selector => selector.includes("button")));
    const selector = pointing?.selectors.join(", ") ?? "";
    for (const control of [
      "button",
      "summary",
      "select",
      "[role=\"button\"]",
      "[role=\"switch\"]",
      "[role=\"radio\"]",
      "[role=\"checkbox\"]",
      "[role=\"menuitem\"]",
      "[role=\"tab\"]",
      "[type=\"submit\"]",
      "[type=\"checkbox\"]",
    ])
      expect(selector).toContain(control);
    expect(selector).toMatch(/:not\(:disabled, ?\[aria-disabled="true"\]\)$/);
    expect(rules.some(rule => rule.declarations.includes("cursor: var(--clay-cursor-pointer)")
      && rule.selectors.some(s => s.endsWith(":where(a[href])")))).toBe(true);
  });

  it("are the closed hand on the whole page while a Challenge is dragged", () => {
    const page = rules.find(rule => rule.selectors.some(selector => selector.endsWith("[data-dragging] *")));
    expect(page?.declarations).toEqual([
      "cursor: var(--clay-cursor-grabbing)",
    ]);
  });

  it("are not-allowed on the whole page while a Player's chip is carried where nothing takes it (#683), after the closed hand", () => {
    const none = rules.findIndex(rule => rule.selectors.some(selector => selector.endsWith("[data-dragging=\"nowhere\"] *")));
    expect(rules[none]?.declarations).toEqual([
      "cursor: var(--clay-cursor-not-allowed)",
    ]);
    const dragging = rules.findIndex(rule => rule.selectors.some(selector => selector.endsWith("[data-dragging] *")));
    expect(none).toBeGreaterThan(dragging);
  });

  it("are the pencil over a Challenge's game on the Workspace, which the closed hand still beats while dragging", () => {
    const pencil = rules.findIndex(rule => rule.declarations.includes("cursor: var(--clay-cursor-pencil)"));
    expect(rules[pencil]?.selectors).toEqual([
      ":root:not([data-cursor=\"system\"], [data-look=\"minimal\"]) [data-edit]",
    ]);
    // As specific as the page's closed hand while dragging, so it must come before it.
    const dragging = rules.findIndex(rule => rule.selectors.some(selector => selector.endsWith("[data-dragging] *")));
    expect(pencil).toBeLessThan(dragging);
  });

  it("are help, not-allowed and progress on the utilities of the same name, which the controls carry", () => {
    for (const name of ["help", "not-allowed", "progress"]) {
      const rule = rules.find(({ selectors }) => selectors.includes(`:root:not([data-cursor="system"], [data-look="minimal"]) .cursor-${name}`));
      expect(rule?.declarations).toEqual([`cursor: var(--clay-cursor-${name})`]);
    }
  });

  it("leave wait to the system", () => {
    for (const selector of rules.flatMap(rule => rule.selectors))
      expect(selector).not.toMatch(/cursor-wait/);
  });

  it("stay off the Overlay, which keeps the system's cursor", () => {
    const selectors = rules.flatMap(rule => rule.selectors);
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors)
      expect(selector).toMatch(/^:root:not\(\[data-cursor="system"\][,)]/);
    expect(read("app/pages/s/[segment]/overlay.vue")).toMatch(/"data-cursor": "system"/);
  });

  // Spec #653: the clay cursors are Kawaii's. Under Minimal (`data-look="minimal"` on <html>) the system's cursor shows.
  it("stop at Minimal, where the system's cursor shows", () => {
    const selectors = rules.flatMap(rule => rule.selectors);
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors)
      expect(selector).toMatch(/^:root:not\(\[data-cursor="system"\], ?\[data-look="minimal"\]\)/);
  });
});
