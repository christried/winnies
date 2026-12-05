import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { deleteChallengeBody, deleteCompletes, focusAfterDelete } from "./delete-challenge";

const en = translatorFor("en");
const de = translatorFor("de");

const open = (id: string, status: "todo" | "active" = "todo") => ({ id, status });
const won = (id: string) => ({ id, status: "won" as const });

// "Delete and complete" shows exactly when the delete would complete the Winnie (#177, #182, #423): the Challenge is the
// last Open one and a Won one remains.
describe("deleteCompletes", () => {
  it("completes when the last Open Challenge goes and a Won one remains", () => {
    expect(deleteCompletes("b", [
      won("a"),
      open("b"),
      won("c"),
    ])).toBe(true);
  });

  it("does not complete while another Challenge is still Open", () => {
    expect(deleteCompletes("b", [
      open("a", "active"),
      open("b"),
      won("c"),
    ])).toBe(false);
  });

  it("does not complete when the Winnie's only Challenge goes", () => {
    expect(deleteCompletes("a", [
      open("a"),
    ])).toBe(false);
  });

  it("does not complete when no Won Challenge remains", () => {
    expect(deleteCompletes("a", [
      open("a"),
      open("b"),
    ])).toBe(false);
  });

  it("does not complete again when a Won Challenge of a Complete Winnie goes", () => {
    expect(deleteCompletes("a", [
      won("a"),
      won("b"),
    ])).toBe(false);
  });

  it("does not complete when the deleted Challenge is not in the list", () => {
    expect(deleteCompletes("x", [
      won("a"),
    ])).toBe(false);
  });
});

// The body says what goes with the Challenge (#187): the Counter only when there is one, and in the variant that the
// Winnie becomes Complete.
describe("deleteChallengeBody", () => {
  it("names the timer and the Counter of a Challenge with a Counter", () => {
    expect(deleteChallengeBody(en, true)).toBe("Its timer and Counter go with it. This cannot be undone.");
  });

  it("leaves the Counter out of a Challenge without one", () => {
    expect(deleteChallengeBody(en, false)).toBe("Its timer goes with it. This cannot be undone.");
  });

  it("says that the Winnie becomes Complete and the Total Timer stops in the variant", () => {
    expect(deleteChallengeBody(en, true, "Kitty vs. the world")).toBe(
      "It’s the last Challenge left to win, so Kitty vs. the world becomes Complete and the Total Timer stops. "
      + "Its timer and Counter go with it. This cannot be undone.",
    );
  });

  it("says each in German", () => {
    expect(deleteChallengeBody(de, false)).toBe("Ihr Timer verschwindet mit. Das lässt sich nicht rückgängig machen.");
    expect(deleteChallengeBody(de, true)).toBe("Timer und Zähler verschwinden mit. Das lässt sich nicht rückgängig machen.");
    expect(deleteChallengeBody(de, true, "Kitty vs. the world")).toBe(
      "Das ist die letzte offene Challenge, also wird Kitty vs. the world komplett und der Gesamt-Timer stoppt. "
      + "Timer und Zähler verschwinden mit. Das lässt sich nicht rückgängig machen.",
    );
  });

  it("leaves the Counter out of the variant without one", () => {
    expect(deleteChallengeBody(en, false, "Kitty vs. the world")).toBe(
      "It’s the last Challenge left to win, so Kitty vs. the world becomes Complete and the Total Timer stops. "
      + "Its timer goes with it. This cannot be undone.",
    );
  });
});

// After a delete the focus goes to the next row's menu button, else the previous row's, else the add row (#186, #423).
describe("focusAfterDelete", () => {
  it("picks the next row", () => {
    expect(focusAfterDelete("b", ["a", "b", "c"])).toBe("c");
  });

  it("picks the previous row when the last row goes", () => {
    expect(focusAfterDelete("c", ["a", "b", "c"])).toBe("b");
  });

  it("picks no row when the only row goes", () => {
    expect(focusAfterDelete("a", ["a"])).toBeNull();
  });
});
