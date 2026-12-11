import { afterEach, describe, expect, it } from "vitest";
import { dialogClosed, dialogOpened, isTopDialog } from "./dialog-stack";

// A dialog opened over another (spec #698: the switch to Standard over the Winnie settings) takes Esc and Tab; the one
// under it waits until it closes.

const opened: symbol[] = [];
function open(name: string): symbol {
  const id = Symbol(name);
  opened.push(id);
  dialogOpened(id);
  return id;
}

afterEach(() => {
  for (const id of opened.splice(0))
    dialogClosed(id);
});

describe("the dialog stack", () => {
  it("makes the last dialog opened the top one, and the one under it top again once it closes", () => {
    const settings = open("settings");
    expect(isTopDialog(settings)).toBe(true);

    const confirm = open("confirm");
    expect(isTopDialog(confirm)).toBe(true);
    expect(isTopDialog(settings)).toBe(false);

    dialogClosed(confirm);
    expect(isTopDialog(settings)).toBe(true);
  });

  it("forgets a dialog that closes under another, and takes a closed one's close twice", () => {
    const under = open("under");
    const over = open("over");

    dialogClosed(under);
    dialogClosed(under);

    expect(isTopDialog(over)).toBe(true);
    dialogClosed(over);
    expect(isTopDialog(over)).toBe(false);
  });

  it("puts a dialog opened again back on top", () => {
    const first = open("first");
    open("second");

    dialogOpened(first);

    expect(isTopDialog(first)).toBe(true);
  });
});
