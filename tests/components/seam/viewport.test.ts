import { describe, expect, it } from "vitest";
import { h } from "vue";
import { mount } from "../support/mount";
import { seamPart } from "../support/seam-part";

// A test mounts its part at a size of the app's (desktop, phone, the Overlay's source) or one of its own (the Shared View
// header's laptop and tablet): `mount`'s `viewport` takes either.
const Part = seamPart(() => h("p", "A part"));

describe("the size a part is mounted at", () => {
  it("is the desktop the app is designed at, unless the test says otherwise", async () => {
    await mount(Part);
    expect([window.innerWidth, window.innerHeight]).toEqual([1440, 900]);
  });

  it("is a named size", async () => {
    await mount(Part, { viewport: "phone" });
    expect([window.innerWidth, window.innerHeight]).toEqual([390, 844]);
  });

  it("is a size of the test's own", async () => {
    await mount(Part, {
      viewport: { width: 640, height: 844 },
    });
    expect([window.innerWidth, window.innerHeight]).toEqual([640, 844]);
  });
});
