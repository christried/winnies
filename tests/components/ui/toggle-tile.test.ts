import type { Mock } from "vitest";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import UiToggleTile from "../../../app/components/ui/toggle-tile.vue";
import { expectQuietAfter } from "../support/component-checks";
import { animations, frames } from "../support/motion-play";
import { mount } from "../support/mount";
import { page, panel } from "../support/ui-kit";

const labelled = panel({ wrap: false });

interface Spied { onPress: Mock }

/**
 * The tile, named by both of its lines.
 * @param canvasElement the part's container
 * @param name its big line, then its small one
 * @returns the tile
 */
const tile = (canvasElement: HTMLElement, name: string) => within(canvasElement).getByRole("button", { name });

describe("UI/Toggle tile", () => {
  it("off and on", async () => {
    const args = {
      onPress: vi.fn(),
    };
    const canvasElement = await mount(() => page(
      "Toggle tile",
      labelled("pressed false", h(UiToggleTile, {
        icon: "view_carousel",
        title: "For friends",
        view: "Shared View",
        pressed: false,
        ...args,
      })),
      labelled("pressed true, live", h(UiToggleTile, {
        icon: "videocam",
        title: "For chat",
        view: "Stream Overlay",
        pressed: true,
        live: true,
        ...args,
      })),
    ), {
      motion: {},
    });
    const spy = (args as unknown as Spied).onPress;
    const off = tile(canvasElement, "For friends, Shared View");
    const on = tile(canvasElement, "For chat, Stream Overlay");
    expect(off).toHaveAttribute("aria-pressed", "false");
    expect(on).toHaveAttribute("aria-pressed", "true");
    expect(off.querySelector("[data-live-dot]")).toBeNull();
    expect(on.querySelector("[data-live-dot]")).not.toBeNull();

    // A press and the keyboard's Enter and Space each say so; the tile holds no state of its own.
    await userEvent.click(off);
    off.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(spy).toHaveBeenCalledTimes(3);
    expect(off).toHaveAttribute("aria-pressed", "false");
    off.blur();
  });

  it("reduced motion", async () => {
    const args = {
      onPress: vi.fn(),
    };
    const canvasElement = await mount(() => page(
      "Toggle tile",
      labelled("pressed true, live", h(UiToggleTile, {
        icon: "videocam",
        title: "For chat",
        view: "Stream Overlay",
        pressed: true,
        live: true,
        ...args,
      })),
    ), {
      motion: {},
    });
    // The Live dot stands still, and a press moves nothing.
    await expectQuietAfter(async () => {
      await frames(3);
      expect(animations()).toHaveLength(0);
      await userEvent.click(tile(canvasElement, "For chat, Stream Overlay"));
    });
    tile(canvasElement, "For chat, Stream Overlay").blur();
  });
});
