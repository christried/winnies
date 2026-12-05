import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { h } from "vue";
import UiStatePill from "../../app/components/ui/state-pill.vue";
import { STATE_PILL_VARIANTS } from "../../app/utils/state-pill";
import { finish } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { labelled, page, row } from "../support/ui-kit";

// The app's own UiStatePill (#321): the handoff's `state-pill` (03-components.md; `.w-status` in the reference CSS and
// the status card, where the prototypes win: 34px with `--text-sm`). Since 1.1.1 only the Overlay's offline chip draws
// it, so `offline` is its one variant (#499). The word is written out, as the handoff has it (06-copy.md section B).

const meta = {
  title: "UI/State pill",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => () => page("State pill", row(
    ...STATE_PILL_VARIANTS.map(variant => labelled(variant, h(UiStatePill, { variant }))),
  )),
  async play({ canvasElement }) {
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
    await finish(canvasElement);
  },
};
