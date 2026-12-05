import { describe, expect, it } from "vitest";
import { clipboardBlockedMessage, COPY_REFUSED_MESSAGE } from "./clipboard-copy";

describe("clipboardBlockedMessage", () => {
  it("says the link is selected and names both keys, whatever the platform (#527)", () => {
    expect(clipboardBlockedMessage()).toBe("Couldn’t copy. The link is selected: press ⌘C or Ctrl+C.");
  });
});

describe("the refused copy message", () => {
  it("asks to try again where nothing is selected (#527)", () => {
    expect(COPY_REFUSED_MESSAGE).toBe("Couldn’t copy the link. Try again.");
  });
});
