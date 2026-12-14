/** The three motion tiers: Ambient loops, Responsive feedback and Celebratory moments. */
export type Tier = "amb" | "resp" | "cel";

/**
 * The dialects the motion engine knows. Same values as `Dialect` in `use-dialect.ts`, declared again because that
 * file uses Nuxt auto-imports and this module must typecheck without Nuxt.
 */
export type MotionDialect = "broadcast" | "showcase" | null;

/** The reference's `D` table keys: one per `--dur-*` token, spelled as the token file spells them. */
export type DurationName
  = | "instant" | "fast" | "base" | "hover" | "toast" | "flick" | "modal" | "page-x" | "tick" | "travel" | "theme"
    | "land" | "jelly" | "minute" | "stamp" | "droop" | "burst" | "hour" | "cheer" | "breathe" | "celebrate" | "wave"
    | "highlight" | "float" | "shimmer" | "page" | "drift";

/** The easings the engine reads: the six `--ease-*` tokens and the three `--spring-*` curves. */
export type EaseName
  = | "spring" | "hover" | "out" | "in" | "in-out" | "standard" | "snappy" | "bouncy" | "soft";

/** The numeric knobs the dialects, the Calm preset and reduced motion turn, plus the Ambient pause. */
export interface Knobs {
  gain: number;
  hop: number;
  squash: number;
  rate: number;
  particles: number;
  ambientPaused: boolean;
  /** `--stagger-list` in ms: how far apart a list's rows move (Workspace 40, Minimal 20). */
  staggerList: number;
}

/** Durations in milliseconds, easings as CSS strings and the knobs, as read from the tokens. */
export interface Tokens {
  D: Record<DurationName, number>;
  E: Record<EaseName, string>;
  C: Knobs;
}

/**
 * The Calm preset (`02-tokens.md`, B06): the Overlay's root carries `data-motion-preset="calm"` when its Owner chose
 * Calm (#693). It is the one source of truth of Calm: the token file's preset block gives the surface Calm's knobs from
 * it, and the engine plays its calm variants while its root sits at or below it.
 */
export const CALM_SELECTOR = "[data-motion-preset=\"calm\"]";

/**
 * The attributes of a surface's motion settings, which the engine's observer watches on any element (the Overlay's
 * page and the preview of its settings put them on their surface's root, #693): the Calm preset, and the confetti
 * off (`data-confetti="off"`), which the token file turns into `--particle-count: 0`.
 */
export const MOTION_SETTING_ATTRIBUTES = ["data-motion-preset", "data-confetti"] as const;

/**
 * What the engine is told about the surface on every use. It is read fresh on each call, never cached: `interval`
 * changes under a fast clock. `amb`, `resp` and `cel` are dormant: nothing sets them. Calm is no flag here: it is the
 * preset on the surface's root (`CALM_SELECTOR`).
 */
export interface MotionCfg {
  amb?: boolean;
  resp?: boolean;
  cel?: boolean;
  reduced: boolean;
  dialect: MotionDialect;
  /**
   * Reduced motion plays a recipe's calm variant instead of nothing, where the recipe has one (the Overlay, spec #432:
   * "Reduced motion uses the calm variants"): the pages' crossfade and the dot's fill (B04), the stamp's fade (B05), and
   * the fade of the card's entrance (B07) and of the Complete banner (C03). CODING_STANDARDS § Motion names the
   * exception.
   */
  reducedIsCalm?: boolean;
  /** The clock's current tick interval in milliseconds. */
  interval: number;
}

/** The part of a computed style the engine reads. */
export type StyleReader = Pick<CSSStyleDeclaration, "getPropertyValue">;

/**
 * Everything the engine asks of the browser, so tests can supply their own. Every member touches its global only when
 * called, never at import, because Nuxt imports the module on the server too.
 */
