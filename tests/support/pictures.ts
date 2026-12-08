import type { Sharp } from "sharp";
import sharp from "sharp";

// Pictures the Avatar's tests upload (#614), drawn here so no picture file sits in the repository.

/** A file as an upload sends it. */
export interface PictureFile {
  bytes: Uint8Array<ArrayBuffer>;
  type: string;
}

type Colour = "red" | "green" | "blue";

const RGB = {
  red: { r: 255, g: 0, b: 0 },
  green: { r: 0, g: 255, b: 0 },
  blue: { r: 0, g: 0, b: 255 },
} as const satisfies Record<Colour, { r: number; g: number; b: number }>;

function plain(width: number, height: number, colour: Colour) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: RGB[colour],
    },
  });
}

async function file(picture: Sharp, type: string): Promise<PictureFile> {
  return {
    bytes: new Uint8Array(await picture.toBuffer()),
    type,
  };
}

/**
 * A photo as a phone takes it: a JPEG that says where it was taken and with what.
 *
 * @param width its width in pixels
 * @param height its height in pixels
 * @returns the file, with a location and a camera in its EXIF
 */
export function jpegWithLocation(width = 800, height = 600): Promise<PictureFile> {
  return file(plain(width, height, "green").jpeg().withExif({
    IFD0: { Make: "Winnies Test Camera", Model: "Model W" },
    IFD3: {
      GPSLatitudeRef: "N",
      GPSLatitude: "52/1 31/1 0/1",
      GPSLongitudeRef: "E",
      GPSLongitude: "13/1 24/1 0/1",
    },
  }), "image/jpeg");
}

/**
 * A picture of one colour.
 *
 * @param format the file's format
 * @param colour its colour
 * @param width its width in pixels
 * @param height its height in pixels
 * @returns the file
 */
export function plainPicture(format: "png" | "webp" | "gif" | "tiff" | "avif", colour: Colour = "green", width = 300, height = 300): Promise<PictureFile> {
  return file(plain(width, height, colour).toFormat(format), `image/${format}`);
}

/**
 * A wide PNG in three equal stripes: red, green and blue from the left. Its centred square is the green one.
 *
 * @param stripe each stripe's width and the picture's height, in pixels
 * @returns the file
 */
export async function stripes(stripe = 100): Promise<PictureFile> {
  const part = async (colour: Colour, left: number) => ({ input: await plain(stripe, stripe, colour).png().toBuffer(), left, top: 0 });
  return file(plain(stripe * 3, stripe, "red").composite([await part("green", stripe), await part("blue", stripe * 2)]).png(), "image/png");
}

/**
 * An animated GIF of two frames: the first red, the second blue.
 *
 * @returns the file
 */
export async function twoFrameGif(): Promise<PictureFile> {
  const frames = await Promise.all((["red", "blue"] as const).map(colour => plain(64, 64, colour).png().toBuffer()));
  return file(sharp(frames, {
    join: { animated: true },
  }).gif(), "image/gif");
}

/**
 * What a stored or served picture is, read back with the image library.
 *
 * @param bytes the picture's bytes
 * @returns its format, its size, its frames, whether it carries metadata, and its colour in the middle and a tenth in
 * from the left and the right (the outermost pixels of a scaled picture blend with what was cut away)
 */
export async function readPicture(bytes: Uint8Array) {
  const picture = sharp(bytes);
  const { format, width, height, pages, exif, icc, xmp, iptc } = await picture.metadata();
  const { data, info } = await picture.raw().toBuffer({ resolveWithObject: true });
  const pixel = (x: number, y: number) => {
    const at = (y * info.width + x) * info.channels;
    const [r, g, b] = [data[at]!, data[at + 1]!, data[at + 2]!];
    return (Object.keys(RGB) as Colour[]).find(colour => Math.abs(RGB[colour].r - r) + Math.abs(RGB[colour].g - g) + Math.abs(RGB[colour].b - b) < 60) ?? `rgb(${r},${g},${b})`;
  };
  return {
    format,
    width,
    height,
    frames: pages ?? 1,
    metadata: Boolean(exif || icc || xmp || iptc),
    middle: pixel(Math.floor(info.width / 2), Math.floor(info.height / 2)),
    left: pixel(Math.floor(info.width / 10), Math.floor(info.height / 2)),
    right: pixel(Math.floor(info.width * 9 / 10), Math.floor(info.height / 2)),
  };
}
