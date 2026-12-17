import type { ApiErrorCode, FieldErrorCode } from "../../shared/utils/api-error";
import type { MessageKey, Translate } from "./translate";
import { MAX_LIVES, MAX_TARGET, MIN_LIVES, MIN_TARGET } from "../../shared/constants";
import { fieldErrorCode, isApiErrorCode } from "../../shared/utils/api-error";
import { isNetworkFailure } from "./connection";

// The client's half of "the server says what, the client says how" (spec #483): the API answers a refusal or an error
// with a code and its values (`shared/utils/api-error.ts`), and this module words the code in the reader's language.
// Nothing an answer brings along as text is ever shown. It is pure, so a node test runs it in both languages.

/**
 * Each code's sentence. `null` is a code the reader gets no sentence of its own for: the caller's fallback or the
 * general one says it. A new code fails the typecheck until it is listed here.
 */
const CODE_MESSAGES: Record<ApiErrorCode, MessageKey | null> = {
  "not-signed-in": "errors.notSignedIn",
  "not-your-winnie": "errors.notYourWinnie",
  "not-your-challenge": "errors.notYourChallenge",
  "winnie-not-found": "errors.winnieNotFound",
  "challenge-not-found": "errors.challengeNotFound",
  "player-not-found": "errors.playerNotFound",
  "account-not-found": "errors.accountNotFound",
  "game-not-found": "errors.gameNotFound",
  "win-condition-not-found": "errors.winConditionNotFound",
  "genre-not-found": "errors.genreNotFound",
  "genre-name-taken": "errors.genreNameTaken",
  "last-genre": "errors.lastGenre",
  "game-name-taken": "errors.gameNameTaken",
  "win-condition-name-taken": "errors.winConditionNameTaken",
  "no-win-condition-name": "errors.noWinConditionName",
  "merge-into-itself": "errors.mergeIntoItself",
  "merge-across-games": "errors.mergeAcrossGames",
  "no-win-condition-merge": "errors.noWinConditionMerge",
  "time-check-changed": "errors.timeCheckChanged",
  // Only an address asks for a picture, never a form
  "avatar-not-found": null,
  "not-a-gauntlet": "errors.notAGauntlet",
  "own-account": "errors.ownAccount",
  "admin-account": "errors.adminAccount",
  "losses-not-tracked": "errors.lossesNotTracked",
  "losses-locked": "errors.lossesLocked",
  "losses-at-most": "errors.lossesAtMost",
  "no-loss-to-undo": "errors.noLossToUndo",
  "reset-not-confirmed": "errors.resetNotConfirmed",
  "reset-not-due": "errors.resetNotDue",
  "out-of-order": "errors.outOfOrder",
  "pinned-in-order": "errors.pinnedInOrder",
  "order-locked": "errors.orderLocked",
  "not-alone-since": "errors.notAloneSince",
  "cannot-give-up": "errors.cannotGiveUp",
  "not-given-up": "errors.notGivenUp",
  "winnie-given-up": "errors.winnieGivenUp",
  "team-full": "errors.teamFull",
  "no-players": "errors.noPlayers",
  "challenge-won": "errors.challengeWon",
  "no-discord-webhook": "errors.noDiscordWebhook",
  "no-challenges": "errors.noChallenges",
  "winnie-not-empty": "errors.winnieNotEmpty",
  "no-avatar-upload": "errors.noAvatarUpload",
  "avatar-too-large": "errors.avatarTooLarge",
  "avatar-not-a-picture": "errors.avatarNotAPicture",
  // Its fields carry the refusal (`serverFieldError`)
  "invalid": null,
  "order-mismatch": "errors.orderMismatch",
  "winnie-quota": "errors.winnieQuota",
  "challenge-quota": "errors.challengeQuota",
  "avatar-quota": "errors.avatarQuota",
  "winnie-full": "errors.winnieFull",
  "winnie-not-created": "errors.winnieNotCreated",
  "winnie-not-copied": "errors.winnieNotCopied",
  "challenge-not-created": "errors.challengeNotCreated",
  "challenge-not-updated": "errors.challengeNotUpdated",
  "challenge-not-duplicated": "errors.challengeNotDuplicated",
  "server-time-unreadable": null,
  "no-claude-key": "errors.noClaudeKey",
};