export interface MotionEnv {
  /** The computed style tokens are read from. */
  computedStyle: (el: Element) => StyleReader;
  /** Whether the browser parses `linear()` easings. */
  supportsLinear: () => boolean;
  /** Whether `prefers-reduced-motion: reduce` matches right now. */
  mediaReduced: () => boolean;
  /** The value of `data-motion` on `<html>`, or null. */
  htmlMotion: () => string | null;
  /** Calls back whenever the reduced-motion media query changes; returns the function that stops listening. */
  onMediaChange: (cb: () => void) => () => void;
  /**
   * Calls back whenever `data-motion` or `data-theme` on `<html>`, `data-dialect` on `<body>`, or a motion setting
   * (`MOTION_SETTING_ATTRIBUTES`) on any element changes; returns the function that stops observing.
   */
  onAttrChange: (cb: () => void) => () => void;
}

/** What a surface hands to `createMotionEngine`. */
export interface MotionOptions {
  /**
   * The element tokens are read from. It must be at or inside `<body>`, never `<html>`: `data-dialect` is on
   * `<body>` and the dialect knobs are declared on `[data-dialect]`, so `<html>` would read the Workspace knobs
   * on every dialect.
   */
  root: () => HTMLElement | null;
  /** The particle layer, or null while it is not mounted. */
  fx: () => HTMLElement | null;
  cfg: () => MotionCfg;
  /** Receives a recipe's sound cue (name and moment ID). Without it `cue()` schedules nothing. */
  cue?: (name: string, id: string) => void;
  env?: Partial<MotionEnv>;
}

/** An element a recipe may be handed before it is mounted. */
export type MaybeEl = HTMLElement | null | undefined;

/** A particle's look: a circle, a four-point spark, or a glyph written as `text:` plus the character. */
export type ParticleShape = "circle" | "spark" | `text:${string}`;

/** Options of `burst`. Every one is optional and falls back to the reference's default. */
export interface BurstOptions {
  /**
   * Particle count, the recipe's own; `--particle-count` sets the default, and at 0 (Calm, the Overlay's confetti off,
   * reduced motion) turns this one off too.
   */
  n?: number;
  /** Multiplies the count: 0 turns the burst off. */
  k?: number;
  /** Where on the element the burst starts, as a fraction of its width and height. */
  ox?: number;
  oy?: number;
  shapes?: ParticleShape[];
  /** CSS colours, normally `var(--token)` strings. */
  colors?: string[];
  size?: number;
  /** False sends particles in every direction instead of upwards. */
  up?: boolean;
  /** Centre of the upward cone, in radians. */
  angle?: number;
  cone?: number;
  spread?: number;
  spin?: number;
  gravity?: number;
  dur?: number;
  stagger?: number;
}

/** Options of `rain`. Every one is optional and falls back to the reference's default. */
export interface RainOptions {
  /** As a burst's `n`; twice `--particle-count` by default. */
  n?: number;
  k?: number;
  size?: number;
  dur?: number;
  /** How long the pieces keep starting, in milliseconds. */
  spread?: number;
}

/** What a digit tick plays on: a Total or a Row digit, on the page or in the Overlay. */
export type TickKind = "total" | "row" | "ov-total" | "ov-row";

/** The clock beat a tick belongs to. */
export type TickBeat = "sec" | "min" | "hour";

/** The six fatigue stages of Winniebert's face. */
export type FatigueStage = 0 | 1 | 2 | 3 | 4 | 5;

/** The ambient and responsive loops, under the names `data-amb` and `data-loop` use. */
export type LoopName
  = | "drift" | "blob1" | "blob2" | "breathe" | "snooze" | "shimmer" | "ring" | "sheen" | "stripes" | "float" | "hop"
    | "bob" | "stick" | "wobble" | "glow" | "twinkle" | "spin" | "skel" | "drip" | "vein" | "steam" | "zzz" | "wordmark"
    | "well" | "glum";

/** What a loop recipe needs: the reference closes over these, this module passes them in. */
export interface LoopContext {
  D: Record<DurationName, number>;
  E: Record<EaseName, string>;
  gain: number;
  calm: boolean;
}

