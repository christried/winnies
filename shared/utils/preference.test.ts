import { describe, expect, it } from "vitest";
import { decidePreference, motionIsReduced } from "./preference";

describe("decidePreference", () => {
  it("signed in, the account decides, whatever the cookies say", () => {
    expect(decidePreference(
      { theme: "dark", reduceMotion: true },
      { theme: "light", reduceMotion: false, language: undefined },
    )).toMatchObject({ theme: "dark", reduceMotion: true });

    expect(decidePreference(
      { theme: "system", reduceMotion: false },
      { theme: "dark", reduceMotion: "true", language: undefined },
    )).toMatchObject({ theme: "system", reduceMotion: false });
  });

  it("signed in with nothing chosen yet, it is the default and still not the cookies", () => {
    expect(decidePreference({}, { theme: "dark", reduceMotion: true, language: undefined }))
      .toMatchObject({ theme: "system", reduceMotion: false });
  });

  it("signed out, the cookies decide", () => {
    expect(decidePreference(null, { theme: "dark", reduceMotion: true, language: undefined }))
      .toMatchObject({ theme: "dark", reduceMotion: true });
    // `useCookie` hands a boolean over as a boolean, a raw header as a string
    expect(decidePreference(null, { theme: "light", reduceMotion: "true", language: undefined }))
      .toMatchObject({ theme: "light", reduceMotion: true });
  });

  it("signed out with no cookie, it is Match system with motion on", () => {
    expect(decidePreference(null, { theme: undefined, reduceMotion: undefined, language: undefined }))
      .toMatchObject({ theme: "system", reduceMotion: false });
  });

  it("signed out, a cookie nobody can read counts as absent, each on its own", () => {
    expect(decidePreference(null, { theme: "purple", reduceMotion: true, language: undefined }))
      .toMatchObject({ theme: "system", reduceMotion: true });
    expect(decidePreference(null, { theme: "dark", reduceMotion: "banana", language: undefined }))
      .toMatchObject({ theme: "dark", reduceMotion: false });
  });
});

describe("decidePreference: the language", () => {
  const noCookies = { theme: undefined, reduceMotion: undefined, language: undefined };

  it("signed in, the account's language decides and the cookie is never read", () => {
    expect(decidePreference({ language: "de" }, { ...noCookies, language: "en" }).language).toBe("de");
    expect(decidePreference({ language: "en" }, { ...noCookies, language: "de" }).language).toBe("en");
  });

  it("signed in without a choice, it is not chosen, whatever the cookie says", () => {
    expect(decidePreference({}, { ...noCookies, language: "de" }).language).toBeNull();
    expect(decidePreference({ language: null }, { ...noCookies, language: "de" }).language).toBeNull();
  });

  it("signed out, the cookie decides", () => {
    expect(decidePreference(null, { ...noCookies, language: "de" }).language).toBe("de");
    expect(decidePreference(null, { ...noCookies, language: "en" }).language).toBe("en");
  });

  it("signed out with no cookie, or one nobody can read, it is not chosen", () => {
    expect(decidePreference(null, noCookies).language).toBeNull();
    expect(decidePreference(null, { ...noCookies, language: "klingon" }).language).toBeNull();
    expect(decidePreference(null, { ...noCookies, language: true }).language).toBeNull();
  });

  it("an unreadable language cookie leaves the other two as they are", () => {
    expect(decidePreference(null, { theme: "dark", reduceMotion: true, language: "klingon" }))
      .toEqual({ theme: "dark", reduceMotion: true, language: null });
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
