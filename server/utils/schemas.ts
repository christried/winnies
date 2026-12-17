import type { H3Event } from "h3";
import type { ZodType } from "zod";
import type { FieldErrorCode } from "../../shared/utils/api-error";
import { z } from "zod";
import { CHALLENGE_STATUSES, GAME_MODES, MAX_CHALLENGE_TEXT_LENGTH, MAX_COUNT, MAX_EXPECTED_SECONDS, MAX_WINNIE_NAME_LENGTH, MIN_EXPECTED_SECONDS, REVIEWS, ROLES, TIME_CHECK_RESULTS } from "#shared/constants";
import { targetSchema } from "../../shared/schemas/challenge";
import { avatarChoiceSchema, displayNameSchema, languageSchema, lookSchema, themePreferenceSchema } from "../../shared/schemas/user";
import { winnieNameSchema } from "../../shared/schemas/winnie";
import { GAME_FILTERS } from "../../shared/utils/admin-catalog";
import { ADMIN_PAGE_SIZES, DEFAULT_ADMIN_PAGE_SIZE, MAX_ADMIN_SEARCH_LENGTH } from "../../shared/utils/admin-pages";
import { INVALID_BAD_REQUEST } from "../../shared/utils/api-error";
import { discordWebhookProblem, readDiscordWebhook } from "../../shared/utils/discord-webhook";
import { MAX_GENRES, MIN_GENRES } from "../../shared/utils/genres";
import { RELEASE_VERSION } from "../../shared/utils/release-seen";
import { isShareCode } from "../../shared/utils/share-links";
import { MAX_SURPRISE_CHALLENGES, MAX_SURPRISE_HOURS, MIN_SURPRISE_HOURS } from "../../shared/utils/surprise";
import { PROFILE_FILTER_STATES, PROFILE_SORTS } from "../../shared/utils/winnie-sorts";
import { insertChallengeSchema, insertWinnieSchema, refuseGauntletSettingOnStandard } from "../db/schema";

const INVALID_ID: FieldErrorCode = "invalid-id";
const INVALID_SHARE_LINK: FieldErrorCode = "invalid-share-link";
const NOTHING_TO_UPDATE: FieldErrorCode = "nothing-to-update";
const NOTHING_TO_REORDER: FieldErrorCode = "nothing-to-reorder";
const LISTED_TWICE: FieldErrorCode = "listed-twice";
const COUNT_NEGATIVE: FieldErrorCode = "count-negative";
const GAME_TOO_LONG: FieldErrorCode = "game-too-long";
const SPEC_TOO_LONG: FieldErrorCode = "spec-too-long";
const NAME_REQUIRED: FieldErrorCode = "name-required";
const NAME_TOO_LONG: FieldErrorCode = "name-too-long";
const EXPECTED_TIME_OUT_OF_RANGE: FieldErrorCode = "expected-time-out-of-range";
const GENRES_OUT_OF_RANGE: FieldErrorCode = "genres-out-of-range";

/**
 * Whether a list holds each of its values once: a list refused otherwise is `listed-twice`.
 * @param values the list
 * @returns true when no value comes twice
 */
