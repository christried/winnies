import type { Translate } from "./translate";
import { describe, expect, it } from "vitest";
import {
  carriesLinkResult,
  linkedAccounts,
  linkedSinceLine,
  linkErrorPath,
  linkRefusal,
  mayUnlink,
  unlinkRefusal,
  withoutLinkResult,
} from "./linked-accounts";

const DISCORD = { id: "a1", providerId: "discord", createdAt: "2026-03-01T12:00:00.000Z" };
const TWITCH = { id: "b2", providerId: "twitch", createdAt: "2026-12-05T12:00:00.000Z" };

describe("linkedAccounts", () => {
  it("lists Discord and Twitch in the sign-in's order, each with its account and since when", () => {
    expect(linkedAccounts([TWITCH, DISCORD])).toEqual([
      {
        provider: "discord",
        account: { id: "a1", linkedSince: DISCORD.createdAt },
      },
      {
        provider: "twitch",
        account: { id: "b2", linkedSince: TWITCH.createdAt },
      },
    ]);
  });

  it("lists a provider the Owner has not linked without an account", () => {
    expect(linkedAccounts([TWITCH])).toEqual([
      { provider: "discord", account: null },
      {
        provider: "twitch",
        account: { id: "b2", linkedSince: TWITCH.createdAt },
      },
    ]);
    expect(linkedAccounts([]).map(entry => entry.account)).toEqual([null, null]);
  });

  it("leaves out an account that is neither's", () => {
    expect(linkedAccounts([
      { id: "c3", providerId: "credential", createdAt: DISCORD.createdAt },
    ]).map(entry => entry.account)).toEqual([null, null]);
  });

  it("of two accounts with one provider takes the one linked first", () => {
    const later = { id: "a9", providerId: "discord", createdAt: "2026-06-01T12:00:00.000Z" };
    expect(linkedAccounts([later, DISCORD])[0]!.account!.id).toBe("a1");
  });
});

describe("mayUnlink", () => {
  it("offers Unlink with both linked", () => {
    expect(mayUnlink(linkedAccounts([DISCORD, TWITCH]))).toBe(true);
  });

  it("offers none with one linked, or none", () => {
    expect(mayUnlink(linkedAccounts([DISCORD]))).toBe(false);
    expect(mayUnlink(linkedAccounts([TWITCH]))).toBe(false);
    expect(mayUnlink(linkedAccounts([]))).toBe(false);
  });
});

describe("linkedSinceLine", () => {
  const t = ((key: string, named?: Record<string, unknown>) => `${key}:${named?.date}`) as Translate;

  it("writes the day in the reader's language", () => {
    expect(linkedSinceLine(t, "en", TWITCH.createdAt, "UTC")).toBe("profile.accounts.linkedSince:05/12/26");
    expect(linkedSinceLine(t, "de", TWITCH.createdAt, "UTC")).toBe("profile.accounts.linkedSince:05.12.26");
  });

  it("writes the day of the reader's time zone", () => {
    expect(linkedSinceLine(t, "en", "2026-12-05T23:30:00.000Z", "Europe/Berlin")).toBe("profile.accounts.linkedSince:06/12/26");
  });
});

describe("a link's way back", () => {
  it("a failed link comes back to the Profile with its provider", () => {
    expect(linkErrorPath("twitch")).toBe("/profile?linking=twitch");
    expect(linkErrorPath("discord")).toBe("/profile?linking=discord");
  });

  it("reads another Owner's account as its own refusal", () => {
    expect(linkRefusal({ linking: "twitch", error: "account_already_linked_to_different_user" })).toEqual({
      provider: "twitch",
      reason: "other-owner",
    });
  });

  it("reads any other error as a failed link", () => {
    expect(linkRefusal({ linking: "discord", error: "unable_to_link_account" })).toEqual({
      provider: "discord",
      reason: "link-failed",
    });
    expect(linkRefusal({ linking: "discord", error: "state_mismatch" })?.reason).toBe("link-failed");
  });

  it("reads no refusal from a Cancel at the provider", () => {
    expect(linkRefusal({ linking: "twitch", error: "access_denied" })).toBeUndefined();
  });

  it("reads no refusal without an error or without a provider it knows", () => {
    expect(linkRefusal({})).toBeUndefined();
    expect(linkRefusal({ linking: "twitch" })).toBeUndefined();
    expect(linkRefusal({ linking: "twitch", error: "" })).toBeUndefined();
    expect(linkRefusal({ error: "unable_to_link_account" })).toBeUndefined();
    expect(linkRefusal({ linking: "google", error: "unable_to_link_account" })).toBeUndefined();
    expect(linkRefusal({
      linking: ["twitch"],
      error: ["a", "b"],
    })).toBeUndefined();
  });

  it("knows an address that still carries a link's result, and drops only that", () => {
    expect(carriesLinkResult({ linking: "twitch", error: "x" })).toBe(true);
    expect(carriesLinkResult({ linking: "twitch" })).toBe(true);
    expect(carriesLinkResult({ tab: "1" })).toBe(false);
    expect(withoutLinkResult({
      linking: "twitch",
      error: "x",
      error_description: "y",
      tab: "1",
    })).toEqual({ tab: "1" });
  });
});

describe("unlinkRefusal", () => {
  it("reads the server's refusal of the last account", () => {
    expect(unlinkRefusal("discord", "FAILED_TO_UNLINK_LAST_ACCOUNT")).toEqual({ provider: "discord", reason: "last-account" });
  });

  it("reads a sign-in that is too old", () => {
    expect(unlinkRefusal("twitch", "SESSION_NOT_FRESH")).toEqual({ provider: "twitch", reason: "sign-in-again" });
  });

  it("reads anything else as a failed unlink", () => {
    expect(unlinkRefusal("twitch", "ACCOUNT_NOT_FOUND").reason).toBe("unlink-failed");
    expect(unlinkRefusal("twitch", undefined).reason).toBe("unlink-failed");
    expect(unlinkRefusal("twitch", "toString").reason).toBe("unlink-failed");
  });
});
