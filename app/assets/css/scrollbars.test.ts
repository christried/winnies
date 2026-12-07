import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The app draws one scrollbar (#570): `main.css` defines it for every element, and no component draws its own.

const app = new URL("../../", import.meta.url);
const RULE = /scrollbar-(?:width|color|gutter)|-webkit-scrollbar/;

/** Every file under `app/` that can carry a style, by its path from `app/`. */
const styled = readdirSync(app, { recursive: true, encoding: "utf8" })
  .filter(file => /\.(?:vue|css|ts)$/.test(file) && !file.endsWith(".test.ts"))
  .map(file => file.replaceAll("\\", "/"));

describe("the scrollbar", () => {
  it("is drawn in main.css only", () => {
    const drawing = styled.filter(file => RULE.test(readFileSync(new URL(file, app), "utf8")));

    expect(drawing).toEqual(["assets/css/main.css"]);
  });
});