/** A loop's keyframes and timing options, before `iterations` and `delay` are added. */
export type LoopRecipe = (c: LoopContext) => [Keyframe[], KeyframeAnimationOptions];

/** What `loop` is told besides the element and the loop's name. */
export interface LoopOptions {
  /** Start offset in milliseconds, so neighbouring loops do not move in step. */
  delay?: number;
}

/**
 * How a part of the Landing comes in (#650): it drops as S03's letters do, rises from below, slides in from the left
 * or the right, or arrives from far right (Winniebert with his chips). The one list of them: `EntranceKind`, the
 * `data-entrance` values `startEntrance` knows and the engine's recipes (a record keyed by it) all follow it.
 */
export const ENTRANCE_KINDS = [
  "drop",
  "rise",
  "left",
  "right",
  "arrive",
] as const;

/** One of `ENTRANCE_KINDS`. */
export type EntranceKind = typeof ENTRANCE_KINDS[number];

/** What `subscribe` callbacks are told. */
export interface MotionState {
  reduced: boolean;
}

/** The motion engine: plumbing, particles, ticks and beats, and every recipe under its handoff name (Winniebert's two renamed, #409). */
export interface WinniesMotion {
  // plumbing
  /** The current tokens: read from the surface's root on the first call that has one, and again by `refresh()`. */
  T: () => Tokens;
  /**
   * Whether the surface plays the Calm preset: its root sits at or below `[data-motion-preset="calm"]` (#693), the
   * attribute the token file reads Calm's knobs from too. Read live. A component asks it for what only it moves
   * (the Overlay's Complete entrance, Winniebert on the Overlay); every recipe with a calm variant asks it itself.
   */
  calm: () => boolean;
  refresh: (el?: HTMLElement | null) => void;
  on: (tier: Tier) => boolean;
  play: (tier: Tier, el: Element | null | undefined, kf: Keyframe[], opt: KeyframeAnimationOptions) => Animation | null;
  done: (a: Animation | null) => Promise<unknown>;
  wait: (ms: number) => Promise<void>;
  /** Schedules a sound cue `at` ms from now; the function it returns calls it off. */
  cue: (name: string, id: string, at?: number) => () => void;

  // listening and loops
  /**
   * Refreshes the tokens, then refreshes again on every media or attribute change and tells the subscribers. The first
   * refresh is silent, as in the reference.
   */
  watch: () => () => void;
  subscribe: (cb: (s: MotionState) => void) => () => void;
  loop: (el: HTMLElement, name: LoopName, opt?: LoopOptions) => Animation | null;
  /** What a loop of this name is built from right now, as a string: equal strings mean a running loop is current. */
  loopKey: (name: LoopName) => string;
  stopLoop: (a: Animation) => void;
  stopLoops: () => void;

  // particles
  burst: (tier: Tier, el: MaybeEl, opt?: BurstOptions) => void;
  rain: (tier: Tier, opt?: RainOptions) => void;

  // ticks and beats
  tick: (digits: HTMLElement[], kind: TickKind, beat: TickBeat, well?: MaybeEl) => void;
  beat: (el: MaybeEl, stage: FatigueStage, minuteOnly?: boolean) => void;
  stageChange: (el: MaybeEl) => void;