function eachOnce(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

// Additional zod schemas that validate BEFORE hitting the DB:
// These exist independently from the DB and the row schemas created there :)
// These can be passed to Nitro's Methods and allow parsing e.g. route data or user input in endpoints
// A schema's own messages are codes (`FieldErrorCode`), never sentences: the client words them (spec #483).

/**
 * A route's parameters, checked against a schema: a refused one answers a 400 (`INVALID_BAD_REQUEST`) with the code
 * `invalid` and the fields' codes, as a refused body does. In place of h3's `getValidatedRouterParams`, whose own 400
 * says "Validation Error".
 * @param event the request
 * @param schema the parameters' schema
 * @returns the parameters as the schema reads them
 */
export function routeParams<T extends ZodType>(event: H3Event, schema: T): z.output<T> {
  const result = schema.safeParse(getRouterParams(event));
  if (!result.success)
    throwValidationError(result.error, INVALID_BAD_REQUEST);
  return result.data;
}

export const idParamSchema = z.object({
  id: z.uuid(INVALID_ID),
});

// A Player of a Winnie (spec #481): the routes under `/api/winnies/[id]/players/[player]`.
export const playerParamSchema = z.object({
  id: z.uuid(INVALID_ID),
  player: z.uuid(INVALID_ID),
});

// A Share Link's code (ADR 0009, #610): what the public share API is asked by.
export const shareCodeParamSchema = z.object({
  code: z.string().refine(isShareCode, INVALID_SHARE_LINK),
});

// Play this myself! (#489): the Copy's name is the only thing a Viewer sends, under Create Winnie's rule.
export const copyBodySchema = z.object({
  name: winnieNameSchema,
});

// Duplicate Winnie (#508): the dialog sends the name the Owner chose; without one the copy is named "{name} (copy)".
export const duplicateBodySchema = z.object({
  name: winnieNameSchema.optional(),
});

// Game suggestions (spec #213, #679): what the Owner has typed in a game field so far, as long as a game may be.
export const gameSuggestionsQuerySchema = z.object({
  text: z.string().max(MAX_CHALLENGE_TEXT_LENGTH, GAME_TOO_LONG),
});

// Variant suggestions (spec #213, #680): the game in the Challenge's game field and, once the Owner types in the
// Variant field, what they typed there; each as long as its field may be.
export const winConditionSuggestionsQuerySchema = z.object({
  game: z.string().max(MAX_CHALLENGE_TEXT_LENGTH, GAME_TOO_LONG),
  text: z.string().max(MAX_CHALLENGE_TEXT_LENGTH, SPEC_TOO_LONG).optional(),
});

// The admin panel's role write (#586): the role an Owner gets.
export const roleBodySchema = z.object({
  role: z.enum(ROLES),
});

// A page of one of the admin panel's lists (spec #808, #832): its number, from 1, and its size, 10, 25 or 50; the first
// page of 10 when none is asked for. A page past the end is answered as the last one.
export const adminPageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(2_147_483_647).default(1),
  size: z.coerce.number().pipe(z.literal(ADMIN_PAGE_SIZES)).default(DEFAULT_ADMIN_PAGE_SIZE),
});

// The admin panel's search of the Winnies or the Owners (#833): any text, as long as an email.
const adminSearchSchema = z.string().max(MAX_ADMIN_SEARCH_LENGTH).default("");

// The admin panel's list of Winnies (#584, #833): a search, the Winnie states whose chips are on (`state=running,paused`,
// none for all), a Game Mode or all, one of the Profile's sorts, newest created first when none is asked for, and a page.
export const adminWinniesQuerySchema = adminPageQuerySchema.extend({
  text: adminSearchSchema,
  state: z.string().default("").transform(text => text.split(",").filter(Boolean)).pipe(z.array(z.enum(PROFILE_FILTER_STATES))),
  mode: z.enum(GAME_MODES).optional(),
  sort: z.enum(PROFILE_SORTS).default("created-newest"),
});

// The admin panel's list of Owners (#586, #833): a search of their Display names and emails, and a page.
export const adminOwnersQuerySchema = adminPageQuerySchema.extend({
  text: adminSearchSchema,
});

// The admin panel's list of Games (spec #654, #702): a Review or all, or the Games that fit no Genre (#712), Unreviewed
// when none is asked for; a search with the suggestions' matching, as long as a game may be; and a page (#832).
export const adminGamesQuerySchema = adminPageQuerySchema.extend({
  review: z.enum(GAME_FILTERS).default("unreviewed"),
  text: z.string().max(MAX_CHALLENGE_TEXT_LENGTH, GAME_TOO_LONG).default(""),
});