/** Each field code's sentence. The codes no form can run into say that the field is invalid. */
const FIELD_MESSAGES: Record<FieldErrorCode, MessageKey> = {
  "invalid": "errors.fields.invalid",
  "name-required": "errors.fields.nameRequired",
  "name-too-long": "errors.fields.nameTooLong",
  "game-required": "errors.fields.gameRequired",
  "game-too-long": "errors.fields.gameTooLong",
  "spec-too-long": "errors.fields.specTooLong",
  "note-too-long": "errors.fields.noteTooLong",
  "briefing-too-long": "errors.fields.briefingTooLong",
  "target-out-of-range": "errors.fields.targetOutOfRange",
  "count-negative": "errors.fields.invalid",
  "invalid-id": "errors.fields.invalid",
  "invalid-share-link": "errors.fields.invalid",
  "nothing-to-update": "errors.fields.invalid",
  "nothing-to-reorder": "errors.fields.invalid",
  "listed-twice": "errors.fields.invalid",
  "webhook-required": "errors.fields.webhookRequired",
  "webhook-invite": "errors.fields.webhookInvite",
  "webhook-not-discord": "errors.fields.webhookNotDiscord",
  "webhook-invalid": "errors.fields.webhookInvalid",
  "lives-out-of-range": "errors.fields.livesOutOfRange",
  // Shared's wording; the Lives field words Per Challenge's floor itself (`livesFieldMessage`)
  "lives-below-floor": "errors.fields.livesBelowFloor",
  "expected-time-out-of-range": "errors.fields.expectedTimeOutOfRange",
  "genres-out-of-range": "errors.fields.genresOutOfRange",
  "description-required": "errors.fields.descriptionRequired",
  "description-too-long": "errors.fields.descriptionTooLong",
};

/** The values a field's sentence names of its own: the bounds it accepts. */
const FIELD_BOUNDS: Partial<Record<FieldErrorCode, { min: number; max: number }>> = {
  "target-out-of-range": { min: MIN_TARGET, max: MAX_TARGET },
  "lives-out-of-range": { min: MIN_LIVES, max: MAX_LIVES },
};

/** What an answer carries in `data` beside its code: the code's values, or a validation error's fields. */
export interface ApiErrorData {
  code?: unknown;
  fieldErrors?: Record<string, unknown[] | undefined>;
  [value: string]: unknown;
}

/**
 * The `data` of the API's answer to a failed request: the code and its values.
 *
 * @param error the thrown value from a catch block, what `$fetch` throws
 * @returns the data, or undefined when the answer had none or no answer came
 */
export function apiErrorData(error: unknown): ApiErrorData | undefined {
  const data = (error as { data?: { data?: unknown } } | null | undefined)?.data?.data;
  return typeof data === "object" && data !== null
    ? data as ApiErrorData
    : undefined;
}

/**
 * The code the API answered a failed request with.
 *
 * @param error the thrown value from a catch block
 * @returns the code, or null for an answer without a known one and for anything else thrown
 */
export function apiErrorCode(error: unknown): ApiErrorCode | null {
  const code = apiErrorData(error)?.code;
  return isApiErrorCode(code)
    ? code
    : null;
}

/**
 * The sentence for whatever a failed request threw, in the reader's language: the code's own, with its values, and
 * for an error without a known code the fallback. A request that got no answer for lack of network was rolled back
 * (#401, #326), and says so instead.
 *
 * @param error the thrown value from a catch block
 * @param t the reader's translate function
 * @param fallback the caller's own sentence for an error without a worded code; the general one unless given
 * @returns the message to show
 */
export function apiErrorMessage(error: unknown, t: Translate, fallback?: string): string {
  if (isNetworkFailure(error))
    return t("errors.offline");

  const code = apiErrorCode(error);
  const key = code && CODE_MESSAGES[code];
  return key
    ? t(key, apiErrorData(error))
    : fallback ?? t("errors.general");
}

/**
 * The sentence for a code a field was refused with, by a schema in the browser or by the API.
 *
 * @param code the code: a zod message of a shared schema, or an entry of an answer's `fieldErrors`
 * @param t the reader's translate function
 * @param values what only the caller knows, such as the floor of a Gauntlet's Lives (`{ min, lost }`)
 * @returns the message under the field
 */
export function fieldErrorMessage(code: unknown, t: Translate, values?: Record<string, unknown>): string {
  const known = fieldErrorCode(code);
  return t(FIELD_MESSAGES[known], {
    ...FIELD_BOUNDS[known],
    ...values,
  });
}

/**
 * What the API refused a field of the request with, worded.
 *
 * @param error the thrown value from a catch block
 * @param field the field's name in the request's body
 * @param t the reader's translate function
 * @returns the message under the field, or null when the answer has none for it
 */
export function serverFieldError(error: unknown, field: string, t: Translate): string | null {
  const codes = apiErrorData(error)?.fieldErrors?.[field];
  return codes?.length
    ? fieldErrorMessage(codes[0], t)
    : null;
}