  // responsive
  jelly: (tier: Tier, el: MaybeEl, a?: number, dur?: number) => Animation | null;
  release: (el: MaybeEl) => Animation | null;
  menuIn: (el: MaybeEl) => void;
  menuOut: (el: MaybeEl) => Promise<unknown>;
  suggestionsIn: (el: MaybeEl) => void;
  suggestionsOut: (el: MaybeEl) => Promise<unknown>;
  modalIn: (scrim: MaybeEl, card: MaybeEl) => void;
  modalOut: (scrim: MaybeEl, card: MaybeEl) => Promise<unknown>;
  sheetIn: (scrim: MaybeEl, card: MaybeEl) => void;
  sheetOut: (scrim: MaybeEl, card: MaybeEl) => Promise<unknown>;
  toastIn: (el: MaybeEl, error?: boolean) => void;
  toastOut: (el: MaybeEl) => Promise<unknown>;
  tipIn: (el: MaybeEl) => Animation | null;
  editIn: (el: MaybeEl) => Animation | null;
  hopText: (el: MaybeEl) => Animation | null;
  shake: (el: MaybeEl) => Animation | null;
  enterRow: (el: MaybeEl) => void;
  exitRow: (el: MaybeEl) => Promise<unknown>;
  capture: (els: [string, HTMLElement][]) => Map<string, DOMRect>;
  flip: (
    prev: Map<string, DOMRect>,
    els: [string, HTMLElement][],
    sc?: number,
    special?: (key: string, el: HTMLElement, dy: number) => boolean | void,
  ) => void;
  arc: (el: HTMLElement, dy: number, after?: () => void) => Animation | null;
  land: (el: MaybeEl) => Animation | null;
  clone: (el: MaybeEl, pitch: number) => void;
  tape: (el: MaybeEl) => void;
  sticker: (el: MaybeEl, delay?: number) => Animation | null;
  pick: (el: MaybeEl) => Animation | null;
  over: (el: MaybeEl, from: number, to: number) => Animation | null;
  drop: (el: MaybeEl) => Animation | null;
  /** A Player's chip lifted into the drag (#683). */
  chipPick: (el: MaybeEl) => Animation | null;
  /** A Player's chip flown from `dx`, `dy` away to where it stands now (#683); none under 1px. */
  chipFly: (el: MaybeEl, dx: number, dy: number, delay?: number) => Animation | null;
  /** A Player's chip landing on a row: one squash-and-hop (#683). */
  chipHop: (el: MaybeEl, delay?: number) => Animation | null;
  revert: (outer: MaybeEl, mid: MaybeEl, dy: number) => void;
  roll: (el: MaybeEl, dir: number) => Animation | null;
  full: (well: MaybeEl, ov?: boolean) => void;
  morph: (el: MaybeEl) => Animation | null;
  ringIn: (el: MaybeEl) => Animation | null;
  wave: (digits: Iterable<HTMLElement>, k?: number) => void;
  droop: (digits: Iterable<HTMLElement>) => void;
  stagOut: (els: Iterable<HTMLElement>) => Promise<unknown[]>;
  stagIn: (els: Iterable<HTMLElement>) => void;
  pageOut: (el: MaybeEl, dir: number) => Promise<unknown>;
  pageIn: (el: MaybeEl, dir: number) => void;
  progress: (fill: MaybeEl, fromX: number, toX: number) => Animation | null;
  /** The switch knob's slide, as a share of the knob's own width. No moment ID in the handoff (#316). */
  switchSlide: (knob: MaybeEl, fromX: number, toX: number) => Animation | null;
  /**
   * The Briefing's text eases open or shut, its wrapper's height from `from` to `to` px (Part 13's disclosure, #766):
   * the one recipe on `height`. No moment ID in the handoff.
   */
  disclose: (el: MaybeEl, from: number, to: number) => Animation | null;
  /** A chevron turns into the place it now rests in, from `from` degrees away, with the disclosure's timing (#766). */
  chevronTurn: (el: MaybeEl, from: number) => Animation | null;
  /** Surprise me's list rises in (Part 11, #714): the first ten rows 40 ms apart, the rest at once. */
  surpriseEnter: (rows: HTMLElement[]) => void;
  /** A rerolling row's die turns, looping, until the caller cancels it (Part 11, #714). */
  surpriseRoll: (el: MaybeEl) => Animation | null;
  /** A rerolled row's new Challenge pops in place (Part 11, #714). */
  surpriseSwap: (el: MaybeEl) => Animation | null;
  /** A removed row slides 16 px right, smaller, and fades (Part 11, #714); settles when it has gone. */
  surpriseLeave: (el: MaybeEl) => Promise<unknown>;
  /** A row below a removed one closes the gap, from `dy` px away (Part 11, #714). */
  surpriseCloseGap: (el: MaybeEl, dy: number) => Animation | null;
  /** The short or the nothing-found notice fades in (Part 11, #714). */
  surpriseNotice: (el: MaybeEl) => Animation | null;
  /** Hold-to-confirm's fill, empty to full over `ms`; it plays under reduced motion too (#507). */
  holdFill: (el: MaybeEl, ms: number) => Animation | null;
  /** A cancelled hold's fill empties from `from` (0 to 1); at once under reduced motion (#507). */
  holdEmpty: (el: MaybeEl, from: number) => Animation | null;
  pop: (el: MaybeEl, s?: number) => Animation | null;
  /**
   * The theme reveal (#506, in place of R28's wipe): the page swaps inside a View Transition, and the new picture
   * spreads as a circle from (x, y) to the farthest corner. `swap` is called exactly once, also when the reveal is
   * skipped or cancelled; a promise it returns is waited for, so the new picture is taken with the theme showing.
   */
  themeReveal: (x: number, y: number, swap: () => void | Promise<void>) => void;