// What waits in the Catalog (spec #654): of the Game with this id alone, of the whole Catalog without one.
export const adminCatalogCountsQuerySchema = z.object({
  game: z.uuid(INVALID_ID).optional(),
});

// An Admin's Time check (#705): Counts or Doesn't count, for the time (whole seconds, more than 0, as a database integer)
// and the Variant the Admin saw. Beside them, Counts may carry the time and the Units it counts with as the Admin
// corrected them (ADR 0016, #839): a time like the one seen, and Units a whole number from 1 to a Counter's most. Either
// left out is the Challenge's own; Doesn't count counts nothing and takes no notice of them.
export const timeCheckBodySchema = z.object({
  result: z.enum(TIME_CHECK_RESULTS),
  seconds: z.number().int().min(1).max(2_147_483_647),
  winConditionId: z.uuid(INVALID_ID),
  countedSeconds: z.number().int().min(1).max(2_147_483_647).optional(),
  units: z.number().int().min(1).max(MAX_COUNT).optional(),
});

// An Admin's Review of a Game (#702) or of a Variant (#703): any of them, back to Unreviewed too.
export const reviewBodySchema = z.object({
  review: z.enum(REVIEWS),
});

// An Admin's fix of a Game's or a Variant's name (#704): trimmed, 1 to 80 characters like a Challenge's text; null
// clears it.
export const catalogNameBodySchema = z.object({
  name: z.string().trim().min(1, NAME_REQUIRED).max(MAX_CHALLENGE_TEXT_LENGTH, NAME_TOO_LONG).nullable(),
});

// An Admin's merge of a Game or a Variant (#707): the one it is merged into, which is kept.
export const catalogMergeBodySchema = z.object({
  into: z.uuid(INVALID_ID),
});

// An Admin's Expected time of a Variant (#706): whole minutes from 1 minute to 999 hours, in seconds; null removes
// it, which brings the median of the counted times back.
export const expectedTimeBodySchema = z.object({
  seconds: z.number(EXPECTED_TIME_OUT_OF_RANGE)
    .int(EXPECTED_TIME_OUT_OF_RANGE)
    .min(MIN_EXPECTED_SECONDS, EXPECTED_TIME_OUT_OF_RANGE)
    .max(MAX_EXPECTED_SECONDS, EXPECTED_TIME_OUT_OF_RANGE)
    .refine(seconds => seconds % 60 === 0, EXPECTED_TIME_OUT_OF_RANGE)
    .nullable(),
});

// An Admin's Countable choice of a Variant (ADR 0016, #838): Countable or not; null clears it, which gives it back to the
// rule.
export const countableBodySchema = z.object({
  countable: z.boolean().nullable(),
});

// A Genre's key as a request names it. Whether the list has it is the route's to check (`genreListNaming`, or an Admin's
// Genres of a Game in their write, `setGameGenres`): the list is in the database (ADR 0014, #835).
const genreKeySchema = z.string();

// An Admin's Genres of a Game (spec #655, #711): one to three keys of the list, each once; null hands the Game back to
// Winnies.
export const genresBodySchema = z.object({
  genres: z.array(genreKeySchema)
    .min(MIN_GENRES, GENRES_OUT_OF_RANGE)
    .max(MAX_GENRES, GENRES_OUT_OF_RANGE)
    .refine(eachOnce, LISTED_TWICE)
    .nullable(),
});

// A Genre of the list (ADR 0014, #836): the routes under `/api/admin/catalog/genres/[key]`. Whether the list has it is the
// route's to find out.
export const genreParamSchema = z.object({
  key: z.string().min(1),
});

// The Surprise (spec #655, #713). The hours it is drawn for: whole ones from `MIN_SURPRISE_HOURS` to
// `MAX_SURPRISE_HOURS`. The modal's stepper sends no other, so a refusal is `invalid`.
const surpriseHoursSchema = z.number().int().min(MIN_SURPRISE_HOURS).max(MAX_SURPRISE_HOURS);

