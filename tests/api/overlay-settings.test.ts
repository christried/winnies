import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { overlayApiPath, shareApiPath, unusedShareCode } from "../support/share-address";
import { api } from "./api";
import { expectError, expectValidationError, NOT_SIGNED_IN, winnieWith } from "./helpers";

// An Owner's Overlay settings (spec #477, #688): one look for every Winnie they put on stream. An Owner-only read, a
// partial write of any of the fields and a reset; the Overlay's snapshot carries them, the Shared View's none.

const PATH = "/api/user/overlay-settings";

// Every field with its default (spec #807 stories 26–28): the run shows, with Variants, the Pinned marker and
// Winniebert; Losses, Faces and Players start off. No placement: the Overlay is always the corner card top left (#826).
const DEFAULTS = {
  showName: true,
  showTotal: true,
  showProgress: true,
  showTimers: true,
  showConditions: true,
  showCounters: true,
  showLosses: false,
  showFaces: false,
  showPinned: true,
  showPlayers: false,
  showWinniebert: true,
  won: "end",
  width: "normal",
  font: "mochiy",
  size: "m",
  perPage: 5,
  pageSeconds: 10,
  background: "light",
  opacity: 100,
  palette: "winnies",
  colour: null,
  motion: "full",
  confetti: true,
  look: "kawaii",
};

function read(owner: SignedInOwner | undefined): Promise<Response> {
  return api(PATH, { as: owner });
}

function write(owner: SignedInOwner | undefined, json: unknown): Promise<Response> {
  return api(PATH, { as: owner, method: "PATCH", json });
}

function reset(owner: SignedInOwner | undefined): Promise<Response> {
  return api(`${PATH}/reset`, { as: owner, method: "POST" });
}

/**
 * Reads an Owner's Overlay settings and checks the read worked.
 * @param owner the Owner
 * @returns every field
 */
async function settingsOf(owner: SignedInOwner): Promise<typeof DEFAULTS> {
  const response = await read(owner);
  expect(response.status).toBe(200);
  return response.json();
}

describe("reading the Overlay settings", () => {
  it("an Owner who never chose reads the defaults", async () => {
    const owner = await signInAsOwner();

    const response = await read(owner);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(DEFAULTS);
  });
});

