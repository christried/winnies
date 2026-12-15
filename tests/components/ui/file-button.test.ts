import type { Mock } from "vitest";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import UiFileButton from "../../../app/components/ui/file-button.vue";
import { pickFile } from "../support/files";
import { mount } from "../support/mount";
import { labelled, page } from "../support/ui-kit";

type Spy = Mock;
const picks = (args: unknown) => (args as { onPick: Spy }).onPick;

function stage(title: string, props: Record<string, unknown>, args: unknown) {
  return () => page(title, labelled(title, h(UiFileButton, {
    accept: "image/png",
    ...props,
    onPick: picks(args),
  }, () => "Upload picture")));
}

describe("UI/File button", () => {
  it("rest", async () => {
    const args = {
      onPick: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("File button", {}, args),
    }, {
      motion: {},
    });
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
  });

  it("disabled", async () => {
    const args = {
      onPick: vi.fn(),
    };
    const canvasElement = await mount({
      setup: () => stage("File button, disabled", { disabled: true }, args),
    }, {
      motion: {},
    });
    expect(within(canvasElement).getByRole("button", { name: "Upload picture" })).toBeDisabled();
    expect(canvasElement.querySelector("input[type=file]")).toBeDisabled();
  });
});
