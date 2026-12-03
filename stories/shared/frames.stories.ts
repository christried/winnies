import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { expectPopoverClosed, finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { moodOf, rowOf } from "../support/run-rows";
import { SHARED_SAMPLE } from "../support/shared-fixtures";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { HoldClock, holdStill } from "../support/winniebert-picture";

// The Shared View's frames (spec #432; `17b-mid-run-updated-just-now-*.jpg`): the page as `layouts/shared.vue` and
// `pages/shared/[slug]/index.vue` lay it out, from the fixtures. Frame 17b is drawn without its freshness line and its
// Copy link, which have tickets of their own (#437, #442). The clock stands still at the fixtures' start, so the Total
// Timer reads 14:32:07 and Elden Ring's Challenge Timer 3:12:44.

const meta = {
  title: "Shared/Frames",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onTheme: fn(),
    onMotion: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { onTheme: Spy; onMotion: Spy }
const spied = (args: unknown) => args as Spied;

/**
 * The Shared View of a Winnie, on the layout's page.
 * @param winnie the snapshot's Winnie
 * @returns the render function
 */
function sharedFrame(winnie: SharedWinnie) {
  return (args: unknown) => () => h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col gap-6 px-8 pt-6" }, [
    h(SharedView, {
      winnie,
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      onTheme: spied(args).onTheme,
      onMotion: spied(args).onMotion,
    }),
    h(AppFooter, { version: VERSION }),
  ]));
}

export const Frame17bMidRun: Story = {
  name: "17b Mid-run",
  render: sharedFrame(SHARED_SAMPLE),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);

    await step("the header says View only, with the theme control and no Workspace control", () => {
      expect(canvas.getByText("View only")).toBeVisible();
      expect(canvas.getByRole("button", { name: "Theme: Match system" })).toBeVisible();
      // The theme button is the page's only button.
      expect(canvas.getAllByRole("button")).toHaveLength(1);
      expect(canvas.queryAllByRole("switch")).toHaveLength(0);
    });

    await step("the summary and the heading's count", () => {
      const hero = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
      expect(hero.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
      expect(hero.getByText("created 03.10.26")).toBeVisible();
      expect(hero.getByText("3 / 8 won · 38%")).toBeVisible();
      expect(hero.getByText("Running", { exact: true })).toBeVisible();
      expect(canvas.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
      expect(canvas.getByText("8 Challenges")).toBeVisible();
      expect(canvasElement.textContent).not.toContain(OWNER.name);
      expect(canvasElement.querySelector("[data-winniebert]")).toBeNull();
    });

    await step("a row per Challenge in the Workspace's order, each with its Face", async () => {
      await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
      const games = canvas.getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
      expect(games).toEqual(SHARED_SAMPLE.challenges.map(c => c.game));
      for (const c of SHARED_SAMPLE.challenges)
        expect(moodOf(rowOf(canvasElement, c.game)), c.game).toBeTruthy();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// The theme popover in the header is R3a's (#397): a pick is reported at the end of the wipe, the Reduce motion switch
// at once. It ends closed, so its picture would be frame 17b's: it is not shot (`.storybook/visual-variants.ts`).
export const ThemePopover: Story = {
  render: sharedFrame(SHARED_SAMPLE),
  async play({ canvasElement, args }) {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "Theme: Match system" });
    await userEvent.click(trigger);
    const popover = await canvas.findByRole("group", { name: "Theme" });
    await settled();
    await userEvent.click(within(popover).getByRole("radio", { name: "Dark" }));
    await waitFor(() => expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark"), { timeout: 3000 });
    await userEvent.click(within(popover).getByRole("switch", { name: "Reduce motion" }));
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard("{Escape}");
    await expectPopoverClosed(trigger, () => canvasElement.querySelector("[role=group][aria-label=Theme]"));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