describe("writing the Overlay settings", () => {
  it("a write changes only the fields it names and answers every field", async () => {
    const owner = await signInAsOwner();

    const response = await write(owner, { perPage: 3, pageSeconds: 30 });

    expect(response.status).toBe(200);
    const expected = { ...DEFAULTS, perPage: 3, pageSeconds: 30 };
    expect(await response.json()).toEqual(expected);
    expect(await settingsOf(owner)).toEqual(expected);
  });

  it("a later write keeps what the earlier one saved", async () => {
    const owner = await signInAsOwner();
    await write(owner, { perPage: 8 });

    await write(owner, { won: "hidden" });

    expect(await settingsOf(owner)).toEqual({ ...DEFAULTS, perPage: 8, won: "hidden" });
  });

  it("every field takes each of its keys and the ends of its range", async () => {
    const owner = await signInAsOwner();
    const everyField = {
      showName: false,
      showTotal: false,
      showProgress: false,
      showTimers: false,
      showConditions: false,
      showCounters: false,
      showLosses: true,
      showFaces: true,
      showPinned: false,
      showPlayers: true,
      showWinniebert: false,
      won: "hidden",
      width: "wide",
      font: "atkinson",
      size: "xl",
      perPage: 3,
      pageSeconds: 5,
      background: "transparent",
      opacity: 50,
      palette: "own",
      colour: "#7C3AED",
      motion: "calm",
      confetti: false,
      look: "minimal",
    };

    const response = await write(owner, everyField);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(everyField);
  });

  it.each([
    "inter",
    "poppins",
    "montserrat",
    "rubik",
    "outfit",
    "spacegrotesk",
  ])("saves the font %s and reads it back", async (font) => {
    const owner = await signInAsOwner();

    const response = await write(owner, { font });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...DEFAULTS, font });
    expect(await settingsOf(owner)).toEqual({ ...DEFAULTS, font });
  });

  // "Own" (#829, spec #807): a palette derived from the Streamer's colour, which another palette keeps for it.
  it("saves Own with its colour, in capitals, and keeps the colour through another palette", async () => {
    const owner = await signInAsOwner();

    const response = await write(owner, { palette: "own", colour: "#00d1e0" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...DEFAULTS, palette: "own", colour: "#00D1E0" });
    await write(owner, { palette: "sky" });
    expect(await settingsOf(owner)).toEqual({ ...DEFAULTS, palette: "sky", colour: "#00D1E0" });
    expect((await (await write(owner, { palette: "own" })).json()).colour).toBe("#00D1E0");
  });

  it("puts the Own palette's colour on the Overlay's snapshot", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await write(owner, { palette: "own", colour: "#7C3AED" });

    const body = await (await api(overlayApiPath(winnie))).json();

    expect(body.overlaySettings).toMatchObject({ palette: "own", colour: "#7C3AED" });
  });

  it("null takes the colour away", async () => {
    const owner = await signInAsOwner();
    await write(owner, { colour: "#7C3AED" });

    expect((await (await write(owner, { colour: null })).json()).colour).toBeNull();
  });

  it("knows no own accent any more", async () => {
    const owner = await signInAsOwner();

    await expectError(await write(owner, { accent: "#7C3AED" }), 422, "invalid");

    expect(await settingsOf(owner)).toEqual(DEFAULTS);
  });

  it.each([
    ["perPage", 2],
    ["perPage", 9],
    ["perPage", 4.5],
    ["perPage", "5"],
    ["pageSeconds", 4],
    ["pageSeconds", 31],
    ["opacity", 49],
    ["opacity", 101],
    ["won", "first"],
    ["width", "huge"],
    ["font", "comic-sans"],
    ["size", "xxl"],
    ["background", "neon"],
    ["palette", "rainbow"],
    ["colour", "pink"],
    ["colour", "#12345"],
    ["colour", "#7C3AED80"],
    ["motion", "wild"],
    ["showName", "yes"],
    ["confetti", null],
    ["look", "cute"],
    ["look", null],
  ])("refuses %s %j and changes nothing", async (field, value) => {
    const owner = await signInAsOwner();
    await write(owner, { perPage: 4 });

    await expectValidationError(await write(owner, { pageSeconds: 20, [field]: value }), field, "invalid");

    expect(await settingsOf(owner)).toEqual({ ...DEFAULTS, perPage: 4 });
  });

  it("saves a write that still carries a placement, and drops the placement", async () => {
    const owner = await signInAsOwner();

    const response = await write(owner, { perPage: 4, placement: "sidebar-left" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...DEFAULTS, perPage: 4 });
    expect(await settingsOf(owner)).not.toHaveProperty("placement");
  });

  it("refuses a field the settings do not have, and changes nothing", async () => {
    const owner = await signInAsOwner();

    const response = await write(owner, { perPage: 4, theme: "dark" });

    await expectError(response, 422, "invalid");
    expect(await settingsOf(owner)).toEqual(DEFAULTS);
  });

  it("refuses a write of nothing", async () => {
    const owner = await signInAsOwner();

    const response = await write(owner, {});

    expect(response.status).toBe(422);
    expect((await response.json()).data.formErrors).toContain("nothing-to-update");
  });
});

