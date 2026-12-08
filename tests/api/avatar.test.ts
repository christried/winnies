import type { SignedInOwner } from "../support/owner";
import type { PictureFile } from "../support/pictures";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { avatar, user } from "../../server/db/schema";
import { MAX_AVATAR_UPLOAD_BYTES } from "../../shared/constants";
import { ageCreations, holdCreations } from "../support/creations";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { jpegWithLocation, plainPicture, readPicture, stripes, twoFrameGif } from "../support/pictures";
import { api } from "./api";
import { afterResponse, expectError, expectValidationError, NOT_SIGNED_IN } from "./helpers";

// An Owner's Avatar (#614, spec #602 stories 59 to 67): the upload and what is kept of it, its refusals, the choice,
// Remove picture, and who may load the uploaded picture.

interface AvatarState {
  avatar: string;
  avatarHash: string | null;
}

const upload = (owner: SignedInOwner | undefined, file: PictureFile) => api("/api/user/avatar", { as: owner, method: "PUT", file });
function choose(owner: SignedInOwner | undefined, choice: unknown) {
  return api("/api/user/avatar-choice", {
    as: owner,
    method: "PUT",
    json: { avatar: choice },
  });
}
const remove = (owner: SignedInOwner | undefined) => api("/api/user/avatar", { as: owner, method: "DELETE" });
const load = (owner: SignedInOwner | undefined, hash: string) => api(`/api/user/avatar/${hash}`, { as: owner });

/** What the session's user carries of the Avatar, read from the database and not from a cached cookie. */
async function sessionAvatar(owner: SignedInOwner): Promise<AvatarState> {
  const { user } = await (await api("/api/auth/get-session", { as: owner })).json();
  return { avatar: user.avatar, avatarHash: user.avatarHash };
}

/** Uploads a picture, checks that it was taken, and answers what the upload answered. */
async function uploaded(owner: SignedInOwner, file: PictureFile): Promise<{ avatar: string; avatarHash: string }> {
  const response = await upload(owner, file);
  expect(response.status).toBe(200);
  return response.json();
}

/** The Owner's uploaded picture as the route serves it. */
async function served(owner: SignedInOwner, hash: string) {
  const response = await load(owner, hash);
  expect(response.status).toBe(200);
  return { response, picture: await readPicture(new Uint8Array(await response.arrayBuffer())) };
}

