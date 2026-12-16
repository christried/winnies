import type { PreviewWinnie } from "../../../app/utils/overlay-settings/preview";
import type { Globals } from "../support/mount";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import OverlaySettingsColours from "../../../app/components/overlay-settings/overlay-settings-colours.vue";
import OverlaySettingsPreview from "../../../app/components/overlay-settings/overlay-settings-preview.vue";
import { COLOUR_DEMO_MS } from "../../../app/utils/overlay-settings/colour-demo";
import { mount } from "../support/mount";
import { GIVEN_UP_OVERLAY_WINNIE } from "../support/overlay-frame";
import { withOverlaySettings } from "../support/overlay-settings-column";
import { t } from "../support/words";

// The preview's colour demo (#830, spec #807 stories 21 to 24): a change of palette or colour makes the preview show its
// first Open Challenge Running, or its first Challenge when the Winnie is Complete, for about three seconds: the ring,
// the glow, the Total Timer's disc and the progress in the new colours. Then it shows the Winnie as it stands. Nothing
// is written but the colour, and under reduced motion the running state shows all the same, still.

/** Frame 18b's page Paused: no timer runs. */
const PAUSED = { ...GIVEN_UP_OVERLAY_WINNIE, givenUpAt: null } as PreviewWinnie;
/** The same page Complete: every Challenge Won. */
const COMPLETE: PreviewWinnie = {
  ...PAUSED,
  challenges: PAUSED.challenges.map(c => ({ ...c, status: "won" })),
};

/**
 * Mounts the Colours group beside the preview of a Winnie, as the page has them.
 * @param winnie the Winnie on show
 * @param globals what the test pins of the variant
 * @returns the part's container and the spy of written changes
 */
async function colourAndPreview(winnie: PreviewWinnie, globals: Partial<Globals> = {}) {
  const args = {
    onUpdate: vi.fn(),
  };
  const canvasElement = await mount(withOverlaySettings("OverlaySettingsColourDemo", args, ({ settings, onUpdate, onPreview }) => h("main", { class: "box-border flex w-full max-w-[1400px] items-start gap-6 p-4" }, [
    h("div", { class: "w-[440px] flex-none" }, [
      h(OverlaySettingsColours, { settings, onUpdate, onPreview }),
      // Other settings' changes, written as the page's groups write them.
      h("button", {
        type: "button",
        onClick: () => onUpdate({ font: "fredoka" }),
      }, "other font"),
      h("button", {
        type: "button",
        onClick: () => onUpdate({ width: 600 }),
      }, "other width"),
    ]),
    h("div", { class: "min-w-0 flex-1" }, [
      h(OverlaySettingsPreview, {
        settings,
        winnies: [],
        chosen: null,
        winnie,
      }),
    ]),
  ])), { motion: {}, globals });
  return { canvasElement, onUpdate: args.onUpdate };
}

/**
 * What the preview's Overlay shows: its running rows' games, its Total Timer's state and whether it rests Complete.
 * @param canvasElement the part's container
 * @returns the three, read now
 */
function shown(canvasElement: HTMLElement) {
  const stage = canvasElement.querySelector<HTMLElement>("[data-preview-stage]")!;
  return {
    running: [
      ...stage.querySelectorAll<HTMLElement>("[data-row][data-state=\"running\"]"),
    ].map(row => row.getAttribute("data-row")),
    total: stage.querySelector("[data-variant=\"overlay\"]")?.getAttribute("data-state"),
    complete: stage.querySelector("[data-overlay-card]")?.hasAttribute("data-complete"),
  };
}

/**
 * A palette's tile.
 * @param canvasElement the part's container
 * @param palette the palette's message key's last word
 * @returns the tile
 */
function paletteTile(canvasElement: HTMLElement, palette: "sky" | "own" | "cocoa") {
  const palettes = within(canvasElement).getByRole("radiogroup", {
    name: t("overlaySettings.colours.palettes"),
  });
  const name = t(`overlaySettings.colours.palette.${palette}`);
  return within(palettes).getByRole("radio", {
    name: (accessible: string) => accessible === name || accessible.startsWith(`${name} `),
  });
}

/** The preview's ending wait: the demo's seconds and some room. */
const DEMO_END = { timeout: COLOUR_DEMO_MS + 2000 };

describe("Overlay settings/Colour demo", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("a Paused Winnie runs its first Open Challenge for a few seconds after a change of palette, then pauses again", async () => {
    const { canvasElement, onUpdate } = await colourAndPreview(PAUSED);
    const firstOpen = PAUSED.challenges.toSorted((a, b) => a.position - b.position).find(c => c.status !== "won")!;

    // As it stands: nothing runs.
    await waitFor(() => expect(shown(canvasElement).total).toBe("paused"));
    expect(shown(canvasElement).running).toEqual([]);

    // A palette: the preview runs at once, and only the palette is written.
    await userEvent.click(paletteTile(canvasElement, "sky"));
    const pressed = performance.now();
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith({ palette: "sky" });
    await waitFor(() => expect(shown(canvasElement)).toEqual({
      running: [firstOpen.id],
      total: "running",
      complete: false,
    }));

    // About three seconds later, the Winnie as it stands again.
    await waitFor(() => expect(shown(canvasElement).total).toBe("paused"), DEMO_END);
    expect(performance.now() - pressed).toBeGreaterThan(COLOUR_DEMO_MS - 500);
    expect(shown(canvasElement).running).toEqual([]);
    expect(onUpdate).toHaveBeenCalledOnce();
  });

  it("a Complete Winnie runs its first Challenge after a change of colour, also under reduced motion, then rests Complete", async () => {
    const { canvasElement, onUpdate } = await colourAndPreview(COMPLETE, { motion: "reduce" });
    const first = COMPLETE.challenges.toSorted((a, b) => a.position - b.position)[0]!;
    await waitFor(() => expect(shown(canvasElement)).toEqual({ running: [], total: "complete", complete: true }));

    // Own takes its colour along: a change of colour, which the preview shows running, still.
    await userEvent.click(paletteTile(canvasElement, "own"));
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ palette: "own" }));
    await waitFor(() => expect(shown(canvasElement)).toEqual({
      running: [first.id],
      total: "running",
      complete: false,
    }));

    // A swatch, another colour: the seconds start again.
    const swatches = await within(canvasElement).findByRole("radiogroup", {
      name: t("overlaySettings.colours.swatches"),
    });
    const swatchName = t("overlaySettings.colours.swatch.purple");
    await userEvent.click(within(swatches).getByRole("radio", { name: swatchName }));
    const picked = performance.now();
    expect(shown(canvasElement).running).toEqual([first.id]);

    await waitFor(() => expect(shown(canvasElement)).toEqual({ running: [], total: "complete", complete: true }), DEMO_END);
    expect(performance.now() - picked).toBeGreaterThan(COLOUR_DEMO_MS - 500);
  });

  it("a change of another setting, a font or the width, starts no demo", async () => {
    const { canvasElement } = await colourAndPreview(PAUSED);
    await waitFor(() => expect(shown(canvasElement).total).toBe("paused"));

    // Every change builds a new settings object, as the page's show and write do: only palette and colour start the demo.
    await userEvent.click(within(canvasElement).getByRole("button", { name: "other font" }));
    await userEvent.click(within(canvasElement).getByRole("button", { name: "other width" }));
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(shown(canvasElement)).toEqual({ running: [], total: "paused", complete: false });
  });
});
