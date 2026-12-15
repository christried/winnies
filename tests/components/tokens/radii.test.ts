import { describe, it } from "vitest";
import { chip, grid, htmlPart, labelledPage, resolved } from "../support/html";
import { mount } from "../support/mount";
import { declared } from "../support/tokens";

const names = declared("radius");

function block(name: string) {
  return `<div style="display:flex;flex-direction:column;gap:8px">`
    + `<span style="display:block;height:52px;background:var(--color-surface);border-radius:var(${name});box-shadow:var(--shadow-raised)"></span>`
    + `${chip(name)}${chip(resolved(name))}</div>`;
}

describe("Tokens/Radii", () => {
  it("default", async () => {
    await mount(htmlPart(() => labelledPage("Radii", grid(names.map(block), 120))));
  });
});
