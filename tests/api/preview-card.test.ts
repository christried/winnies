import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { servedMeta } from "../support/served-meta";
import { api } from "./api";

// The Landing's Preview Card (#470, #189, spec #456): a Gone link names the same picture as the Landing, and that
// picture answers as a 1200 × 630 PNG.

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
