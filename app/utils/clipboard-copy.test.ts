import { describe, expect, it } from "vitest";
import { clipboardBlockedMessage, copyShortcut } from "./clipboard-copy";

describe("copyShortcut", () => {
  it("is ⌘C on macOS", () => {
    expect(copyShortcut("MacIntel")).toBe("⌘C");
    expect(copyShortcut("macOS")).toBe("⌘C");
  });

  it("is Ctrl+C on Windows, Linux and an unknown platform", () => {
    expect(copyShortcut("Win32")).toBe("Ctrl+C");
    expect(copyShortcut("Windows")).toBe("Ctrl+C");
    expect(copyShortcut("Linux x86_64")).toBe("Ctrl+C");
    expect(copyShortcut("")).toBe("Ctrl+C");
  });
});

describe("clipboardBlockedMessage", () => {
  it("names Ctrl+C outside macOS (06-copy A8, #187)", () => {
    expect(clipboardBlockedMessage("Win32"))
      .toBe("Couldn’t copy, the link is selected, press Ctrl+C yourself or don’t, whatever.");
  });

  it("names ⌘C on macOS (#187)", () => {
    expect(clipboardBlockedMessage("MacIntel"))
      .toBe("Couldn’t copy, the link is selected, press ⌘C yourself or don’t, whatever.");
  });
});
