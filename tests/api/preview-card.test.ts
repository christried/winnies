import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { servedMeta } from "../support/served-meta";
import { api } from "./api";
import { challengeTimerOk, patchChallenge, winnieWith } from "./helpers";

// The Preview Cards (#189, spec #456). A Shared View names its own picture (#471), rendered on request, at an address
// made of what the card shows and signed by the server; the edge keeps it for five minutes. A Gone link names the
// same picture as the Landing (#470), and that picture answers as a 1200 × 630 PNG. Only the pictures' type, size and
// headers are read here: how they look is the maintainer's to check (ADR-0006).

/**
 * The address of the picture a page's served HTML names.
 *
 * @param path the page
 * @returns the `og:image` of its served HTML
 */
async function pictureOf(path: string): Promise<string> {
  const response = await api(path);
  expect(response.status).toBe(200);
  const image = servedMeta(await response.text(), "og:image");
  expect(image).toBeDefined();
  return image!;
}

/**
 * A PNG's size, read from its IHDR chunk: the width at bytes 16 to 19, the height at 20 to 23.
 *
 * @param bytes the file
 * @returns its width and height in pixels
 */
function pngSize(bytes: Buffer) {
  expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

describe("the Shared View's Preview Card", () => {
  it("a live Share Link names its own picture, a 1200 × 630 PNG the edge keeps for five minutes", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Speedrun" },
      { game: "Deathless" },
    ], "Card Winnie");

    const response = await api(`/shared/${winnie.shareSlug}`);
    const html = await response.text();
    const image = servedMeta(html, "og:image");

    expect(image).toBeDefined();
    expect(image).not.toBe(await pictureOf("/"));
    expect({
      width: servedMeta(html, "og:image:width"),
      height: servedMeta(html, "og:image:height"),
      type: servedMeta(html, "og:image:type"),
      alt: servedMeta(html, "og:image:alt"),
      twitterCard: servedMeta(html, "twitter:card"),
    }).toEqual({
      width: "1200",
      height: "630",
      type: "image/png",
      alt: "Card Winnie on Winnies: 0 of 2 Challenges won.",
      twitterCard: "summary_large_image",
    });

    const picture = await fetch(image!);
    expect(picture.status).toBe(200);
    expect(picture.headers.get("content-type")).toBe("image/png");
    expect(picture.headers.get("cache-control")).toMatch(/\bs-maxage=300\b/);
    expect(picture.headers.get("cache-control")).toMatch(/\bmax-age=300\b/);
    expect(pngSize(Buffer.from(await picture.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
  });

  it("names a different picture after a Won, and the same one while nothing it shows changes", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [first] } = await winnieWith(owner, [
      { game: "Speedrun" },
      { game: "Deathless" },
    ], "Won Winnie");
    const before = await pictureOf(`/shared/${winnie.shareSlug}`);

    expect(await pictureOf(`/shared/${winnie.shareSlug}`)).toBe(before);

    const won = await patchChallenge(owner, first.id, { status: "won" });
    expect(won.status).toBe(200);
    const after = await pictureOf(`/shared/${winnie.shareSlug}`);

    expect(after).not.toBe(before);
    const picture = await fetch(after);
    expect(picture.status).toBe(200);
    expect(picture.headers.get("content-type")).toBe("image/png");
  });

  it("speaks the Owner's German in its alt line and the page's text tags, and draws the picture", async () => {
    const owner = await signInAsOwner();
    expect((await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    })).status).toBe(200);
    const { winnie, challenges: [first] } = await winnieWith(owner, [
      { game: "Speedrun" },
      { game: "Deathless" },
    ], "Deutsche Winnie");
    await patchChallenge(owner, first.id, { status: "won" });

    const html = await (await api(`/shared/${winnie.shareSlug}`)).text();

    expect({
      title: servedMeta(html, "og:title"),
      description: servedMeta(html, "og:description"),
      alt: servedMeta(html, "og:image:alt"),
    }).toEqual({
      title: "Deutsche Winnie",
      description: "1 / 2 Challenges gewonnen",
      alt: "Deutsche Winnie auf Winnies: 1 von 2 Challenges gewonnen.",
    });
    const picture = await fetch(servedMeta(html, "og:image")!);
    expect(picture.status).toBe(200);
    expect(pngSize(Buffer.from(await picture.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
  });

  it("names a picture for a running Winnie, a Winnie without Challenges, and long names", async () => {
    const owner = await signInAsOwner();
    const long = "A game name that is much longer than one line of the card can hold";
    const { winnie, challenges: [first] } = await winnieWith(owner, [
      { game: long },
      { game: "ゼルダの伝説 🗡️" },
      { game: long },
      { game: "Fourth" },
    ], "abcdefghijklmnopqrstuvwxyz1234");
    await challengeTimerOk(owner, first.id, "start");
    const empty = await winnieWith(owner, [], "Empty Winnie");

    for (const slug of [winnie.shareSlug, empty.winnie.shareSlug]) {
      const picture = await fetch(await pictureOf(`/shared/${slug}`));
      expect(picture.status).toBe(200);
      expect(pngSize(Buffer.from(await picture.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
    }
  });

  it("draws a name with CJK characters and emoji", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Speedrun" },
    ], "ゆめ日記 🏆🎮 速通");

    const picture = await fetch(await pictureOf(`/shared/${winnie.shareSlug}`));

    expect(picture.status).toBe(200);
    expect(pngSize(Buffer.from(await picture.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
  });

  it("refuses a picture address that was not signed", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Speedrun" },
    ], "Signed Winnie");
    const image = new URL(await pictureOf(`/shared/${winnie.shareSlug}`));

    const forged = image.pathname.replace(/%2Cs_[^.]+\.png$/, ".png");
    expect(forged).not.toBe(image.pathname);

    expect((await api(forged)).status).not.toBe(200);
  });
});

describe("the Landing's Preview Card", () => {
  it("a Gone link names the Landing's picture, a 1200 × 630 PNG", async () => {
    const gone = await pictureOf(`/shared/${randomUUID()}`);
    const landing = await pictureOf("/");

    expect(gone).toBe(landing);

    const picture = await fetch(gone);
    expect(picture.status).toBe(200);
    expect(picture.headers.get("content-type")).toBe("image/png");
    expect(pngSize(Buffer.from(await picture.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
  });
});
