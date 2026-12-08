import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import UiFileButton from "../../app/components/ui/file-button.vue";
import { pickFile } from "../support/files";
import { withMotionSurface } from "../support/motion-surface";
import { labelled, page } from "../support/ui-kit";

// The app's own UiFileButton (#614): the kit's button, which opens the browser's file dialog and reports the file that
// was picked. The hand-off has no file control. It checks nothing: `accept` only narrows what the dialog offers.

const meta = {
  title: "UI/File button",
  decorators: [withMotionSurface],
  args: {
    onPick: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
const picks = (args: unknown) => (args as { onPick: Spy }).onPick;

function stage(title: string, props: Record<string, unknown>, args: unknown) {
  return () => page(title, labelled(title, h(UiFileButton, {
    accept: "image/png",
    ...props,
    onPick: picks(args),
  }, () => "Upload picture")));
}

export const Rest: Story = {
  render: args => stage("File button", {}, args),
  async play({ args, canvasElement }) {
    // One control: the button. The file input is in no tab order and no accessibility tree.
    const button = within(canvasElement).getByRole("button", { name: "Upload picture" });
    const input = canvasElement.querySelector<HTMLInputElement>("input[type=file]")!;
    expect(input).not.toBeVisible();
    expect(input).toHaveAttribute("accept", "image/png");
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.tab();
    expect(input).not.toHaveFocus();

    // A picked file is reported as it is, and the same file can be picked again.
    const file = new File(["one"], "one.png", { type: "image/png" });
    pickFile(canvasElement, file);
    expect(picks(args)).toHaveBeenLastCalledWith(file);
    pickFile(canvasElement, file);
    expect(picks(args)).toHaveBeenCalledTimes(2);

    // It checks nothing: a file the dialog would not have offered is reported too.
    const text = new File(["two"], "two.txt", { type: "text/plain" });
    pickFile(canvasElement, text);
    expect(picks(args)).toHaveBeenLastCalledWith(text);
  },
};

export const Disabled: Story = {
  render: args => stage("File button, disabled", { disabled: true }, args),
  play({ canvasElement }) {
    expect(within(canvasElement).getByRole("button", { name: "Upload picture" })).toBeDisabled();
    expect(canvasElement.querySelector("input[type=file]")).toBeDisabled();
  },
};