  // broadcast
  /** B01's ring or chip; with `sound`, `shared.update` sounds as it appears. */
  highlight: (el: MaybeEl, opt?: { sound?: boolean }) => Animation | null;
  bannerIn: (el: MaybeEl) => Animation | null;
  bannerOut: (el: MaybeEl) => Promise<unknown>;
  /** The Shared View's Reset banner drops in under the card (spec #698, #737; Part 10). */
  resetBannerIn: (el: MaybeEl) => Animation | null;
  /** The Reset banner folds away after its 20 s: its height and its fade. */
  resetBannerOut: (el: MaybeEl) => Promise<unknown>;
  mute: (el: MaybeEl, on: boolean) => void;
  pageFlipOut: (rows: Iterable<HTMLElement>) => Promise<unknown[]>;
  pageFlipIn: (rows: Iterable<HTMLElement>) => void;
  /** The Overlay's paging in Minimal (#720): the rows on show fade out together. */
  pageRiseOut: (rows: Iterable<HTMLElement>) => Promise<unknown[]>;
  /** The Overlay's paging in Minimal (#720): the next page's rows rise 12px and fade in, 20 ms apart; a fade under Calm. */
  pageRiseIn: (rows: Iterable<HTMLElement>) => void;
  /** B04's active dot: its fill layer from `from` (0 to 1) to full over `ms`; `ms` 0 plays nothing (#448). */
  dotFill: (el: MaybeEl, from: number, ms: number) => Animation | null;
  cardEnter: (el: MaybeEl) => Animation | null;
  stampIn: (el: MaybeEl) => Animation | null;
  stampOut: (el: MaybeEl) => Promise<unknown>;
  /** The Overlay's Reset card enters as the WON! stamp does, upright; it fades under Calm and reduced motion (#737). */
  resetCardIn: (el: MaybeEl) => Animation | null;
  /** The Reset card leaves after its 8 s. */
  resetCardOut: (el: MaybeEl) => Promise<unknown>;
  cardHop: (el: MaybeEl) => void;

