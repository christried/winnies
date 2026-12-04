import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FAVICON_FILE, faviconHref, faviconState } from "./use-favicon";

function publicFile(path: string): string {
  return fileURLToPath(new URL(`../../public/${path}`, import.meta.url));
}

function svgOf(href: string): string {
  expect(href.startsWith("data:image/svg+xml,")).toBe(true);
  return decodeURIComponent(href.slice("data:image/svg+xml,".length));
}

// The <title> names the file's moment ("shown at :45"); the drawing is what must agree.
function drawing(svg: string): string {
  return svg.replace(/<title>.*?<\/title>/, "");
}

describe("faviconState", () => {
  it.each([
    ["not-started", false, "not-started"],
    ["running", false, "running"],
    ["paused", false, "paused"],
    ["complete", false, "complete"],
    ["not-started", true, "not-started"],
    ["running", true, "running-reduced"],
    ["paused", true, "paused"],
    ["complete", true, "complete"],
  ] as const)("a %s Winnie with Reduce motion %s shows %s", (state, reduced, favicon) => {
    expect(faviconState(state, reduced)).toBe(favicon);
  });

  it.each([false, true])("no Winnie shows the Not started icon (Reduce motion %s)", (reduced) => {
    expect(faviconState(null, reduced)).toBe("not-started");
  });
});

describe("faviconHref", () => {
  it.each([
    ["not-started", "/", "/favicon.svg"],
    ["paused", "/", "/favicon-paused.svg"],
    ["complete", "/", "/favicon-complete.svg"],
    ["running-reduced", "/", "/favicon-reduced-running.svg"],
    ["paused", "/staging/", "/staging/favicon-paused.svg"],
    ["running-reduced", "/staging/", "/staging/favicon-reduced-running.svg"],
  ] as const)("%s from %s is the file %s", (state, iconDir, href) => {
    expect(faviconHref({ state, seconds: 12 }, iconDir)).toBe(href);
  });

  it("a still Running icon, with no seconds to draw, is the file", () => {
    expect(faviconHref({ state: "running", seconds: null }, "/")).toBe("/favicon-running.svg");
  });

  it.each(["/", "/staging/"])("the ring drawn at :45 from %s is the handoff's Running icon", (iconDir) => {
    const file = readFileSync(publicFile(`${iconDir.slice(1)}favicon-running.svg`), "utf8");
    expect(drawing(svgOf(faviconHref({ state: "running", seconds: 45 }, iconDir)))).toBe(drawing(file));
  });

  it("the ring fills with the seconds of the minute", () => {
    expect(svgOf(faviconHref({ state: "running", seconds: 3600 + 59 }, "/"))).toContain("stroke-dasharray=\"83.41 84.82\"");
    expect(svgOf(faviconHref({ state: "running", seconds: 15 }, "/"))).toContain("stroke-dasharray=\"21.21 84.82\"");
  });

  it("at the full minute the ring is the empty track of the Paused icon", () => {
    const paused = readFileSync(publicFile("favicon-paused.svg"), "utf8");
    expect(drawing(svgOf(faviconHref({ state: "running", seconds: 120 }, "/")))).toBe(drawing(paused));
  });

  it("each second draws a different ring", () => {
    const rings = new Set(Array.from({ length: 60 }, (_, second) => faviconHref({ state: "running", seconds: second }, "/")));
    expect(rings.size).toBe(60);
  });
});

describe("fAVICON_FILE", () => {
  it.each(Object.entries(FAVICON_FILE))("the %s icon, %s, is in public/ and has a staging copy", (_state, file) => {
    expect(existsSync(publicFile(file))).toBe(true);
    expect(existsSync(publicFile(`staging/${file}`))).toBe(true);
  });
});
