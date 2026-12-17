// What the API says when it refuses or fails (spec #483): a stable code and the code's values, never a sentence. The
// client words the code in the reader's language (`app/utils/api-error.ts`), so the same refusal reads English to one
// reader and German to the next. A code never changes its meaning; a new refusal gets a new code and its messages.

/** Every code the API answers with, and the HTTP status it travels under. */
export const API_ERROR_STATUS = {
  "not-signed-in": 401,
  "not-your-winnie": 403,
  "not-your-challenge": 403,
  "winnie-not-found": 404,
  "challenge-not-found": 404,
  /** A Player who is not on the Winnie the request names (spec #481): another Winnie's, or removed. */
  "player-not-found": 404,
  "account-not-found": 404,
  /** A Game of the Catalog that is not there (spec #654, #702): an admin write on a Game a merge took away, or none. */
  "game-not-found": 404,
  /** A Variant of the Catalog that is not there (#703): an admin write on one a merge took away, or none. */
  "win-condition-not-found": 404,
  /** No uploaded Avatar of the asking Owner's has this address (#614): another Owner's, a replaced or a removed one. */
  "avatar-not-found": 404,
  /** A Genre the list does not have (#836): an admin write on one deleted meanwhile, or none. */
  "genre-not-found": 404,
  /** Runs of a Winnie that plays Standard (#736): only a Gauntlet has Runs. */
  "not-a-gauntlet": 404,
  /**
   * An Admin's fix of a Game's name whose key leads to another Game already (#704): the two read the same, and are merged
   * instead. Its value is the other Game's `name`.
   */
  "game-name-taken": 409,
  /** As `game-name-taken`, for a Variant's name and another Variant of its Game (#704). */
  "win-condition-name-taken": 409,
  /** An Admin's fix of the name of "no Variant" (#704): every Challenge without a Variant text is its. */
  "no-win-condition-name": 409,
  /**
   * An Admin's new or renamed Genre (#836) whose English or German name another Genre of the list has, or a new one
   * whose English name gives a key the list has (`genreKeyOf`).
   */
  "genre-name-taken": 409,
  /** An Admin's delete of the list's only Genre (#836): the list keeps at least one, which Winnies sorts into. */
  "last-genre": 409,
  /** An Admin's merge of a Game or a Variant into itself (#707). */
  "merge-into-itself": 409,
  /** An Admin's merge of a Variant into one of another Game (#707): only two Games merge across them. */
  "merge-across-games": 409,
  /**
   * An Admin's merge of "no Variant" into another Variant, or of another into it (#707): every Challenge
   * without a Variant text is its, and none with one.
   */
  "no-win-condition-merge": 409,
  /**
   * A Time check (spec #654, #705) for a Challenge that no longer waits with the time and the Variant the Admin
   * saw: changed since, checked already, or gone. The list is read again.
   */
  "time-check-changed": 409,
  /** An admin write on the acting Admin's own account: deleting it or changing its role (#586). */
  "own-account": 409,
  /** An Admin deleting their own account on their Profile (#616): the admin panel never loses its last Admin. */
  "admin-account": 409,
  /** A Loss recorded or undone on a Winnie that does not track Losses (#619). */
  "losses-not-tracked": 409,
  /** A Loss recorded or undone on a Won Challenge: its Losses are locked in until it is un-won (#619). */
  "losses-locked": 409,
  /** A Loss recorded on a Challenge at `MAX_LOSSES` (#619). */
  "losses-at-most": 409,
  /** An undo on a Challenge without a Loss (#619); in a Gauntlet, without a Loss in the current Run (spec #698). */
  "no-loss-to-undo": 409,
  /**
   * A Loss that takes a Gauntlet's last Life, and so is the Reset (spec #698), sent without the Owner's confirmation:
   * a stale Workspace never resets by mistake.
   */
  "reset-not-confirmed": 409,
  /**
   * A Loss sent with the confirmation of the Reset that is not the Reset (spec #698): Lives were given back meanwhile, or
   * the Winnie is no Gauntlet any more, and the Owner confirmed something else.
   */
  "reset-not-due": 409,
  /**
   * A timer start, Won, Counter change or Loss on an Open Challenge of an In order Gauntlet that is not the topmost Open
   * one (#739): its Challenges are won top to bottom.
   */
  "out-of-order": 409,
  /** A Pin in an In order Gauntlet (#739): nothing is Pinned In order. */
  "pinned-in-order": 409,
  /** A reorder of an In order Gauntlet whose Run has been played (#739): the order is fixed until the Reset. */
  "order-locked": 409,
  /**
   * A Pause from Still running? (#622) as of a moment that is not the Winnie's stored alone-since moment: an earlier or a
   * later one, or the timers have changed since the question showed.
   */
  "not-alone-since": 409,
  /** A give up of a Winnie that is not Running or Paused: Not started, Complete, or Given up already (spec #165). */
  "cannot-give-up": 409,
  /** A pick up again of a Winnie that is not Given up (spec #165). */
  "not-given-up": 409,
  /**
   * A write to the run of a Given up Winnie (spec #165): its timers, Won, Counters, Losses, Notes and Challenges stand
   * still until it is picked up again.
   */
  "winnie-given-up": 409,
  /** A Player put on a Won Challenge (#683, spec #481): only Open Challenges take Players. */
  "challenge-won": 409,
  /** A Player added to a Winnie whose team has `MAX_PLAYERS_PER_WINNIE` (spec #481): `data` is `{ limit }`. */
  "team-full": 409,
  /** All put on a Challenge of a Winnie without Players (#798): there is no team to mark. */
  "no-players": 409,
  /** A switch or a test message of the Discord notifications on a Winnie that has no webhook saved (#623). */
  "no-discord-webhook": 409,
  /** A Copy of a Winnie that has no Challenges. */
  "no-challenges": 409,
  /** A Surprise sent into a Winnie that has a Challenge (spec #849, #859): only an empty Winnie is filled by one. */
  "winnie-not-empty": 409,
  /** The uploaded picture was chosen as the Avatar by an Owner who has none (#614). */
  "no-avatar-upload": 409,
  /** An Avatar upload over `MAX_AVATAR_UPLOAD_BYTES` (#614). */
  "avatar-too-large": 413,
  /** An Avatar upload that is no JPEG, PNG, WebP or GIF (#614). */
  "avatar-not-a-picture": 415,
  /**
   * A body or a parameter the schema refused: `data.fieldErrors` names each field's `FieldErrorCode`. The one code with
   * a second status, `INVALID_BAD_REQUEST`.
   */
  "invalid": 422,
  /** A reorder that does not list every Challenge of the Winnie exactly once. */
  "order-mismatch": 422,
  /** A Quota is used up: `data` is a `QuotaRefusal`. */
  "winnie-quota": 429,
  "challenge-quota": 429,
  "avatar-quota": 429,
  /** The Winnie holds as many Challenges as one may: `data` is a `FullWinnieRefusal`. */
  "winnie-full": 429,
  "winnie-not-created": 500,
  "winnie-not-copied": 500,
  "challenge-not-created": 500,
  "challenge-not-updated": 500,
  "challenge-not-duplicated": 500,
  "server-time-unreadable": 500,
  /** Sort into Genres (spec #655, #712) on a server that has no key for Claude (`ANTHROPIC_API_KEY`): sorting is off. */
  "no-claude-key": 503,
} as const;