  // showcase (the Landing's hero)
  /**
   * S03: the wordmark's letters drop in one after another, then sparkles burst from the wordmark. The letters hold the
   * first keyframe until their turn (`fill: "backwards"`), so the drop takes over from the on-load pose. A nav's
   * wordmark (#511) passes its size over the hero's 136px as `scale` and turns the sparkles and the cue off. Settles
   * when every letter has landed or been cancelled, and at once when the drop does not play.
   */
  wordmarkDrop: (letters: HTMLElement[], wordmark: MaybeEl, opt?: { scale?: number; sparkles?: boolean }) => Promise<void>;
  /**
   * A part of the Landing comes in (#650): from out of sight to its rest, the way `kind` says, after `delay` ms, held
   * in its first keyframe (out of sight) until then. Plays nothing, and so hides nothing, under reduced motion.
   */
  landingEnter: (el: MaybeEl, kind: EntranceKind, delay?: number) => Animation | null;
  /**
   * The hero's entrance (#650), called as the wordmark's drop starts (S03): the headline and then the buttons drop in
   * as the letters do, while they still fall, and then Winniebert with his chips arrives from the right. Each part is
   * held out of sight until its turn. Nothing under reduced motion.
   */
  heroEntrance: (headline: MaybeEl, buttons: MaybeEl, winniebert: MaybeEl) => void;
  /**
   * S04: a chip glides toward the pointer by its depth; `x` and `y` are the pointer's place in the hero, -0.5 to 0.5
   * from its middle. Where the Ambient tier is off it puts the chip back at rest and plays nothing.
   */
  heroParallax: (el: MaybeEl, x: number, y: number, depth: number) => Animation | null;
  /**
   * S05: a sign-in button wiggles once, over 900ms. When to call it (every 8 s, not hovered, focused or busy) and the order
   * of the two buttons, Discord's wiggle and then Twitch's when it has ended (#574), are the caller's.
   */
  signInNudge: (el: MaybeEl) => Animation | null;
  /**
   * The Example run's clip that comes next fades in over the one that played through (#531, #577), an Ambient moment:
   * nothing under reduced motion or while the ambient motion is paused, where the footage holds its first still.
   */
  footageFade: (el: MaybeEl) => Animation | null;

  /**
   * S02: Winniebert hops and confetti bursts from him, 18 pieces in the `large` form (the Landing's 320px Winniebert,
   * the default), or 14 in the `small` one (the Changelog's 230px Winniebert). Nothing under reduced motion; the Cheer
   * face and how long it holds are the caller's.
   */
  boop: (el: MaybeEl, form?: "large" | "small") => Animation | null;

  // celebratory
  won: (mid: MaybeEl, face: MaybeEl, ov?: boolean) => void;
  /** Play this myself!'s copy ready (04h): the prompt's card jellies and C01's fountain bursts from the button. */
  copyReady: (card: MaybeEl, button: MaybeEl) => void;
  winniebertJump: (el: MaybeEl, n?: number) => Animation | null;
  winniebertHop: (el: MaybeEl) => Animation | null;
  unfurl: (el: MaybeEl) => Animation | null;
  /** Complete in Minimal (04-motion-and-sound.md Part 15, spec #653): the `done` card fades in and rises 8px. */
  doneRise: (el: MaybeEl) => Animation | null;
  flash: (el: MaybeEl) => Animation | null;
  bannerDrop: (el: MaybeEl) => Animation | null;

  // celebratory · the give-up moment (C06, C07; spec #763)
  /** Winniebert's inner wrapper breathes in, sighs and settles: 1500 ms from the breath's start, at the surface's gain. */
  winniebertSigh: (el: MaybeEl) => Animation | null;
  /**
   * Three Mist puffs (18, 13 and 9 px, times `k`: .55 on a phone) leave Winniebert's mouth, 90 ms apart after `delay`,
   * up and away in the surface's particle layer. Returns their animations (none when the tier is off): a cancelled one
   * takes its puff away.
   */
  sighPuffs: (el: MaybeEl, opt?: { k?: number; delay?: number }) => Animation[];
  /** Glum's tear wells in after `delay`, unseen until then. */
  tearIn: (el: MaybeEl, delay?: number) => Animation | null;
  /** A Face droops once after `delay` (T07's droop); its art turns Glum at the droop's 45 %, its caller's part. */
  faceDroop: (el: MaybeEl, delay?: number) => Animation | null;
  /** A Face's Glum disc, a layer over the old one, fades in over --dur-base. */
  discIn: (el: MaybeEl) => Animation | null;
  /** The Given up pill pops in after `delay` (R25's icon pop), held small until then. */
  pillPop: (el: MaybeEl, delay?: number) => Animation | null;
}
