// The Landing's hero clip (#472, spec #456; for a large screen and for a phone since #578): the videos `pnpm clip` makes
// in `public/hero`, in the order the video frame lists them as `<source>`s. Pure data: `scripts/hero-clip/run.sh`
// encodes each at its size, under its budget and with the codec of its type, and `tests/build/hero-clip.test.ts` holds
// the committed files to it.
//
// A large screen shows the frame up to 1200 CSS pixels wide, and up to 2400 device pixels; a phone about 350 to 400 CSS
// pixels, some 1000 to 1200 device pixels. Each gets a VP9 WebM first, which at the same size measured some 4 dB
// cleaner than H.264 on this gameplay, and an H.264 MP4 for a browser without VP9. H.264 is smaller than its VP9: at the
// same size it measured cleaner at fewer pixels, where at more it breaks into blocks. The browser takes the first source
// whose media query matches and whose type it plays. One that reads no media query (an old one) takes the large
// screen's video on a phone too: heavier, but never a phone's video on a large screen.

/** One video of the hero clip. */
export interface HeroVideo {
  /** Its address, from `public/`. */
  src: string;
  /** Its MIME type, for `<source type>`. */
  type: "video/webm" | "video/mp4";
  /** The screens it is for, for `<source media>`; none for any screen the ones before do not take. */
  media?: string;
  /** Its picture's size in pixels. */
  width: number;
  height: number;
  /**
   * Its budget: the file stays under this many bytes. A browser takes one video of the list, so it is what one visitor
   * downloads at most for the clip (#578).
   */
  maxBytes: number;
}

/** From Tailwind's `sm` on, where the Landing's frame grows past a phone's width. */
const LARGE = "(min-width: 640px)";
/** A large screen's video stays under 4.5 MB, a phone's under 2.5 MB (#578). */
const LARGE_MAX_BYTES = 4_500_000;
const PHONE_MAX_BYTES = 2_500_000;

/** The hero clip's videos, in the order the browser looks at them. */
export const HERO_VIDEOS: readonly HeroVideo[] = [
  {
    src: "/hero/hero-large.webm",
    type: "video/webm",
    media: LARGE,
    width: 1920,
    height: 1080,
    maxBytes: LARGE_MAX_BYTES,
  },
  {
    src: "/hero/hero-large.mp4",
    type: "video/mp4",
    media: LARGE,
    width: 1280,
    height: 720,
    maxBytes: LARGE_MAX_BYTES,
  },
  {
    src: "/hero/hero-phone.webm",
    type: "video/webm",
    width: 1280,
    height: 720,
    maxBytes: PHONE_MAX_BYTES,
  },
  {
    src: "/hero/hero-phone.mp4",
    type: "video/mp4",
    width: 960,
    height: 540,
    maxBytes: PHONE_MAX_BYTES,
  },
];

/** The clip's first frame, as a JPEG: the video frame's poster for every video. */
export const HERO_POSTER = "/hero/hero-poster.jpg";
