import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { FAKE_START } from "../support/motion-surface";
import { mount } from "../support/mount";
import Fixture from "./fixtures/auto-imports.vue";

// A plumbing check, not a design (#307, the meta story of the story run until #818): that the component run resolves the
// app's auto-imports as Nuxt does (`tests/components/nuxt/`). The fixture has no import in it; it calls an app composable
// (`useSurfaceClock`), a Vue API (`computed`) and renders a component (`<UiIcon>`). The surface is the mount's, with its
// clock frozen at FAKE_START.
describe("Seam/Auto-imports", () => {
  it("resolves an app composable, a Vue API, a component and import.meta as Nuxt does", async () => {
    // So slow that the clock reads FAKE_START for the whole test.
    const canvasElement = await mount(Fixture, {
      motion: { rate: 0.000001 },
    });
    const clock = await within(canvasElement).findByRole("status");
    // Read in the fixture: a test file's own `import.meta` is left as written.
    expect(canvasElement.querySelector("[data-dev]")?.textContent).toBe("true");
    expect(clock.textContent).toBe(new Date(FAKE_START).toISOString());
    expect(canvasElement.querySelector("[data-cell] svg")).not.toBeNull();
  });
});
