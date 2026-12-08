import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { ACCOUNT_DELETED_PATH, deleteAccountBody, isAccountDeletedReturn } from "./delete-account";

// Delete account on the Profile (#616, spec #602 stories 74 and 75): the confirm names how many Winnies go and that their
// Share Links and Overlays show Gone, and the Landing says the account is deleted once, after the reload.
describe("the Delete account confirm's body", () => {
  it.each([
    [0, "You have no Winnies, so only your account goes. This cannot be undone."],
    [1, "This also deletes your Winnie and its Challenges. Its Share Link and Overlay, in OBS too, show that it’s gone from then on. This cannot be undone."],
    [3, "This also deletes your 3 Winnies and their Challenges. Their Share Links and Overlays, in OBS too, show that they’re gone from then on. This cannot be undone."],
  ])("names %i Winnies in English", (count, body) => {
    expect(deleteAccountBody(translatorFor("en"), count)).toBe(body);
  });

  it.each([
    [0, "Du hast keine Winnies, also geht nur dein Konto. Das lässt sich nicht rückgängig machen."],
    [1, "Damit wird auch deine Winnie mit ihren Challenges gelöscht. Ihr Share Link und ihr Overlay, auch in OBS, zeigen ab dann, dass es sie nicht mehr gibt. Das lässt sich nicht rückgängig machen."],
    [3, "Damit werden auch deine 3 Winnies mit ihren Challenges gelöscht. Ihre Share Links und Overlays, auch in OBS, zeigen ab dann, dass es sie nicht mehr gibt. Das lässt sich nicht rückgängig machen."],
  ])("names %i Winnies in German", (count, body) => {
    expect(deleteAccountBody(translatorFor("de"), count)).toBe(body);
  });
});

describe("the Landing after a deleted account", () => {
  it("is the Landing's address with the mark the toast is read from", () => {
    const address = new URL(ACCOUNT_DELETED_PATH, "https://winnies.test");

    expect(address.pathname).toBe("/");
    expect(isAccountDeletedReturn(address.pathname, Object.fromEntries(address.searchParams))).toBe(true);
  });

  it.each([
    ["/", {}],
    [
      "/",
      { account: "other" },
    ],
    [
      "/profile",
      { account: "deleted" },
    ],
    [
      "/",
      {
        account: ["deleted"],
      },
    ],
  ])("is not %s with %o", (path, query) => {
    expect(isAccountDeletedReturn(path, query)).toBe(false);
  });
});
