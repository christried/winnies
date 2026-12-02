import { describe, expect, it } from "vitest";
import { decidePreference, motionIsReduced } from "./preference";

describe("decidePreference", () => {
  it("signed in, the account decides, whatever the cookies say", () => {
    expect(decidePreference(
      { theme: "dark", reduceMotion: true },
      { theme: "light", reduceMotion: false },
    )).toEqual({ theme: "dark", reduceMotion: true });

    expect(decidePreference(
      { theme: "system", reduceMotion: false },
      { theme: "dark", reduceMotion: "true" },
    )).toEqual({ theme: "system", reduceMotion: false });
  });

  it("signed in with nothing chosen yet, it is the default and still not the cookies", () => {
    expect(decidePreference({}, { theme: "dark", reduceMotion: true }))
      .toEqual({ theme: "system", reduceMotion: false });
  });

  it("signed out, the cookies decide", () => {
    expect(decidePreference(null, { theme: "dark", reduceMotion: true }))
      .toEqual({ theme: "dark", reduceMotion: true });
    // `useCookie` hands a boolean over as a boolean, a raw header as a string
    expect(decidePreference(null, { theme: "light", reduceMotion: "true" }))
      .toEqual({ theme: "light", reduceMotion: true });
  });

  it("signed out with no cookie, it is Match system with motion on", () => {
    expect(decidePreference(null, { theme: undefined, reduceMotion: undefined }))
      .toEqual({ theme: "system", reduceMotion: false });
  });

  it("signed out, a cookie nobody can read counts as absent, each on its own", () => {
    expect(decidePreference(null, { theme: "purple", reduceMotion: true }))
      .toEqual({ theme: "system", reduceMotion: true });
    expect(decidePreference(null, { theme: "dark", reduceMotion: "banana" }))
      .toEqual({ theme: "dark", reduceMotion: false });
  });
});

describe("motionIsReduced", () => {
  it("the device asking for reduced motion reduces it, whatever the Preference says", () => {
    expect(motionIsReduced(false, true)).toBe(true);
    expect(motionIsReduced(true, true)).toBe(true);
  });

  it("the Preference reduces it on a device that does not ask", () => {
    expect(motionIsReduced(true, false)).toBe(true);
  });

  it("neither asking leaves motion on", () => {
    expect(motionIsReduced(false, false)).toBe(false);
  });
});
