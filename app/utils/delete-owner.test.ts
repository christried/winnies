import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { deleteOwnerBody } from "./delete-owner";

// The admin panel's confirm before deleting an Owner (#586) says how many Winnies go with them.
describe("the Delete Owner confirm's body", () => {
  it.each([
    [0, "They have no Winnies. This cannot be undone."],
    [1, "This also deletes their Winnie and its Challenges. This cannot be undone."],
    [3, "This also deletes their 3 Winnies and their Challenges. This cannot be undone."],
  ])("names %i Winnies in English", (count, body) => {
    expect(deleteOwnerBody(translatorFor("en"), count)).toBe(body);
  });

  it.each([
    [0, "Dieser Owner hat keine Winnies. Das lässt sich nicht rückgängig machen."],
    [1, "Damit wird auch die Winnie mit ihren Challenges gelöscht. Das lässt sich nicht rückgängig machen."],
    [3, "Damit werden auch die 3 Winnies mit ihren Challenges gelöscht. Das lässt sich nicht rückgängig machen."],
  ])("names %i Winnies in German", (count, body) => {
    expect(deleteOwnerBody(translatorFor("de"), count)).toBe(body);
  });
});
