import type { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { AVATAR_SIZE } from "../../shared/constants";

// What Winnies keeps of an uploaded Avatar (#614, spec #602): the picture and nothing else. Whatever the browser sent
// is decoded here and encoded afresh, so no camera data, no location and no colour profile of the file is stored.

/** What the upload may be, as the image library names what it decoded: JPEG, PNG, WebP or GIF. */
const TAKEN_FORMATS: ReadonlySet<string> = new Set(["jpeg", "png", "webp", "gif"]);

/**
 * The most pixels an upload may decode to: 4096 × 4096. The browser sends 512 × 512 at most; the cap keeps a small
 * file that unpacks into a huge picture from being decoded at all.
 */
const MAX_PIXELS = 4096 * 4096;

/**
 * Makes the stored Avatar of an upload: its first frame, turned as its EXIF says, cut to the centred square, scaled to
 * 256 × 256 and encoded as WebP without metadata.
 *
 * @param upload the file as it was sent
 * @returns the stored picture's bytes and their content hash (SHA-256, hex)
 */
export async function avatarPicture(upload: Buffer): Promise<{ bytes: Buffer; hash: string }> {
  let bytes: Buffer;
  try {
    // One page: an animated GIF or WebP gives its first frame.
    const picture = sharp(upload, { pages: 1, limitInputPixels: MAX_PIXELS });
    const { format } = await picture.metadata();
    if (!TAKEN_FORMATS.has(format))
      throw new Error(`An Avatar can't be a ${format}`);

    // The encoder writes no metadata unless asked to (`withMetadata`), which nothing here does.
    bytes = await picture
      .autoOrient()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "centre" })
      .webp({ quality: 90 })
      .toBuffer();
  }
  catch {
    // Not one of the four, or nothing the library can read
    throw apiError("avatar-not-a-picture");
  }

  return {
    bytes,
    hash: createHash("sha256").update(bytes).digest("hex"),
  };
}
