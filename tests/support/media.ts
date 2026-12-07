import type { Buffer } from "node:buffer";

// What a committed video holds, read from its own bytes, for the build tests of the footage masters and the hero clip
// (#578): its tracks, from an MP4's boxes or a WebM's elements, and an MP4's descriptive tags. No ffprobe: the build
// test runs on a bare machine and in CI.

/** One MP4 box: its four letters and where its body starts and ends. */
interface Mp4Box { kind: string; start: number; end: number }

/**
 * The boxes between two offsets of an MP4, one level deep.
 * @param bytes the MP4
 * @param start where the first box starts
 * @param end where the last box ends
 * @returns each box
 */
function mp4Boxes(bytes: Buffer, start: number, end: number): Mp4Box[] {
  const boxes: Mp4Box[] = [];
  for (let at = start; at + 8 <= end;) {
    let size = bytes.readUInt32BE(at);
    let header = 8;
    if (size === 1) {
      size = Number(bytes.readBigUInt64BE(at + 8));
      header = 16;
    }
    else if (size === 0) {
      size = end - at;
    }
    if (size < header)
      throw new Error(`The MP4 has a broken box at byte ${at}.`);
    boxes.push({
      kind: bytes.toString("latin1", at + 4, at + 8),
      start: at + header,
      end: at + size,
    });
    at += size;
  }
  return boxes;
}

/**
 * Every box an MP4 holds along a path of kinds, such as `moov`, `trak`, `mdia`, `hdlr`. `meta` is a full box: its
 * children start after its version and flags.
 * @param bytes the MP4
 * @param path the kinds, from the top level down
 * @returns the boxes at the path's end
 */
function mp4Path(bytes: Buffer, path: string[]): Mp4Box[] {
  let level = mp4Boxes(bytes, 0, bytes.length).filter(box => box.kind === path[0]);
  for (const kind of path.slice(1)) {
    level = level.flatMap(parent => mp4Boxes(bytes, parent.kind === "meta"
      ? parent.start + 4
      : parent.start, parent.end))
      .filter(box => box.kind === kind);
  }
  return level;
}

/** A WebM element: its ID, as its bytes read, and where its body starts and ends. */
interface WebmElement { id: number; start: number; end: number }

/**
 * How many bytes an EBML number takes, from the leading zeros of its first byte.
 * @param first its first byte
 * @returns its length, 1 to 8
 */
function vintLength(first: number) {
  for (let length = 1; length <= 8; length++) {
    if (first & (0x100 >> length))
      return length;
  }
  throw new Error("The WebM has a broken element.");
}

/**
 * The elements between two offsets of a WebM, one level deep. An element of unknown size runs to the end.
 * @param bytes the WebM
 * @param start where the first element starts
 * @param end where the last element ends
 * @returns each element
 */
function webmElements(bytes: Buffer, start: number, end: number): WebmElement[] {
  const elements: WebmElement[] = [];
  for (let at = start; at < end;) {
    const idLength = vintLength(bytes[at]!);
    const id = bytes.readUIntBE(at, idLength);
    const sizeAt = at + idLength;
    const sizeLength = vintLength(bytes[sizeAt]!);
    let size = bytes[sizeAt]! & (0xFF >> sizeLength);
    let unknown = size === 0xFF >> sizeLength;
    for (let i = 1; i < sizeLength; i++) {
      size = size * 256 + bytes[sizeAt + i]!;
      unknown &&= bytes[sizeAt + i] === 0xFF;
    }
    const body = sizeAt + sizeLength;
    const stop = unknown
      ? end
      : body + size;
    elements.push({ id, start: body, end: stop });
    at = stop;
  }
  return elements;
}

const EBML = 0x1A45DFA3;
const SEGMENT = 0x18538067;
const TRACKS = 0x1654AE6B;
const TRACK_ENTRY = 0xAE;
const TRACK_TYPE = 0x83;
/** A WebM track entry's type, by its number. */
const WEBM_TRACK_TYPES: Record<number, string> = { 1: "video", 2: "audio" };
/** An MP4 track's kind, by its handler type. */
const MP4_TRACK_KINDS: Record<string, string> = { vide: "video", soun: "audio" };

/**
 * The kinds of track a WebM holds, from each track entry's type.
 * @param bytes the WebM
 * @returns `video`, `audio` or the type's number, a track each
 */
function webmTrackKinds(bytes: Buffer) {
  const segment = webmElements(bytes, 0, bytes.length).find(element => element.id === SEGMENT);
  if (!segment)
    throw new Error("The WebM has no segment.");
  const tracks = webmElements(bytes, segment.start, segment.end).find(element => element.id === TRACKS);
  if (!tracks)
    throw new Error("The WebM has no tracks.");
  return webmElements(bytes, tracks.start, tracks.end)
    .filter(element => element.id === TRACK_ENTRY)
    .map((entry) => {
      const type = webmElements(bytes, entry.start, entry.end).find(element => element.id === TRACK_TYPE);
      const value = type
        ? bytes.readUIntBE(type.start, type.end - type.start)
        : 0;
      return WEBM_TRACK_TYPES[value] ?? String(value);
    });
}

/**
 * The kinds of track a video holds, an MP4's or a WebM's: `video` for a picture, `audio` for sound, and any other
 * kind as its file names it.
 * @param bytes the video
 * @returns a kind a track
 */
export function trackKinds(bytes: Buffer) {
  if (bytes.readUInt32BE(0) === EBML)
    return webmTrackKinds(bytes);
  return mp4Path(bytes, ["moov", "trak", "mdia", "hdlr"]).map((hdlr) => {
    // After the version and flags, and four bytes that are always zero.
    const kind = bytes.toString("latin1", hdlr.start + 8, hdlr.start + 12);
    return MP4_TRACK_KINDS[kind] ?? kind;
  });
}

/**
 * The descriptive tags of an MP4: each item of its movie's metadata list (`©nam` is the title, `©cmt` a comment,
 * `©ART` the artist, `©too` the encoder), and any other box of a user data box, the movie's or a track's, but their
 * metadata.
 * @param bytes the MP4
 * @returns the tags' four letters
 */
export function mp4Tags(bytes: Buffer) {
  const items = mp4Path(bytes, ["moov", "udta", "meta", "ilst"])
    .flatMap(ilst => mp4Boxes(bytes, ilst.start, ilst.end));
  const userData = [
    ...mp4Path(bytes, ["moov", "udta"]),
    ...mp4Path(bytes, ["moov", "trak", "udta"]),
  ].flatMap(udta => mp4Boxes(bytes, udta.start, udta.end)).filter(box => box.kind !== "meta");
  return [
    ...items,
    ...userData,
  ].map(box => box.kind);
}
