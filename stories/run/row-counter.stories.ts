import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import { countedChallenge } from "../../shared/utils/counter";
import { finish } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { realPointer } from "../support/real-pointer";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { colourOf, page } from "../support/ui-kit";

// The Counter on the Challenge row (#417): the app's `UiCounter` in the row's `counter` slot, named after the row's game.
// The story holds the Challenge and applies the app's own rule to every count the Counter asks for (`countedChallenge`,
// the rule the Workspace shows before the server answers): between 0 and 9999, at or over the Target it is Won,
// dropping below it un-wins.

const meta = {
  title: "Run/Row Counter",
  decorators: [withMotionSurface],
  // The clock barely moves: the Challenge Timer stays on its fixture's time.
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const CUPHEAD = challenge(20, SAMPLE_WINNIE.id, {
  game: "Cuphead",
  spec: "Expert, every boss",
  status: "active",
  target: 3,
  count: 1,
  accumulatedSeconds: 1 * 3600 + 48 * 60 + 2,
});

export const Counting: Story = {
  render: () => {
    const row = ref<FixtureChallenge>({ ...CUPHEAD });
    const onCount = (_id: string, count: number) => {
      row.value = {
        ...row.value,
        ...countedChallenge(row.value, count),
      };
    };
    return () => page(
      "Counter on the row",
      h("div", { style: "max-width:1080px;padding-top:12px" }, [
        challengeList([row.value], "paused", { onCount }),
      ]),
    );
  },
  async play({ canvasElement, step }) {
    const scope = within(canvasElement);
    const decrease = await scope.findByRole("button", { name: "Decrease Cuphead" });
    const increase = await scope.findByRole("button", { name: "Increase Cuphead" });
    const count = await scope.findByRole("textbox", { name: "Cuphead count" });
    const well = canvasElement.querySelector<HTMLElement>("[data-well]")!;
    const matcha = colourOf("--color-won", "backgroundColor");
    const won = () => scope.queryByRole("switch", { name: "Won · undo, Cuphead" });
    const open = () => scope.queryByRole("switch", { name: "Mark Won, Cuphead" });

    await step("the Counter is named after the row's game and shows count / Target", async () => {
      expect(count).toHaveValue("1");
      expect(scope.getByText("/ 3")).toBeVisible();
      expect(open()).not.toBeNull();
    });

    await step("+ and − act at once, and the step that reaches the Target wins the Challenge", async () => {
      await userEvent.click(increase);
      await waitFor(() => expect(count).toHaveValue("2"));
      expect(open()).not.toBeNull();
      await userEvent.click(increase);
      await waitFor(() => expect(count).toHaveValue("3"));
      await waitFor(() => expect(won()).not.toBeNull());
      expect(won()).toHaveAttribute("aria-checked", "true");
      expect(canvasElement.querySelector("[data-sticker]")).not.toBeNull();
      expect(getComputedStyle(well).backgroundColor).toBe(matcha);
    });

    await step("+ at the Target counts on past it and the Challenge stays Won (#621); − un-wins below the Target", async () => {
      await userEvent.click(increase);
      await waitFor(() => expect(count).toHaveValue("4"));
      expect(won()).not.toBeNull();
      expect(canvasElement.querySelector("[data-over]")).toHaveTextContent("+1");
      expect(count).toHaveAccessibleDescription("1 over target");
      expect(getComputedStyle(well).backgroundColor).toBe(colourOf("--color-complete", "backgroundColor"));
      await userEvent.click(decrease);
      await waitFor(() => expect(count).toHaveValue("3"));
      expect(won()).not.toBeNull();
      expect(canvasElement.querySelector("[data-over]")).toBeNull();
      await userEvent.click(decrease);
      await waitFor(() => expect(count).toHaveValue("2"));
      await waitFor(() => expect(open()).not.toBeNull());
      expect(canvasElement.querySelector("[data-sticker]")).toBeNull();
      expect(getComputedStyle(well).backgroundColor).not.toBe(matcha);
    });

    await step("a typed count is taken, also past the Target", async () => {
      await userEvent.clear(count);
      await userEvent.type(count, "0{Enter}");
      await waitFor(() => expect(count).toHaveValue("0"));
      await userEvent.click(decrease);
      expect(count).toHaveValue("0");
      await userEvent.clear(count);
      await userEvent.type(count, "99{Enter}");
      await waitFor(() => expect(count).toHaveValue("99"));
      await waitFor(() => expect(won()).not.toBeNull());
      expect(canvasElement.querySelector("[data-over]")).toHaveTextContent("+96");
    });

    // The picture: the Won row with its full Counter, the pointer on the heading, away from the row's hover.
    await (await realPointer())?.hover(scope.getByRole("heading", { level: 1 }));
    stillLoops(canvasElement);
    await finish(canvasElement);
  },
};
