export const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
};

export const CHALLENGE_STATUSES = ["todo", "active", "won"] as const;
/**
 * Possible statuses of a single Challenge throughout a Winnie.
 */
export type ChallengeStatus = typeof CHALLENGE_STATUSES[number];
// the [number] means "the type of any element" and that's nice

// The Quota: creations in any rolling 24 hours, per Owner (#172)
export const MAX_WINNIES_PER_DAY = 10;
export const MAX_CHALLENGES_PER_DAY = 200;
// Avatar uploads (#636): removing the picture and choosing another Avatar are not counted
export const MAX_AVATAR_UPLOADS_PER_DAY = 3;
// The limit of Challenges on one Winnie
export const MAX_CHALLENGES_PER_WINNIE = 50;
// The most Players one Winnie's team holds (spec #481): one for each Player colour. Players count against no Quota.
export const MAX_PLAYERS_PER_WINNIE = 12;

// What the record of creations counts
export const CREATION_KINDS = ["winnie", "challenge", "avatar"] as const;
/**
 * A kind of creation the Quota counts.
 */
export type CreationKind = typeof CREATION_KINDS[number];

// Field limits: Game and Win Condition share one, the Winnie name has its own
export const MAX_CHALLENGE_TEXT_LENGTH = 80;
export const MAX_WINNIE_NAME_LENGTH = 30;
// A Player's name (spec #481): short, so the chips' tooltips and the legend stay readable
export const MAX_PLAYER_NAME_LENGTH = 20;
// The most suggestions the Catalog answers for a field (spec #213)
export const MAX_SUGGESTIONS = 8;
// An Owner's Display name (#613)
export const MAX_DISPLAY_NAME_LENGTH = 30;
// A Challenge's Note (#581)
export const MAX_NOTE_LENGTH = 200;
// A Winnie's Briefing (#740)
export const MAX_BRIEFING_LENGTH = 1000;
// A Counter's Target; an empty Target means no Counter
export const MIN_TARGET = 1;
export const MAX_TARGET = 9999;
// A Counter's count goes past its Target (its Overshoot), up to the Target's own maximum (#621)
export const MAX_COUNT = MAX_TARGET;
// A Challenge's Losses (#619): pressed once per Loss, up to the Counter's own bound
export const MAX_LOSSES = MAX_COUNT;
// The Target's well: two digits wide, growing to the largest Target's
export const TARGET_DIGITS = { min: 2, max: String(MAX_TARGET).length };

// The Game Modes a Winnie plays by (spec #698): Standard, as every Winnie played before 2.0, and the Gauntlet
export const GAME_MODES = ["standard", "gauntlet"] as const;
/**
 * A Game Mode (GLOSSARY.md).
 */
export type GameMode = typeof GAME_MODES[number];
// A Gauntlet's Lives (spec #698): how many Losses a Run can take, one by default
export const MIN_LIVES = 1;
export const MAX_LIVES = 99;
export const DEFAULT_LIVES = 1;
// How a Challenge ended a Run (spec #698, #736): Won in it, the one whose Loss took the last Life, or still Open
export const RUN_OUTCOMES = ["won", "ended", "open"] as const;
/**
 * How a Challenge ended a Run, in Runs.
 */
export type RunOutcome = typeof RUN_OUTCOMES[number];

// An Admin's Expected time for a Win Condition (spec #654, #706): whole minutes, from 1 minute to 999 hours
export const MIN_EXPECTED_SECONDS = 60;
export const MAX_EXPECTED_SECONDS = 999 * 3600;

// Still running? (#622): how long a Total Timer runs with no Challenge Timer running before the Workspace asks, and how
// long Keep running holds the question
export const STILL_RUNNING_MINUTES = 30;

/** How many failed Discord posts in a row pause a Winnie's webhook (#624, spec #603). */
export const DISCORD_PAUSE_AFTER = 10;

// used for use-delayed composable measured in ms
export const ACCEPTED_LOADING_DELAY = 200;

export const THEME_PREFERENCE = ["system", "light", "dark"] as const;

/**
 * Theme the user picked
 */
export type ThemePreference = typeof THEME_PREFERENCE[number];

// The Look (GLOSSARY, spec #653): how loud Winnies looks. Kawaii is today's look and the default.
export const LOOKS = ["kawaii", "minimal"] as const;

/**
 * A Look: Kawaii or Minimal.
 */
export type Look = typeof LOOKS[number];

export const DEFAULT_LOOK: Look = "kawaii";

// A Review (GLOSSARY.md, spec #654, #702): an Admin's verdict on a Game of the Catalog, and later on a Win Condition.
// Unreviewed until an Admin approves or rejects it; a Rejected one is never suggested again.
export const REVIEWS = ["unreviewed", "approved", "rejected"] as const;

/**
 * A Review of a Game or a Win Condition.
 */
export type Review = typeof REVIEWS[number];

// A Time check's result (GLOSSARY.md, spec #654, #705): an Admin's verdict on the time of one Won Challenge, which
// Counts towards its Win Condition's Expected time or Doesn't count
export const TIME_CHECK_RESULTS = ["counts", "doesnt-count"] as const;

/**
 * The result of a Time check.
 */
export type TimeCheckResult = typeof TIME_CHECK_RESULTS[number];

// The admin panel's long lists (spec #654): they load this many rows at a time, and "Show more" the next as many
export const ADMIN_PART_SIZE = 50;

// An Owner's role (#584): everyone is a `user`, an Admin is an Owner with the role `admin`
export const ROLES = ["user", "admin"] as const;

/**
 * An Owner's role
 */
export type Role = typeof ROLES[number];

// An Owner's Avatar (#614, spec #602): the picture their first sign-in brought, a picture they uploaded, or none,
// which draws their initial
export const AVATAR_CHOICES = ["sign-in", "upload", "initial"] as const;

/**
 * Which Avatar an Owner chose
 */
export type AvatarChoice = typeof AVATAR_CHOICES[number];

// The picture types an Owner may pick for an upload
export const AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;
// The largest file an Owner may pick: the browser shrinks it before sending
export const MAX_AVATAR_FILE_BYTES = 5 * 1024 * 1024;
// The longest side the browser sends
export const AVATAR_SENT_SIZE = 512;
// The largest picture the server takes: far under the 4.5 MB a Vercel function takes per request
export const MAX_AVATAR_UPLOAD_BYTES = 1024 * 1024;
// The side of the stored square
export const AVATAR_SIZE = 256;

export const THEME_COOKIE = "winnies-color-theme";
// 1 year
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// Reduce motion
export const MOTION_COOKIE = "winnies-reduce-motion";
// 1 year
export const MOTION_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// The Look (#715)
export const LOOK_COOKIE = "winnies-look";
// 1 year
export const LOOK_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// The languages Winnies speaks (ADR 0008). English is the fallback.
export const LANGUAGES = ["en", "de"] as const;

/**
 * A language Winnies speaks. A Preference without one is "not chosen" and speaks English (ADR 0010).
 */
export type Language = typeof LANGUAGES[number];

export const DEFAULT_LANGUAGE: Language = "en";

export const LANGUAGE_COOKIE = "winnies-language";
// 1 year
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * The locale a language's dates are written in (spec #483): day, month, year in both, with slashes in English and dots
 * in German.
 */
export const DATE_LOCALES: Record<Language, string> = {
  en: "en-GB",
  de: "de-DE",
};