// The Genres chosen for a Surprise: keys of the list, each once; none for a mix of all.
const surpriseGenresSchema = z.array(genreKeySchema)
  .refine(eachOnce, LISTED_TWICE)
  .default([]);

// Variants of a Surprise's list: 1 to 50, each once.
const surpriseListSchema = z.array(z.uuid(INVALID_ID))
  .min(1)
  .max(MAX_SURPRISE_CHALLENGES)
  .refine(eachOnce, LISTED_TWICE);

// Drawing a Surprise: the hours and the chosen Genres.
export const surpriseDrawBodySchema = z.object({
  hours: surpriseHoursSchema,
  genres: surpriseGenresSchema,
});

// Rerolling one Challenge of a Surprise: the draw's hours and Genres, the list's Variants, the one to replace and its
// Target as the dialog shows it (#840), 1 for no Counter and without one.
export const surpriseRerollBodySchema = z.object({
  hours: surpriseHoursSchema,
  genres: surpriseGenresSchema,
  listed: surpriseListSchema,
  replace: z.uuid(INVALID_ID),
  target: targetSchema.default(1),
});

// Asking for a Suggestion (#860): the chosen Genres, none for all, and the Variant shown last, none for the first.
export const suggestionBodySchema = z.object({
  genres: surpriseGenresSchema,
  last: z.uuid(INVALID_ID).optional(),
});

// Create Winnie with a Surprise: the hours it was drawn for, which name a Winnie without a name, its list in order and
// each one's Target as the dialog shows it (#840), in the list's order, 1 for no Counter; without them, none has one.
export const surpriseCreateSchema = z.object({
  hours: surpriseHoursSchema,
  winConditionIds: surpriseListSchema,
  targets: z.array(targetSchema).optional(),
}).refine(surprise => !surprise.targets || surprise.targets.length === surprise.winConditionIds.length, {
  path: ["targets"],
});

// A recorded Loss (#619). In a Gauntlet (spec #698) the Loss that takes the last Life carries the Owner's confirmation
// of the Reset (#735); any other Loss carries none.
export const lossBodySchema = z.object({
  confirmReset: z.boolean().optional(),
});

export const timerActionSchema = z.object({
  action: z.enum(["start", "stop", "reset"]),
});

// The Winnie's timer route. With a stop, `aloneSince` makes it the Pause of Still running? (#622): the alone-since
// moment the question showed, which the server takes only when it is the stored one.
export const winnieTimerActionSchema = timerActionSchema.extend({
  aloneSince: z.iso.datetime().optional(),
});

export const updateChallengeSchema = insertChallengeSchema
  .extend({
    // null is an empty Target: no Counter, stored as 0. Left out, the Target stays as it is.
    target: targetSchema.nullable(),
    pinned: z.boolean(),
    status: z.enum(CHALLENGE_STATUSES),
  })
  .partial()
  // Without this an empty body validates, and the handler writes nothing
  .refine(values => Object.keys(values).length > 0, NOTHING_TO_UPDATE);

export const reorderSchema = z.object({
  ids: z.array(z.uuid(INVALID_ID))
    .min(1, NOTHING_TO_REORDER)
    .refine(eachOnce, LISTED_TWICE),
});

export const counterSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("step"),
    // Matches adjustChallengeCount's 1 | -1: the server decides what a step
    // means, the client only says which way.
    delta: z.literal([1, -1]),
  }),
  z.object({
    op: z.literal("target"),
    // null is an empty Target: no Counter, stored as 0
    target: targetSchema.nullable(),
  }),
  z.object({
    // Absolute value instead of increments
    op: z.literal("set"),
    count: z.number().int().min(0, COUNT_NEGATIVE),
  }),
]);

export const themeBodySchema = z.object({
  theme: themePreferenceSchema,
});

export const motionBodySchema = z.object({
  reduceMotion: z.boolean(),
});

