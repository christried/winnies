import { describe, expect, it } from "vitest";
import { signInOptions } from "./sign-in-options";

const CREDENTIALS = {
  DISCORD_CLIENT_ID: "discord-id",
  DISCORD_CLIENT_SECRET: "discord-secret",
  TWITCH_CLIENT_ID: "twitch-id",
  TWITCH_CLIENT_SECRET: "twitch-secret",
};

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
