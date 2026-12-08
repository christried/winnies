import { describe, expect, it } from "vitest";
import { MAX_AVATAR_FILE_BYTES } from "../../shared/constants";
import { translatorFor } from "../../tests/support/translator";
import { avatarChoiceMessage, avatarCrop, avatarFileRefusal, shownAvatar, uploadedAvatarPath } from "./avatar";

const HASH = "0f".repeat(32);
const SIGN_IN_PICTURE = "https://cdn.example/kitty.png";

describe("shownAvatar", () => {
  it("is the sign-in picture for an Owner who never chose", () => {
    expect(shownAvatar({ name: "kitty", image: SIGN_IN_PICTURE })).toEqual({ picture: SIGN_IN_PICTURE });
    expect(shownAvatar({
      name: "kitty",
      image: SIGN_IN_PICTURE,
      avatar: "sign-in",
      avatarHash: null,
    })).toEqual({ picture: SIGN_IN_PICTURE });
  });

  it("is the initial when the sign-in brought no picture", () => {
    expect(shownAvatar({ name: "kitty", image: null, avatar: "sign-in" })).toEqual({ initial: "K" });
  });

  it("is the upload, at the address that carries its hash, for an Owner who chose it", () => {
    expect(shownAvatar({
      name: "kitty",
      image: SIGN_IN_PICTURE,
      avatar: "upload",
      avatarHash: HASH,
    })).toEqual({ picture: `/api/user/avatar/${HASH}` });
    expect(uploadedAvatarPath(HASH)).toBe(`/api/user/avatar/${HASH}`);
  });

  it("keeps the sign-in picture for an Owner who has an upload but chose the sign-in picture", () => {
    expect(shownAvatar({
      name: "kitty",
      image: SIGN_IN_PICTURE,
      avatar: "sign-in",
      avatarHash: HASH,
    })).toEqual({ picture: SIGN_IN_PICTURE });
  });

  it("is the initial for an Owner who chose it, whatever pictures there are", () => {
    expect(shownAvatar({
      name: "kitty",
      image: SIGN_IN_PICTURE,
      avatar: "initial",
      avatarHash: HASH,
    })).toEqual({ initial: "K" });
  });

  it("falls back to the sign-in picture, then the initial, when the chosen upload is gone", () => {
    expect(shownAvatar({
      name: "kitty",
      image: SIGN_IN_PICTURE,
      avatar: "upload",
      avatarHash: null,
    })).toEqual({ picture: SIGN_IN_PICTURE });
    expect(shownAvatar({
      name: "kitty",
      image: null,
      avatar: "upload",
      avatarHash: null,
    })).toEqual({ initial: "K" });
  });
});

describe("avatarFileRefusal", () => {
  it.each([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ])("takes a %s of 5 MB", (type) => {
    expect(avatarFileRefusal({ type, size: MAX_AVATAR_FILE_BYTES })).toBeNull();
  });

  it("refuses a file one byte over 5 MB as too big", () => {
    expect(avatarFileRefusal({ type: "image/png", size: MAX_AVATAR_FILE_BYTES + 1 })).toBe("too-big");
  });

  it.each([
    "image/svg+xml",
    "image/avif",
    "application/pdf",
    "text/plain",
    "",
  ])("refuses the type %j", (type) => {
    expect(avatarFileRefusal({ type, size: 10 })).toBe("wrong-type");
  });

  it("names the type first for a file that is both", () => {
    expect(avatarFileRefusal({ type: "video/mp4", size: MAX_AVATAR_FILE_BYTES + 1 })).toBe("wrong-type");
  });
});

describe("avatarCrop", () => {
  it("cuts a wide picture to its centred square and shrinks it to 512", () => {
    expect(avatarCrop(4000, 3000)).toEqual({
      left: 500,
      top: 0,
      side: 3000,
      size: 512,
    });
  });

  it("cuts a tall picture to its centred square", () => {
    expect(avatarCrop(600, 1000)).toEqual({
      left: 0,
      top: 200,
      side: 600,
      size: 512,
    });
  });

  it("never makes a small picture bigger", () => {
    expect(avatarCrop(200, 120)).toEqual({
      left: 40,
      top: 0,
      side: 120,
      size: 120,
    });
  });
});

// Choosing an Avatar is announced as Save picture and Remove picture are (spec #602 story 80): a toast says what the
// account menu shows now.
describe("avatarChoiceMessage", () => {
  it("says which Avatar the Owner chose", () => {
    const t = translatorFor("en");
    expect(avatarChoiceMessage("sign-in", t)).toBe("Your sign-in picture is your Avatar now.");
    expect(avatarChoiceMessage("initial", t)).toBe("Your initial is your Avatar now.");
    expect(avatarChoiceMessage("upload", t)).toBe("Your uploaded picture is your Avatar now.");
  });

  it("speaks German", () => {
    const t = translatorFor("de");
    expect(avatarChoiceMessage("sign-in", t)).toBe("Dein Anmeldebild ist jetzt dein Avatar.");
    expect(avatarChoiceMessage("initial", t)).toBe("Deine Initiale ist jetzt dein Avatar.");
    expect(avatarChoiceMessage("upload", t)).toBe("Dein hochgeladenes Bild ist jetzt dein Avatar.");
  });
});
