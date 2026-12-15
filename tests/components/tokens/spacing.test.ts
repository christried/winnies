import { describe, it } from "vitest";
import { chip, htmlPart, labelledPage, resolved } from "../support/html";
import { mount } from "../support/mount";
import { declared } from "../support/tokens";

const names = declared("space");

// A square of the token, with its name and pixel size, as the card shows them.
function square(name: string) {
  return `<div style="display:flex;flex-direction:column;gap:4px;align-items:center">`
    + `<span style="display:block;width:var(${name});height:var(${name});background:var(--color-accent);border-radius:4px"></span>`
    + `${chip(name)}${chip(resolved(name))}</div>`;
}

describe("Tokens/Spacing", () => {
  it("default", async () => {
    await mount(htmlPart(() => labelledPage("Spacing", `<div style="display:flex;flex-wrap:wrap;gap:20px;align-items:flex-end">${names.map(square).join("")}</div>`)));
  });
});
