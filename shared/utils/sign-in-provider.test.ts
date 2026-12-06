import { describe, expect, it } from "vitest";
import { signInProvider } from "./sign-in-provider";

describe("signInProvider", () => {
  it("reads the two providers", () => {
    expect(signInProvider("discord")).toBe("discord");
    expect(signInProvider("twitch")).toBe("twitch");
  });

  it("reads nothing else", () => {
    expect(signInProvider("google")).toBeUndefined();
    expect(signInProvider("Twitch")).toBeUndefined();
    expect(signInProvider(null)).toBeUndefined();
    expect(signInProvider(undefined)).toBeUndefined();
    expect(signInProvider(["twitch"])).toBeUndefined();
  });
});
