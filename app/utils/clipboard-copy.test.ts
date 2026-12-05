import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { clipboardBlockedMessage, copyRefusedMessage } from "./clipboard-copy";

const en = translatorFor("en");
const de = translatorFor("de");

describe("clipboardBlockedMessage", () => {
  it("says the link is selected and names both keys, whatever the platform (#527)", () => {
    expect(clipboardBlockedMessage(en)).toBe("Couldn’t copy. The link is selected: press ⌘C or Ctrl+C.");
  });

  it("says it in German, with the German keyboard's Strg", () => {
    expect(clipboardBlockedMessage(de)).toBe("Kopieren ging nicht. Der Link ist markiert: Drück ⌘C oder Strg+C.");
  });
});

describe("copyRefusedMessage", () => {
  it("asks to try again where nothing is selected (#527)", () => {
    expect(copyRefusedMessage(en)).toBe("Couldn’t copy the link. Try again.");
  });

  it("asks in German", () => {
    expect(copyRefusedMessage(de)).toBe("Der Link ließ sich nicht kopieren. Versuch’s nochmal.");
  });
});
