import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import WinnieSkeleton from "../../app/components/winnie/winnie-skeleton.vue";
import { shareLinks } from "../../shared/utils/share-links";
import { finish, parkPointer } from "../support/component-checks";
import { runningLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { SAMPLE_WINNIE, SAMPLE_WINNIES } from "../support/run-fixtures";
import { OWNER, STORY_ORIGIN, VERSION } from "../support/shell-fixtures";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// Frame 01, loading (#428, `01-loading-*.jpg`): the Workspace while a Winnie switch has taken longer than 200 ms. The
// skeleton of the summary, the add row, "Loading…" and five rows stands where `app/pages/index.vue` puts the content,
// between the nav and the footer. The nav still names the Winnie the switch leaves, as the page's does.

const meta = {
  title: "Run/Loading",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Workspace while a Winnie loads.
 * @returns the render function
 */
function frame() {
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          themePreference: "system",
          user: OWNER,
          winnies: SAMPLE_WINNIES,
          currentWinnie: SAMPLE_WINNIE,
          shareUrl: shareLinks(STORY_ORIGIN, SAMPLE_WINNIE).view,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(WinnieSkeleton),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

export const Frame01Loading: Story = {
  name: "01 Loading",
  render: frame,
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const main = canvas.getByRole("main");

    // Screen readers hear one busy region, "Loading your Winnie"; the blocks say nothing.
    const busy = within(main).getByRole("region", {
      name: t("workspace.skeleton.label"),
    });
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(within(main).getByText(t("workspace.skeleton.loading"))).toBeVisible();

    await step("the blocks shimmer", () => withMotion("full", async () => {
      await waitFor(async () => expect((await runningLoops(main)).length).toBeGreaterThan(0));
    }));
    await step("under Reduce motion nothing shimmers or spins", () => withMotion("reduce", async () => {
      await waitFor(async () => expect(await runningLoops(main)).toHaveLength(0));
    }));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