export const languageBodySchema = z.object({
  language: languageSchema,
});

export const lookBodySchema = z.object({
  look: lookSchema,
});

// What's new (#631): the version of the newest Release the dialog showed, or the Changelog's newest.
export const releaseSeenBodySchema = z.object({
  version: z.string().regex(RELEASE_VERSION),
});

// The Owner's Display name (#613).
export const displayNameBodySchema = z.object({
  name: displayNameSchema,
});

// The Avatar an Owner chooses on their Profile (#614).
export const avatarChoiceBodySchema = z.object({
  avatar: avatarChoiceSchema,
});

// The admin edit of a Challenge (#585): the Owner's edit's fields under the same rules, and Won. No pin: the panel
// leaves Pinned alone (spec #566, Out of Scope).
export const adminChallengeEditSchema = insertChallengeSchema
  .extend({
    target: targetSchema.nullable(),
    won: z.boolean(),
  })
  .partial()
  .refine(values => Object.keys(values).length > 0, NOTHING_TO_UPDATE);

// The admin rename of a Winnie (#585), under the Owner's rule for a name.
export const adminRenameSchema = z.object({
  name: winnieNameSchema,
});

// A Discord webhook as the Owner pastes it (#623): refused with `webhook-required`, `webhook-invite`,
// `webhook-not-discord` or `webhook-invalid` (the right start, a broken rest), read as its address and last four characters otherwise.
export const discordWebhookSchema = z.string().transform((value, context) => {
  const problem = discordWebhookProblem(value);
  const webhook = readDiscordWebhook(value);
  if (problem || !webhook) {
    context.addIssue({ code: "custom", message: problem ?? "webhook-not-discord" });
    return z.NEVER;
  }
  return webhook;
});

// Saving or replacing a Winnie's webhook, and the test message with one sent along (the Create Winnie dialog).
export const discordWebhookBodySchema = z.object({
  webhook: discordWebhookSchema,
});

// The test message with a webhook sent along (the Create Winnie dialog): the name typed so far names the Winnie (#633).
export const discordTestAlongSchema = discordWebhookBodySchema.extend({
  winnie: winnieNameSchema.optional(),
});

// The five switches of the Discord notifications: any of them.
export const discordSwitchesSchema = z.object({
  notifyWon: z.boolean().optional(),
  notifyComplete: z.boolean().optional(),
  notifyLoss: z.boolean().optional(),
  notifyGiveUp: z.boolean().optional(),
  notifyReset: z.boolean().optional(),
}).refine(body => Object.values(body).some(switched => switched !== undefined), NOTHING_TO_UPDATE);

// The Discord notifications sent with Create (#623): a webhook and its switches, each off unless sent.
export const createDiscordSchema = z.object({
  webhook: discordWebhookSchema,
  notifyWon: z.boolean().default(false),
  notifyComplete: z.boolean().default(false),
  notifyLoss: z.boolean().default(false),
  notifyGiveUp: z.boolean().default(false),
  notifyReset: z.boolean().default(false),
});

// Create Winnie's body. With a Surprise (spec #655, #713) it carries the drawn list, and its name may be empty: the
// Winnie is then named after the hours. Without one the name is required, as ever. The Discord notifications ride
// along (#623).
export const createWinnieBodySchema = insertWinnieSchema.extend({
  name: z.string().trim().max(MAX_WINNIE_NAME_LENGTH, NAME_TOO_LONG).optional(),
  discord: createDiscordSchema.optional(),
  surprise: surpriseCreateSchema.optional(),
})
  // A Standard Winnie takes no Lives of its own (spec #698): they belong to a Gauntlet
  .superRefine(refuseGauntletSettingOnStandard)
  .superRefine((body, context) => {
    if (!body.surprise && !body.name) {
      context.addIssue({
        code: "custom",
        path: ["name"],
        message: NAME_REQUIRED,
      });
    }
  });