// The Overlay's own Look (spec #653 stories 39–52, #720): Minimal hides the Faces, Winniebert and the confetti on the
// Overlay, but never writes their switches, so Kawaii brings them back as they were.
describe("the Overlay's Look", () => {
  it("a write of the Look changes only the Look", async () => {
    const owner = await signInAsOwner();
    await write(owner, { palette: "sky" });

    const response = await write(owner, { look: "minimal" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...DEFAULTS, palette: "sky", look: "minimal" });
  });

  it("the Faces, Winniebert and confetti keep their values through Minimal and back", async () => {
    const owner = await signInAsOwner();
    await write(owner, { showFaces: false, showWinniebert: true, confetti: false });

    await write(owner, { look: "minimal" });
    const back = await write(owner, { look: "kawaii" });

    expect(await back.json()).toEqual({
      ...DEFAULTS,
      showFaces: false,
      showWinniebert: true,
      confetti: false,
    });
  });

  it("the Overlay's snapshot carries the Look", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await write(owner, { look: "minimal" });

    const body = await (await api(overlayApiPath(winnie))).json();

    expect(body.overlaySettings.look).toBe("minimal");
  });
});

describe("reset to default", () => {
  it("brings back every default", async () => {
    const owner = await signInAsOwner();
    await write(owner, {
      showFaces: true,
      showLosses: true,
      showWinniebert: false,
      perPage: 3,
      pageSeconds: 25,
      won: "hidden",
      palette: "own",
      colour: "#E0245E",
      look: "minimal",
    });

    const response = await reset(owner);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(DEFAULTS);
    expect(await settingsOf(owner)).toEqual(DEFAULTS);
  });
});

describe("only the Owner", () => {
  it("refuses a visitor who is signed out, every way", async () => {
    await expectError(await read(undefined), 401, NOT_SIGNED_IN);
    await expectError(await write(undefined, { perPage: 3 }), 401, NOT_SIGNED_IN);
    await expectError(await reset(undefined), 401, NOT_SIGNED_IN);
  });

  it("an Owner's settings are their own: another's write and reset never touch them", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    await write(owner, { perPage: 3 });

    await write(other, { perPage: 8, won: "hidden" });
    await reset(other);

    expect(await settingsOf(owner)).toEqual({ ...DEFAULTS, perPage: 3 });
  });

  it("an Owner with Overlay settings can still delete their account", async () => {
    const owner = await signInAsOwner();
    await write(owner, { perPage: 3 });

    const deleted = await api("/api/user", { as: owner, method: "DELETE" });

    expect(deleted.status).toBe(204);
  });
});

describe("the snapshots", () => {
  it("the Overlay's snapshot carries its Owner's settings beside the Shared View's snapshot", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await write(owner, { perPage: 3, won: "hidden" });

    const response = await api(overlayApiPath(winnie));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual([
      "language",
      "overlaySettings",
      "serverNow",
      "winnie",
    ]);
    expect(body.overlaySettings).toEqual({ ...DEFAULTS, perPage: 3, won: "hidden" });
    const shared = await (await api(shareApiPath(winnie))).json();
    expect(body.winnie).toEqual(shared.winnie);
    expect(body.language).toBe(shared.language);
  });

  it("an Owner who never chose puts the defaults on their Overlay", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);

    const body = await (await api(overlayApiPath(winnie))).json();

    expect(body.overlaySettings).toEqual(DEFAULTS);
  });

  it("the Shared View's snapshot carries none", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await write(owner, { perPage: 3 });

    const body = await (await api(shareApiPath(winnie))).json();

    expect(Object.keys(body).sort()).toEqual(["language", "serverNow", "winnie"]);
  });

  it("the Overlay's snapshot names no Owner", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await write(owner, { perPage: 3 });

    const text = await (await api(overlayApiPath(winnie))).text();

    expect(text).not.toContain(owner.user.id);
    expect(text).not.toContain(owner.user.email);
  });

  it("a change reaches the Overlay's next snapshot", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await api(overlayApiPath(winnie));

    await write(owner, { pageSeconds: 5 });

    expect((await (await api(overlayApiPath(winnie))).json()).overlaySettings.pageSeconds).toBe(5);
  });

  it("the Overlay of a Share Link that leads to no Winnie is not found", async () => {
    await expectError(await api(overlayApiPath({
      shareCode: unusedShareCode(),
    })), 404, "winnie-not-found");
  });
});
