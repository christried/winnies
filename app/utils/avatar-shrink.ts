import { MAX_AVATAR_UPLOAD_BYTES } from "../../shared/constants";
import { avatarCrop } from "./avatar";

// The browser's half of an Avatar upload (#614, spec #602): the picked file becomes the picture that is sent, its
// centred square at 512 px at most, because the server takes 1 MB and a Vercel function 4.5 MB per request. The preview
// shows this very picture. Browser only: it decodes with `createImageBitmap` and draws on a canvas.

function encoded(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

/**
 * Cuts a picked picture to its centred square and shrinks it for sending. A GIF gives its first frame, and a photo is
 * turned as its EXIF says: the browser's decoder does both.
 *
 * @param file the picked file, already checked (`avatarFileRefusal`)
 * @returns the picture to preview and send
 * @throws when the browser cannot read the file as a picture
 */
export async function shrinkAvatar(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { left, top, side, size } = avatarCrop(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("No canvas to draw the Avatar on");
    context.drawImage(bitmap, left, top, side, side, 0, 0, size, size);

    // WebP where the browser encodes it. One that doesn't answers a PNG instead, which keeps a see-through picture
    // as it is; a PNG too big to send becomes a JPEG.
    const picture = await encoded(canvas, "image/webp", 0.9);
    if (picture?.type === "image/webp")
      return picture;
    const png = await encoded(canvas, "image/png");
    if (png && png.size <= MAX_AVATAR_UPLOAD_BYTES)
      return png;
    const jpeg = await encoded(canvas, "image/jpeg", 0.9);
    if (!jpeg)
      throw new Error("The Avatar could not be encoded");
    return jpeg;
  }
  finally {
    bitmap.close();
  }
}
