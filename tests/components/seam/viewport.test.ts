import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "../support/mount";

// A story's `parameters.viewport` named a size of the preview's (desktop, phone, the Overlay's source) or one of its own
// (the Shared View header's laptop and tablet): `mount`'s `viewport` takes either.
const Part = defineComponent({
  name: "SeamPart",
  setup: () => () => h("p", "A part"),
});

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