/** A code the API answers a refusal or an error with. */
export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

/**
 * The status `invalid` travels under where a route reads the refusal as a bad request rather than as a body it cannot
 * process: a route's parameters (`routeParams`), and the name sent to Play this myself! (#489) and to Duplicate Winnie
 * (#508). Clients read the code, not the status.
 */
export const INVALID_BAD_REQUEST = 400;

/** A status `invalid` may travel under: its own, or `INVALID_BAD_REQUEST`. */
export type InvalidStatus = typeof API_ERROR_STATUS["invalid"] | typeof INVALID_BAD_REQUEST;

/**
 * What a validation schema refuses a field with, as the zod message: the schemas shared by client and server report
 * these, and `data.fieldErrors` of an `invalid` answer carries them per field. `invalid` stands for every refusal that
 * has no code of its own, zod's own wording included.
 */
export const FIELD_ERROR_CODES = [
  "invalid",
  "name-required",
  "name-too-long",
  "game-required",
  "game-too-long",
  "spec-too-long",
  "note-too-long",
  "briefing-too-long",
  "target-out-of-range",
  "count-negative",
  "invalid-id",
  "invalid-share-link",
  "nothing-to-update",
  "nothing-to-reorder",
  "listed-twice",
  "webhook-required",
  "webhook-invite",
  "webhook-not-discord",
  "webhook-invalid",
  /** A Gauntlet's Lives outside `MIN_LIVES`–`MAX_LIVES`, or not a whole number (spec #698). */
  "lives-out-of-range",
  /** A Gauntlet's Lives below the Losses already taken in the Run plus one (`livesFloor`, spec #698). */
  "lives-below-floor",
  /** An Admin's Expected time that is not whole minutes from `MIN_EXPECTED_SECONDS` to `MAX_EXPECTED_SECONDS` (#706). */
  "expected-time-out-of-range",
  /** An Admin's Genres of a Game that are not one to three (`MIN_GENRES`–`MAX_GENRES`, spec #655, #711). */
  "genres-out-of-range",
  /** A Genre's line Winnies sorts by (#836) that is empty, or longer than `MAX_GENRE_DESCRIPTION_LENGTH`. */
  "description-required",
  "description-too-long",
] as const;

/** A code a field is refused with. */
export type FieldErrorCode = typeof FIELD_ERROR_CODES[number];

/**
 * Whether a value is one of the API's codes.
 * @param value what an answer carried as its code
 * @returns true for a known code
 */
export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === "string" && Object.hasOwn(API_ERROR_STATUS, value);
}

/**
 * Reads a field's refusal as a code: whatever is not one of the known codes counts as `invalid`, so no sentence of
 * the validation library's own leaves the API or reaches a reader.
 * @param value the zod message, or what an answer carried for the field
 * @returns the known code it is, or `invalid`
 */
export function fieldErrorCode(value: unknown): FieldErrorCode {
  return (FIELD_ERROR_CODES as readonly unknown[]).includes(value)
    ? value as FieldErrorCode
    : "invalid";
}
