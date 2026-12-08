import { describe, expect, it } from "vitest";
import { signInOptions } from "./sign-in-options";

const CREDENTIALS = {
  DISCORD_CLIENT_ID: "discord-id",
  DISCORD_CLIENT_SECRET: "discord-secret",
  TWITCH_CLIENT_ID: "twitch-id",
  TWITCH_CLIENT_SECRET: "twitch-secret",
};

describe("signInOptions: linking accounts (#615)", () => {
  const { accountLinking } = signInOptions(CREDENTIALS).account;

  it("links an account, at sign-in by a verified email and from the Profile", () => {
    expect(accountLinking.enabled).toBe(true);
  });

  it("lets a signed-in Owner link an account whose email differs from their own", () => {
    expect(accountLinking.allowDifferentEmails).toBe(true);
  });

  it("trusts no provider: an email the provider has not verified links nothing", () => {
    expect(accountLinking).not.toHaveProperty("trustedProviders");
  });

  it("keeps the last account: unlinking every account stays refused", () => {
    expect(accountLinking).not.toHaveProperty("allowUnlinkingAll");
  });

  it("leaves the sign-in's own linking by email on", () => {
    expect(accountLinking).not.toHaveProperty("disableImplicitLinking");
  });
});

// The Display name an Owner chose stays (#613, spec #602 story 57): Better Auth writes a provider's name over the
// user's only with `updateUserInfoOnLink` (on a link) or a provider's `overrideUserInfoOnSignIn` (on a later sign-in),
// or through a provider's `mapProfileToUser`. None of them is set.
describe("the sign-in options leave a chosen Display name alone", () => {
  const options = signInOptions(CREDENTIALS);

  it("on a later sign-in, with either provider", () => {
    for (const provider of Object.values(options.socialProviders)) {
      expect(provider).not.toHaveProperty("overrideUserInfoOnSignIn");
      expect(provider).not.toHaveProperty("mapProfileToUser");
    }
  });

  it("on a link of the other provider", () => {
    expect(options.account.accountLinking).not.toHaveProperty("updateUserInfoOnLink");
  });
});

// Unlink is Better Auth's own (#615, spec #602 story 72), which refuses a session older than its `freshAge` (a day by
// default). With 0 it asks no fresh sign-in: of the endpoints that check one, the app uses only Unlink; it calls no
// `/list-sessions`, and `/delete-user` is off (Delete account is the app's own route, #616).
describe("the sign-in options let an Owner unlink whenever they signed in", () => {
  it("asks no fresh session", () => {
    expect(signInOptions(CREDENTIALS).session.freshAge).toBe(0);
  });
});
