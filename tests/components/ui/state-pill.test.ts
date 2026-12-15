import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import UiStatePill from "../../../app/components/ui/state-pill.vue";
import { STATE_PILL_VARIANTS } from "../../../app/utils/state-pill";
import { finish } from "../support/component-checks";
import { mount } from "../support/mount";
import { colourOf, labelled, page, row } from "../support/ui-kit";
import { t } from "../support/words";

describe("UI/State pill", () => {
  it("default", async () => {
    const canvasElement = await mount(() => page("State pill", row(
      ...STATE_PILL_VARIANTS.map(variant => labelled(variant, h(UiStatePill, { variant }))),
    )), {
      motion: {},
    });
    const pill = await within(canvasElement).findByText("Offline");
    expect(pill.tagName).toBe("SPAN");
    expect(pill).toHaveAttribute("data-state", "offline");
    // The icon is aria-hidden, so the pill's text is the word alone: it never reads "cloud_off Offline".
    expect(pill.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(pill.textContent?.trim()).toBe("Offline");
    // The prototype's size, on one line.
    expect(getComputedStyle(pill).height).toBe("34px");
    expect(getComputedStyle(pill).whiteSpace).toBe("nowrap");
    // A label, not a control: nothing to focus, no role and nothing that moves.
    expect(pill).not.toHaveAttribute("tabindex");
    expect(pill).not.toHaveAttribute("role");
    expect(pill.getAnimations({ subtree: true })).toHaveLength(0);

    // Given up: the word with the flag, on Mist inside its 2px ring, and no lip: it stands still.
    const givenUp = within(canvasElement).getByText(t("common.givenUp"));
    expect(givenUp).toHaveAttribute("data-state", "given-up");
    expect(givenUp.textContent?.trim()).toBe(t("common.givenUp"));
    expect(getComputedStyle(givenUp).height).toBe("34px");
    expect(getComputedStyle(givenUp).boxShadow).toMatch(/ 0px 0px 0px 2px inset$/);
    await finish(canvasElement);
  });

  // The small pill of a Winnie card on a phone (frame 21a-phone): 30px and 13px, each Winnie state in its colours.
  it("small", async () => {
    const canvasElement = await mount(() => page("State pill, small", row(
      ...STATE_PILL_VARIANTS.map(variant => labelled(variant, h(UiStatePill, { variant, size: "sm" }))),
    )), {
      motion: {},
    });
    const pills = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-state]"),
    ];
    expect(pills.map(pill => pill.dataset.state)).toEqual([...STATE_PILL_VARIANTS]);
    for (const pill of pills) {
      expect(getComputedStyle(pill).height).toBe("30px");
      expect(getComputedStyle(pill).fontSize).toBe("13px");
    }
    const pill = (state: string) => pills.find(p => p.dataset.state === state)!;
    // Running is Pink, Complete Butter, both with the accent's ink; Paused and Not started sunken, Not started muted.
    expect(pill("running").textContent?.trim()).toBe(t("profile.winnies.state.running"));
    expect(getComputedStyle(pill("running")).backgroundColor).toBe(colourOf("--color-accent", "backgroundColor"));
    expect(getComputedStyle(pill("running")).color).toBe(colourOf("--color-on-accent"));
    expect(getComputedStyle(pill("complete")).backgroundColor).toBe(colourOf("--color-complete", "backgroundColor"));
    expect(getComputedStyle(pill("paused")).backgroundColor).toBe(colourOf("--color-surface-sunken", "backgroundColor"));
    expect(getComputedStyle(pill("paused")).color).toBe(colourOf("--color-text"));
    expect(getComputedStyle(pill("not-started")).color).toBe(colourOf("--color-text-muted"));
    expect(pill("not-started").textContent?.trim()).toBe(t("profile.winnies.state.notStarted"));
    await finish(canvasElement);
  });
});