describe("an Owner's Avatar", () => {
  it("is the sign-in picture for a new Owner, with no upload", async () => {
    const owner = await signInAsOwner();

    expect(await sessionAvatar(owner)).toEqual({ avatar: "sign-in", avatarHash: null });
  });

  describe("uploading", () => {
    it("stores a 256 × 256 WebP without metadata: a JPEG with a location goes in, and none comes out", async () => {
      const owner = await signInAsOwner();
      const photo = await jpegWithLocation();
      // The file that goes in does say where it was taken.
      expect((await readPicture(photo.bytes)).metadata).toBe(true);

      const saved = await uploaded(owner, photo);

      expect(saved.avatar).toBe("upload");
      expect(saved.avatarHash).toMatch(/^[0-9a-f]{64}$/);
      const { response, picture } = await served(owner, saved.avatarHash);
      expect(response.headers.get("content-type")).toBe("image/webp");
      expect(picture).toMatchObject({
        format: "webp",
        width: 256,
        height: 256,
        metadata: false,
        middle: "green",
      });
    });

    it("makes the upload the Owner's choice, which the session's user carries with its hash", async () => {
      const owner = await signInAsOwner();

      const saved = await uploaded(owner, await plainPicture("png"));

      expect(await sessionAvatar(owner)).toEqual(saved);
    });

    it("a browser holding a cached session reads the new Avatar right after the upload", async () => {
      const owner = await signInAsOwner();
      let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));
      expect(browser.headers.get("cookie")).not.toBe(owner.headers.get("cookie"));

      const response = await upload(browser, await plainPicture("png"));
      browser = afterResponse(browser, response);

      const { user } = await (await api("/api/auth/get-session", { as: browser })).json();
      expect({ avatar: user.avatar, avatarHash: user.avatarHash }).toEqual(await response.json());
    });

    it.each(["png", "webp", "gif"] as const)("takes a %s", async (format) => {
      const owner = await signInAsOwner();

      const saved = await uploaded(owner, await plainPicture(format, "blue"));

      expect((await served(owner, saved.avatarHash)).picture).toMatchObject({
        format: "webp",
        width: 256,
        height: 256,
        middle: "blue",
      });
    });

    it("keeps the first frame of an animated GIF", async () => {
      const owner = await signInAsOwner();

      const saved = await uploaded(owner, await twoFrameGif());

      expect((await served(owner, saved.avatarHash)).picture).toMatchObject({ frames: 1, middle: "red" });
    });

    it("cuts a wide picture to its centred square", async () => {
      const owner = await signInAsOwner();

      const saved = await uploaded(owner, await stripes());

      expect((await served(owner, saved.avatarHash)).picture).toMatchObject({
        width: 256,
        height: 256,
        left: "green",
        middle: "green",
        right: "green",
      });
    });

    it("replaces the picture before it: one upload per Owner, at a new address", async () => {
      const owner = await signInAsOwner();
      const first = await uploaded(owner, await plainPicture("png", "red"));

      const second = await uploaded(owner, await plainPicture("png", "blue"));

      expect(second.avatarHash).not.toBe(first.avatarHash);
      expect((await served(owner, second.avatarHash)).picture.middle).toBe("blue");
      await expectError(await load(owner, first.avatarHash), 404, "avatar-not-found");
    });

    it("refuses a picture of another type", async () => {
      const owner = await signInAsOwner();

      for (const format of ["tiff", "avif"] as const)
        await expectError(await upload(owner, await plainPicture(format)), 415, "avatar-not-a-picture");
      const svg = new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="red"/></svg>`);
      await expectError(await upload(owner, { bytes: svg, type: "image/svg+xml" }), 415, "avatar-not-a-picture");

      expect(await sessionAvatar(owner)).toEqual({ avatar: "sign-in", avatarHash: null });
    });

    it("refuses what is no picture, whatever type it says it is", async () => {
      const owner = await signInAsOwner();

      await expectError(await upload(owner, {
        bytes: new TextEncoder().encode("not a picture"),
        type: "image/png",
      }), 415, "avatar-not-a-picture");
      await expectError(await upload(owner, {
        bytes: new Uint8Array(0),
        type: "image/png",
      }), 415, "avatar-not-a-picture");
    });

    it("takes a picture by what it is, not by the type it is sent under", async () => {
      const owner = await signInAsOwner();
      const png = await plainPicture("png");

      const saved = await uploaded(owner, { bytes: png.bytes, type: "application/octet-stream" });

      expect((await served(owner, saved.avatarHash)).picture.format).toBe("webp");
    });

    it("refuses anything over 1 MB and keeps the picture before it", async () => {
      const owner = await signInAsOwner();
      const before = await uploaded(owner, await plainPicture("png"));
      // A real PNG, padded past the limit after its end: what counts is the size of what was sent.
      const png = await plainPicture("png", "red");
      const tooBig = new Uint8Array(MAX_AVATAR_UPLOAD_BYTES + 1);
      tooBig.set(png.bytes);

      await expectError(await upload(owner, { bytes: tooBig, type: "image/png" }), 413, "avatar-too-large");

      expect(await sessionAvatar(owner)).toEqual(before);
      expect((await served(owner, before.avatarHash)).picture.middle).toBe("green");
    });

    it("takes a picture of exactly 1 MB", async () => {
      const owner = await signInAsOwner();
      const png = await plainPicture("png");
      const atLimit = new Uint8Array(MAX_AVATAR_UPLOAD_BYTES);
      atLimit.set(png.bytes);

      expect((await upload(owner, { bytes: atLimit, type: "image/png" })).status).toBe(200);
    });

    it("refuses someone signed out", async () => {
      await expectError(await upload(undefined, await plainPicture("png")), 401, NOT_SIGNED_IN);
    });
  });

  describe("the choice", () => {
    it("an Owner with an upload chooses the initial, the sign-in picture, and the upload again; the upload stays", async () => {
      const owner = await signInAsOwner();
      const { avatarHash } = await uploaded(owner, await plainPicture("png"));

      for (const choice of ["initial", "sign-in", "upload"] as const) {
        const response = await choose(owner, choice);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ avatar: choice, avatarHash });
        expect(await sessionAvatar(owner)).toEqual({ avatar: choice, avatarHash });
        expect((await load(owner, avatarHash)).status).toBe(200);
      }
    });

    it("an Owner without an upload chooses the initial and the sign-in picture", async () => {
      const owner = await signInAsOwner();

      expect(await (await choose(owner, "initial")).json()).toEqual({ avatar: "initial", avatarHash: null });
      expect(await (await choose(owner, "sign-in")).json()).toEqual({ avatar: "sign-in", avatarHash: null });
    });

    it("refuses the upload for an Owner who has none", async () => {
      const owner = await signInAsOwner();

      await expectError(await choose(owner, "upload"), 409, "no-avatar-upload");

      expect(await sessionAvatar(owner)).toEqual({ avatar: "sign-in", avatarHash: null });
    });

    it("refuses a choice there is none of", async () => {
      const owner = await signInAsOwner();

      await expectValidationError(await choose(owner, "winniebert"), "avatar", "invalid");
      await expectValidationError(await choose(owner, undefined), "avatar", "invalid");
    });

    it("a browser holding a cached session reads the choice right after making it", async () => {
      const owner = await signInAsOwner();
      let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));

      browser = afterResponse(browser, await choose(browser, "initial"));

      const { user } = await (await api("/api/auth/get-session", { as: browser })).json();
      expect(user.avatar).toBe("initial");
    });

    it("refuses someone signed out", async () => {
      await expectError(await choose(undefined, "initial"), 401, NOT_SIGNED_IN);
    });
  });

  describe("remove picture", () => {
    it("deletes the upload and brings back the sign-in picture", async () => {
      const owner = await signInAsOwner();
      const { avatarHash } = await uploaded(owner, await plainPicture("png"));

      const response = await remove(owner);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ avatar: "sign-in", avatarHash: null });
      expect(await sessionAvatar(owner)).toEqual({ avatar: "sign-in", avatarHash: null });
      await expectError(await load(owner, avatarHash), 404, "avatar-not-found");
    });

    it("brings back the sign-in picture for an Owner who had chosen the initial too", async () => {
      const owner = await signInAsOwner();
      await uploaded(owner, await plainPicture("png"));
      await choose(owner, "initial");

      expect(await (await remove(owner)).json()).toEqual({ avatar: "sign-in", avatarHash: null });
    });

    it("answers the sign-in picture for an Owner without an upload too", async () => {
      const owner = await signInAsOwner();

      const response = await remove(owner);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ avatar: "sign-in", avatarHash: null });
    });

    it("refuses someone signed out", async () => {
      await expectError(await remove(undefined), 401, NOT_SIGNED_IN);
    });
  });

  describe("loading the uploaded picture", () => {
    it("serves the Owner their own picture, for their browser alone to keep", async () => {
      const owner = await signInAsOwner();
      const { avatarHash } = await uploaded(owner, await plainPicture("png"));

      const { response } = await served(owner, avatarHash);

      expect(response.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    });

    it("gives another Owner nothing, with or without a picture of their own", async () => {
      const owner = await signInAsOwner();
      const { avatarHash } = await uploaded(owner, await plainPicture("png", "red"));
      const stranger = await signInAsOwner("Stranger");
      const other = await signInAsOwner("Other uploader");
      await uploaded(other, await plainPicture("png", "blue"));

      await expectError(await load(stranger, avatarHash), 404, "avatar-not-found");
      await expectError(await load(other, avatarHash), 404, "avatar-not-found");
    });

    it("gives someone signed out nothing", async () => {
      const owner = await signInAsOwner();
      const { avatarHash } = await uploaded(owner, await plainPicture("png"));

      await expectError(await load(undefined, avatarHash), 401, NOT_SIGNED_IN);
    });

    it("gives the Owner nothing under an address that is not their picture's", async () => {
      const owner = await signInAsOwner();
      await uploaded(owner, await plainPicture("png"));

      await expectError(await load(owner, "0".repeat(64)), 404, "avatar-not-found");
    });
  });

  describe("the Avatar Quota", () => {
    const DAY_MS = 24 * 3_600_000;
    // The server reads the time from Postgres, on this machine; a little room for the two clocks
    const CLOCK_SLACK_MS = 5_000;

    /** Uploads three pictures, each taken, and answers when the first one went out. */
    async function uploadThree(owner: SignedInOwner): Promise<number> {
      const before = Date.now();
      for (const color of ["red", "green", "blue"] as const)
        await uploaded(owner, await plainPicture("png", color));
      return before;
    }

    it("takes 3 uploads in 24 hours and refuses the 4th with its code, and when the oldest turns 24 hours old", async () => {
      const owner = await signInAsOwner();
      const before = await uploadThree(owner);
      const after = Date.now();
      const kept = await sessionAvatar(owner);

      const refused = await upload(owner, await plainPicture("png", "blue"));

      const { data } = await expectError(refused, 429, "avatar-quota") as { data: { retryAt: string } };
      expect(data).toMatchObject({ limit: 3, left: 0, asked: 1 });
      const retryAt = Date.parse(data.retryAt);
      expect(retryAt).toBeGreaterThanOrEqual(before + DAY_MS - CLOCK_SLACK_MS);
      expect(retryAt).toBeLessThanOrEqual(after + DAY_MS + CLOCK_SLACK_MS);
      // The refused upload changed nothing
      expect(await sessionAvatar(owner)).toEqual(kept);
    });

    it("an upload that turned 24 hours old is counted no more", async () => {
      const owner = await signInAsOwner();
      await uploadThree(owner);

      await ageCreations(owner, "avatar", 24, 1);

      await uploaded(owner, await plainPicture("png"));
    });

    it("a removed upload still counts", async () => {
      const owner = await signInAsOwner();
      await uploadThree(owner);
      expect((await remove(owner)).status).toBe(200);

      await expectError(await upload(owner, await plainPicture("png")), 429, "avatar-quota");
    });

    it("removing the picture and choosing the sign-in picture count nothing", async () => {
      const owner = await signInAsOwner();
      await uploaded(owner, await plainPicture("png", "red"));
      for (let i = 0; i < 3; i++) {
        expect((await choose(owner, "sign-in")).status).toBe(200);
        expect((await choose(owner, "upload")).status).toBe(200);
      }
      expect((await remove(owner)).status).toBe(200);
      expect((await remove(owner)).status).toBe(200);

      await uploaded(owner, await plainPicture("png", "green"));
      await uploaded(owner, await plainPicture("png", "blue"));
    });

    it("a refused picture counts nothing", async () => {
      const owner = await signInAsOwner();
      for (let i = 0; i < 3; i++)
        await expectError(await upload(owner, await plainPicture("tiff")), 415, "avatar-not-a-picture");

      await uploadThree(owner);
    });

    it("gives an Admin no exception", async () => {
      const admin = await signInAsAdmin();
      await uploadThree(admin);

      await expectError(await upload(admin, await plainPicture("png")), 429, "avatar-quota");
    });

    it("lets only one of two racing uploads take the last place", async () => {
      const owner = await signInAsOwner();
      await uploaded(owner, await plainPicture("png", "red"));
      await uploaded(owner, await plainPicture("png", "green"));
      const hold = await holdCreations(owner);

      const racing = [
        upload(owner, await plainPicture("png", "blue")),
        upload(owner, await plainPicture("png", "red")),
      ];
      await hold.waiting();
      await hold.release();
      const statuses = (await Promise.all(racing)).map(response => response.status).sort();

      expect(statuses).toEqual([200, 429]);
    });
  });

  it("goes with its Owner: deleting the user deletes the uploaded picture", async () => {
    const owner = await signInAsOwner();
    await uploaded(owner, await plainPicture("png"));
    const { db, pool } = createTestDb();
    try {
      expect(await db.select({ userId: avatar.userId }).from(avatar).where(eq(avatar.userId, owner.user.id))).toHaveLength(1);

      await db.delete(user).where(eq(user.id, owner.user.id));

      expect(await db.select({ userId: avatar.userId }).from(avatar).where(eq(avatar.userId, owner.user.id))).toHaveLength(0);
    }
    finally {
      await pool.end();
    }
  });
});
