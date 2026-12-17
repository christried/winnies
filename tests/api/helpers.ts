import type { Review, TimeCheckResult } from "../../shared/constants";
import type { AdminCatalogCounts, AdminGame, AdminGameDetail, AdminTimeCheck, AdminTimeCheckGiven, AdminWinCondition, TimeCheckCounted } from "../../shared/utils/admin-catalog";
import type { AdminOwner } from "../../shared/utils/admin-owner";
import type { AdminListPage } from "../../shared/utils/admin-pages";
import type { AdminWinnie } from "../../shared/utils/admin-winnie";
import type { ApiErrorCode, FieldErrorCode } from "../../shared/utils/api-error";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import type { createTestDb } from "../support/db";
import type { StandInWebhook } from "../support/discord-stand-in";
import type { SignedInOwner } from "../support/owner";
import type { ProviderProfile, ProviderSignIn } from "../support/provider-sign-in";
import type { AssignmentRow, ChallengeRow, PlayerRow, TimerResponse, WinnieRow } from "../support/rows";
import { eq, sql } from "drizzle-orm";
import { expect } from "vitest";
import { challenge as challengeTable, winner, winnieDiscord, winnie as winnieTable } from "../../server/db/schema";
import { FIELD_ERROR_CODES } from "../../shared/utils/api-error";
import { standInWebhook } from "../support/discord-stand-in";
import { signInAsOwner } from "../support/owner";
import { discordPicture } from "../support/provider-sign-in";
import { api } from "./api";

// A timestamp as JSON carries it: a Date turned into an ISO-8601 string.
export const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

// serverNow is the raw text of Postgres's `select now()`, not an ISO string: a space instead of the T,
// microseconds, and the session's UTC offset. Date.parse reads it, which is all a client does with it.
export const SERVER_NOW = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d{1,6})?[+-]\d{2}$/;

// The one wait every sleeping case makes. A timer started before it and stopped after it has run at
// least this long, however loaded the machine is, so the lower bounds below come from this and
// never from the server.
export const MIN_RUN_MS = 2500;

export const NOT_SIGNED_IN = "not-signed-in";

// Fixtures: these call endpoints owned by other tickets to set state up. The helpers that read back
// assert the status of each request they make, so a broken setup fails where it happens.

/**
 * The raw request that creates a Winnie, for the tests that pin its answer.
 *
 * @param owner the Owner who creates it
 * @param body what to send, as is
 * @returns the raw response
 */
export function postWinnie(owner: SignedInOwner, body: unknown): Promise<Response> {
  return api("/api/winnies", { as: owner, method: "POST", json: body });
}

/**
 * Creates a Winnie and checks that it was created.
 *
 * @param owner the Owner who creates it
 * @param name the Winnie's name
 * @returns the created row (the Challenges come with a read, not with the creation)
 */
export async function createWinnie(owner: SignedInOwner, name = "Test Winnie"): Promise<Omit<WinnieRow, "challenges">> {
  const created = await postWinnie(owner, { name });
  expect(created.status).toBe(200);
  return created.json();
}

/**
 * The raw request that adds a Challenge, for the tests that pin its answer.
 *
 * @param owner the Owner who adds it, or nobody
 * @param winnieId the Winnie to add it to
 * @param body what to send, as is
 * @returns the raw response
 */
export function postChallenge(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/challenges`, { as: owner, method: "POST", json: body });
}

/**
 * Adds a Challenge and checks that it was added.
 *
 * @param owner the Owner who adds it
 * @param winnieId the Winnie to add it to
 * @param body what to send, as is
 * @returns the created row
 */
export async function createChallenge(owner: SignedInOwner, winnieId: string, body: unknown): Promise<ChallengeRow> {
  const created = await postChallenge(owner, winnieId, body);
  expect(created.status).toBe(200);
  return created.json();
}

// What the Owner sees on the Winnie: the Challenges in position order.
export async function readChallenges(owner: SignedInOwner, winnieId: string): Promise<ChallengeRow[]> {
  return (await readWinnie(owner, winnieId)).challenges;
}

/**
 * Reads a Winnie as its Owner and checks the status.
 *
 * @param owner the Owner who reads it
 * @param winnieId the Winnie to read
 * @returns the Winnie with its Challenges
 */
export async function readWinnie(owner: SignedInOwner, winnieId: string): Promise<WinnieRow> {
  const response = await api(`/api/winnies/${winnieId}`, { as: owner });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Picks a Challenge out of a read Winnie.
 *
 * @param winnie the Winnie as read
 * @param challengeId the Challenge to find
 * @returns the Challenge, or a thrown error when it is not on the Winnie
 */
export function findChallenge(winnie: WinnieRow, challengeId: string): ChallengeRow {
  const found = winnie.challenges.find(challenge => challenge.id === challengeId);
  if (!found)
    throw new Error(`Challenge ${challengeId} is not on the Winnie`);
  return found;
}

/**
 * Creates a Winnie and then its Challenges, in the given order.
 *
 * @param owner the Owner who creates them
 * @param inputs one body per Challenge; the result keeps the tuple's shape, so a test can destructure it
 * @param name the Winnie's name
 * @returns the Winnie as created, and the created Challenges
 */
export async function winnieWith<const T extends readonly { game: string; spec?: string; target?: number }[]>(owner: SignedInOwner, inputs: T, name = "Test Winnie") {
  const winnie = await createWinnie(owner, name);

  const challenges: ChallengeRow[] = [];
  for (const input of inputs)
    challenges.push(await createChallenge(owner, winnie.id, input));
  return { winnie, challenges: challenges as { -readonly [K in keyof T]: ChallengeRow } };
}

/**
 * Starts or stops a Challenge Timer as its Owner and checks the status.
 *
 * @param owner the Owner who runs it
 * @param challengeId the Challenge whose Timer it is
 * @param action what to do
 * @returns what the endpoint answered
 */
export async function challengeTimerOk(owner: SignedInOwner, challengeId: string, action: "start" | "stop"): Promise<TimerResponse> {
  const response = await api(`/api/challenges/${challengeId}/timer`, {
    as: owner,
    method: "POST",
    json: { action },
  });
  expect(response.status).toBe(200);
  return response.json();
}

// The stop stamp is at most the serverNow of the stop response, so the accumulated time cannot
// exceed the gap between the start stamp and that serverNow (rounded up, plus the rounding of the
// server's cast). Load widens both sides alike, so no tolerance needs tuning. A wrong unit
// (milliseconds) would be thousands.
export function expectSettledSeconds(accumulated: number, startedSince: string, stopServerNow: string): void {
  expect(accumulated).toBeGreaterThanOrEqual(Math.floor(MIN_RUN_MS / 1000));
  expect(accumulated).toBeLessThanOrEqual(Math.ceil((Date.parse(stopServerNow) - Date.parse(startedSince)) / 1000) + 1);
}

// What the API answers a refusal or an error with (spec #483): a code and its values, never a sentence. The code is
// the status message and `data.code`; Nitro repeats the status message as `message`, so nothing in the body is prose.
function expectCode(body: { statusMessage?: unknown; message?: unknown; data?: { code?: unknown } }, code: ApiErrorCode): void {
  expect(body.statusMessage).toBe(code);
  expect(body.message).toBe(code);
  expect(body.data?.code).toBe(code);
}

// A 422 from validation: the status, the code `invalid` and the field's code, all in the body. The Nitro error body
// carries `data` intact, so a field's code can be asserted by name; every entry of every field is a code.
export async function expectValidationError(response: Response, field: string, code: FieldErrorCode): Promise<void> {
  expect(response.status).toBe(422);
  const body = await response.json();
  expectCode(body, "invalid");
  expect(body.data.fieldErrors[field]).toContain(code);
  expect(FIELD_ERROR_CODES).toEqual(expect.arrayContaining(Object.values(body.data.fieldErrors).flat()));
}

// An error answer: the status and the code. Returns the body for a caller that checks more of it.
export async function expectError(response: Response, status: number, code: ApiErrorCode) {
  expect(response.status).toBe(status);
  const body = await response.json();
  expectCode(body, code);
  return body as { statusMessage: string; data?: unknown };
}

// The raw requests more than one file makes. Each takes nobody as the Owner too, for the tests of a signed-out call.

/**
 * Starts or stops a Winnie's Total Timer.
 *
 * @param owner the Owner who runs it, or nobody
 * @param winnieId the Winnie whose Total Timer it is
 * @param action what to do, as sent
 * @returns the raw response
 */
export function winnieTimer(owner: SignedInOwner | undefined, winnieId: string, action: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/timer`, {
    as: owner,
    method: "POST",
    json: { action },
  });
}

/**
 * Edits a Challenge.
 *
 * @param owner the Owner who edits it, or nobody
 * @param challengeId the Challenge to edit
 * @param body what to send, as is
 * @returns the raw response
 */
export function patchChallenge(owner: SignedInOwner | undefined, challengeId: string, body: unknown): Promise<Response> {
  return api(`/api/challenges/${challengeId}`, { as: owner, method: "PATCH", json: body });
}

/**
 * Duplicates a Challenge.
 *
 * @param owner the Owner who duplicates it, or nobody
 * @param challengeId the Challenge to copy
 * @returns the raw response
 */
export function duplicateChallenge(owner: SignedInOwner | undefined, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/duplicate`, { as: owner, method: "POST" });
}

/**
 * Sets a Challenge's count through the Counter's route.
 *
 * @param owner the Owner who counts
 * @param challengeId the Challenge to count
 * @param count the count to set
 * @returns the raw response
 */
export function setCount(owner: SignedInOwner, challengeId: string, count: number): Promise<Response> {
  return api(`/api/challenges/${challengeId}/counter`, {
    as: owner,
    method: "PATCH",
    json: { op: "set", count },
  });
}

/**
 * Changes a Winnie's own settings through its update: its name, Track losses, Players, its Game Mode and Lives.
 *
 * @param owner the Owner whose Winnie it is, or nobody
 * @param winnieId the Winnie to change
 * @param body what to send, as is
 * @returns the raw response
 */
export function patchWinnie(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, { as: owner, method: "PATCH", json: body });
}

/** The Discord notifications' switches a test sets. */
export interface DiscordSwitchesSent {
  notifyWon?: boolean;
  notifyComplete?: boolean;
  notifyLoss?: boolean;
  notifyGiveUp?: boolean;
  notifyReset?: boolean;
}

/**
 * Saves a webhook of the Discord stand-in on a Winnie and sets its switches.
 *
 * @param owner the Owner whose Winnie it is
 * @param winnieId the Winnie
 * @param switches the switches to set
 * @returns the stand-in's webhook, whose posts a test reads
 */
export async function withWebhook(owner: SignedInOwner, winnieId: string, switches: DiscordSwitchesSent): Promise<StandInWebhook> {
  const webhook = standInWebhook();
  const saved = await api(`/api/winnies/${winnieId}/discord`, {
    as: owner,
    method: "PUT",
    json: { webhook: webhook.url },
  });
  expect(saved.status).toBe(200);
  const switched = await api(`/api/winnies/${winnieId}/discord`, { as: owner, method: "PATCH", json: switches });
  expect(switched.status).toBe(200);
  return webhook;
}

/**
 * Switches a Winnie's Loss tracking on or off.
 *
 * @param owner the Owner whose Winnie it is
 * @param winnieId the Winnie to switch
 * @param trackLosses whether it tracks Losses
 * @returns the raw response
 */
export function setTrackLosses(owner: SignedInOwner, winnieId: string, trackLosses: boolean): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, {
    as: owner,
    method: "PATCH",
    json: { trackLosses },
  });
}

/**
 * Records one Loss on a Challenge.
 *
 * @param owner the Owner who records it, or nobody
 * @param challengeId the Challenge that was lost
 * @param body what the Loss carries: the Owner's confirmation of the Reset (spec #698); none sends no body, as before
 * @param body.confirmReset whether the Owner confirmed the Loss that takes a Gauntlet's last Life
 * @returns the raw response
 */
export function recordLoss(owner: SignedInOwner | undefined, challengeId: string, body?: { confirmReset: boolean }): Promise<Response> {
  return api(`/api/challenges/${challengeId}/loss`, {
    as: owner,
    method: "POST",
    ...(body && { json: body }),
  });
}

/**
 * Takes one Loss back, as the toast's Undo does.
 *
 * @param owner the Owner who takes it back, or nobody
 * @param challengeId the Challenge whose Loss it was
 * @returns the raw response
 */
export function undoLoss(owner: SignedInOwner | undefined, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/loss`, { as: owner, method: "DELETE" });
}

/**
 * Deletes a Challenge.
 *
 * @param owner the Owner who deletes it, or nobody
 * @param challengeId the Challenge to delete
 * @returns the raw response
 */
export function deleteChallenge(owner: SignedInOwner | undefined, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}`, { as: owner, method: "DELETE" });
}

/**
 * Gives a Winnie up (spec #165).
 *
 * @param owner the Owner who gives it up, or nobody
 * @param winnieId the Winnie to give up
 * @returns the raw response
 */
export function giveUp(owner: SignedInOwner | undefined, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/give-up`, { as: owner, method: "POST" });
}

/**
 * Picks a Given up Winnie up again (spec #165).
 *
 * @param owner the Owner who picks it up, or nobody
 * @param winnieId the Winnie to pick up again
 * @returns the raw response
 */
export function pickUp(owner: SignedInOwner | undefined, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/pick-up`, { as: owner, method: "POST" });
}

/**
 * The Owner's Winnies as the list answers them.
 *
 * @param owner the Owner whose list it is
 * @returns the listed Winnies
 */
export async function listWinnies(owner: SignedInOwner): Promise<{ id: string; name: string }[]> {
  return (await api("/api/winnies", { as: owner })).json();
}

/**
 * The Owner as a browser that keeps what the server sets: an answer's cookies replace the ones it holds.
 * @param owner the Owner, whose `headers` hold the cookies so far
 * @param response an answer to that Owner
 * @returns the Owner with the cookies a browser would send next
 */
export function afterResponse(owner: SignedInOwner, response: Response): SignedInOwner {
  const jar = new Map<string, string>();
  for (const pair of (owner.headers.get("cookie") ?? "").split("; ").filter(Boolean))
    jar.set(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1));
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";")[0]!;
    jar.set(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1));
  }
  const headers = new Headers(owner.headers);
  headers.set("cookie", [...jar].map(([name, value]) => `${name}=${value}`).join("; "));
  return { ...owner, headers };
}

/**
 * Asks for a page of one of the admin panel's lists (#832) and checks it is answered.
 * @param admin the Admin who reads it
 * @param path the list's route
 * @param query what to send, as is: the page, the size, and the list's own search and filters
 * @returns the page
 */
export async function readAdminPage<Row>(admin: SignedInOwner, path: string, query: Record<string, string> = {}): Promise<AdminListPage<Row>> {
  const response = await api(`${path}?${new URLSearchParams(query)}`, { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Every row of one of the admin panel's lists (#832), read in pages of 50 in the list's order. The test database is
 * written by other test files meanwhile, which moves rows between pages: while the total changes between two pages, or
 * the rows read are not the total, the read begins again, so it skips no row.
 * @param admin the Admin who reads it
 * @param path the list's route
 * @param query the list's own search and filters
 * @returns the rows of every page
 */
export async function readAdminList<Row>(admin: SignedInOwner, path: string, query: Record<string, string> = {}): Promise<Row[]> {
  for (let attempt = 0; attempt < 30; attempt++) {
    const first = await readAdminPage<Row>(admin, path, { ...query, size: "50" });
    const rows = [...first.rows];
    let steady = true;
    for (let page = 2; page <= Math.ceil(first.total / 50); page++) {
      const next = await readAdminPage<Row>(admin, path, {
        ...query,
        size: "50",
        page: String(page),
      });
      if (next.total !== first.total) {
        steady = false;
        break;
      }
      rows.push(...next.rows);
    }
    if (steady && rows.length === first.total)
      return rows;
  }
  throw new Error(`${path} never held still`);
}

/**
 * Expects one of the admin panel's lists in pages (#832) with more than 25 rows: 10 a page at first, 25 or 50 when
 * asked, the last page for one past the end, each with the list's total, and any other size or page refused.
 * @param admin the Admin who reads it
 * @param path the list's route
 */
export async function expectAdminPages(admin: SignedInOwner, path: string) {
  const first = await readAdminPage<{ id: string }>(admin, path);
  expect(first.page).toBe(1);
  expect(first.total).toBeGreaterThan(25);
  expect(first.rows).toHaveLength(10);

  const second = await readAdminPage<{ id: string }>(admin, path, { page: "2" });
  expect(second.page).toBe(2);
  expect(second.rows).toHaveLength(10);

  expect((await readAdminPage(admin, path, { size: "25" })).rows).toHaveLength(25);
  const wide = await readAdminPage(admin, path, { size: "50" });
  expect(wide.rows).toHaveLength(Math.min(50, wide.total));

  // One past the end is the last page, which the answer names out of its own total
  const past = await readAdminPage(admin, path, { size: "10", page: "1000000" });
  expect(past.page).toBe(Math.ceil(past.total / 10));
  expect(past.rows.length).toBeGreaterThan(0);

  for (const query of [
    "size=20",
    "size=ten",
    "page=0",
    "page=1.5",
  ])
    await expectError(await api(`${path}?${query}`, { as: admin }), 400, "invalid");
}

/**
 * The newest rows of one of the admin panel's lists that is newest first (#832), the Winnies or the Owners: its pages of
 * 50 from the first, until every row asked for has been read. The test database holds every earlier run's rows too, so
 * the list is read only as far as the test needs: a row made after one of these pushes the rows down, which reads one
 * twice and skips none; a row deleted meanwhile can skip one, and then the read begins again.
 * @param admin the Admin who reads it
 * @param path the list's route
 * @param through the ids of the rows to read up to; a row the test made before the ones it looks for lets it check
 *   that those are not listed
 * @returns the rows read, each once, in the list's order
 */
export async function adminRowsThrough<Row extends { id: string }>(admin: SignedInOwner, path: string, through: string[]): Promise<Row[]> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const rows = new Map<string, Row>();
    for (let page = 1; page <= 10; page++) {
      const read = await readAdminPage<Row>(admin, path, {
        size: "50",
        page: String(page),
      });
      for (const row of read.rows) {
        if (!rows.has(row.id))
          rows.set(row.id, row);
      }
      if (through.every(id => rows.has(id))) {
        return [
          ...rows.values(),
        ];
      }
      if (read.page < page)
        break;
    }
  }
  throw new Error(`${path} lists not every one of ${through.join(", ")}`);
}

/**
 * The admin panel's list of Winnies, as an Admin reads it, as far as the test needs (`adminRowsThrough`).
 * @param admin the Admin who reads it
 * @param through the Winnies to read up to
 * @returns the Winnies read, the newest first
 */
export function listAdminWinnies(admin: SignedInOwner, through: string[]): Promise<AdminWinnie[]> {
  return adminRowsThrough<AdminWinnie>(admin, "/api/admin/winnies", through);
}

/**
 * The admin panel's list of Owners, as an Admin reads it, as far as the test needs (`adminRowsThrough`).
 * @param admin the Admin who reads it
 * @param through the Owners to read up to
 * @returns the Owners read, the newest first
 */
export function listAdminOwners(admin: SignedInOwner, through: string[]): Promise<AdminOwner[]> {
  return adminRowsThrough<AdminOwner>(admin, "/api/admin/owners", through);
}

/**
 * Someone as a provider knows them, under an id and an email no other test uses.
 * @param provider where they have the account
 * @param name the display name there
 * @param email the email there, when it is someone else's too
 * @returns the provider's profile
 */
export function person(provider: SignInProvider, name: string, email?: string): ProviderProfile {
  const unique = crypto.randomUUID();
  const id = BigInt(`0x${unique.replaceAll("-", "").slice(0, 15)}`).toString();
  return {
    id,
    email: email ?? `${unique}@winnies.test`,
    emailVerified: true,
    name,
    picture: provider === "discord"
      ? discordPicture(id, "a1b2c3")
      : `https://static-cdn.jtvnw.net/jtv_user_pictures/${unique}-profile_image-300x300.png`,
  };
}

/**
 * The Owner the server under test sees behind a sign-in's cookies.
 * @param signedIn how the sign-in ended
 * @returns the Owner, or null for a browser that is not signed in
 */
export async function ownerOf(signedIn: ProviderSignIn): Promise<{ id: string; name: string; image: string; email: string } | null> {
  const response = await api("/api/auth/get-session", { as: signedIn });
  expect(response.status).toBe(200);
  return (await response.json())?.user ?? null;
}

/**
 * A Winnie's Discord row as the database holds it (#623): the sealed webhook, its switches, the failures in a row, the
 * pause and Discord's last answer, which no answer of the API carries whole.
 * @param db the test file's database (`createTestDb`)
 * @param winnieId the Winnie
 * @returns the row, or undefined when the Winnie has no webhook
 */
export async function storedDiscordRow(db: ReturnType<typeof createTestDb>["db"], winnieId: string) {
  const [row] = await db.select().from(winnieDiscord).where(eq(winnieDiscord.winnieId, winnieId));
  return row;
}

// Texts that differ only where the key does not look, and texts that have to stay a Game or a Variant of their
// own: the migrations' SQL (`catalog_key()`) has to make the same keys as `catalogKey` for all of them.
export const KEYED_TEXTS = [
  "Pokémon",
  "POKEMON",
  "Assassin's Creed",
  "Assassin’s Creed",
  "Counter-Strike 2",
  "  Elden   Ring ",
  "Ｓｕｐｅｒ　Ｍａｒｉｏ",
  "Tom Clancy’s Rainbow Six® Siege",
  "Half-Life²",
  "Ōkami",
  "Việt Nam",
  "Straße",
  "ΟΔΥΣΣΕΑΣ",
  "Ведьмак 3",
  "ゼルダの伝説",
  "ポケモン",
  "메이플스토리",
  "لعبة ٣",
  "हिन्दी",
  "🎮🏆",
  " ?!? ",
];

/**
 * A word no other test's game or Variant has, of letters only, so it is one word of a key: the Catalog is one
 * for the whole run.
 * @returns a word of lower-case letters
 */
export function uniqueWord(): string {
  return `q${crypto.randomUUID().slice(0, 8).replace(/\d/g, digit => "ghijklmnop"[Number(digit)]!)}`;
}

/**
 * The Game suggestions for a typed text, as an Owner asks for them (spec #213): the names of the Games a word of whose
 * key starts with each typed word, the most played first.
 * @param owner the Owner who types
 * @param text what they typed
 * @returns the Games' names, in the order the server answers them
 */
export async function suggestGames(owner: SignedInOwner, text: string): Promise<string[]> {
  const response = await api(`/api/catalog/games?text=${encodeURIComponent(text)}`, { as: owner });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * The Variant suggestions for a game and a typed text, as an Owner asks for them (spec #213, #680): the names of
 * the Variants of the Game the game's key leads to, the most played first.
 * @param owner the Owner who types
 * @param game the game in the Challenge's game field
 * @param text what they typed in the Variant field; none asks for the Game's top ones
 * @returns the Variants' names, in the order the server answers them
 */
export async function suggestWinConditions(owner: SignedInOwner, game: string, text?: string): Promise<string[]> {
  const query = new URLSearchParams({
    game,
    ...(text === undefined
      ? {}
      : { text }),
  });
  const response = await api(`/api/catalog/win-conditions?${query}`, { as: owner });
  expect(response.status).toBe(200);
  return response.json();
}

// Players (spec #481): the Bench's add, rename and remove, under the Winnie. Each answers the Winnie's Players in the order
// they were added.

/**
 * Wins a Challenge with its Win toggle and checks that it was Won.
 *
 * @param owner its Owner
 * @param challengeId the Challenge
 * @returns the raw response
 */
export async function win(owner: SignedInOwner, challengeId: string): Promise<Response> {
  const response = await patchChallenge(owner, challengeId, { status: "won" });
  expect(response.status).toBe(200);
  return response;
}

/**
 * Un-wins a Challenge with its Win toggle and checks that it was Open again.
 *
 * @param owner its Owner
 * @param challengeId the Challenge
 */
export async function unwin(owner: SignedInOwner, challengeId: string): Promise<void> {
  expect((await patchChallenge(owner, challengeId, { status: "todo" })).status).toBe(200);
}

/**
 * A Winnie with three Open Challenges (Elden Ring, Celeste, and Super Mario 64 with a Target of 3) and two Players on
 * its Bench, Chris and Lars.
 *
 * @param owner the Owner
 * @returns the Winnie, its Challenges and its Players
 */
export async function teamWinnie(owner: SignedInOwner) {
  const { winnie, challenges } = await winnieWith(owner, [
    { game: "Elden Ring" },
    { game: "Celeste" },
    { game: "Super Mario 64", target: 3 },
  ], "Team night");
  const chris = await addPlayer(owner, winnie.id, "Chris");
  const lars = await addPlayer(owner, winnie.id, "Lars");
  return { winnie, challenges, chris, lars };
}

/**
 * Adds a Player to a Winnie.
 *
 * @param owner the Owner who adds them, or nobody
 * @param winnieId the Winnie
 * @param body what to send, as is (`{ name }`)
 * @returns the raw response
 */
export function postPlayer(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/players`, { as: owner, method: "POST", json: body });
}

/**
 * Adds a Player and checks that they were added.
 *
 * @param owner the Owner who adds them
 * @param winnieId the Winnie
 * @param name the Player's name
 * @returns the added Player, as the answer lists them
 */
export async function addPlayer(owner: SignedInOwner, winnieId: string, name: string): Promise<PlayerRow> {
  const response = await postPlayer(owner, winnieId, { name });
  expect(response.status).toBe(200);
  const players: PlayerRow[] = await response.json();
  return players.at(-1)!;
}

/**
 * Renames a Player.
 *
 * @param owner the Owner who renames them, or nobody
 * @param winnieId the Winnie the Player is on
 * @param playerId the Player
 * @param body what to send, as is (`{ name }`)
 * @returns the raw response
 */
export function patchPlayer(owner: SignedInOwner | undefined, winnieId: string, playerId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/players/${playerId}`, { as: owner, method: "PATCH", json: body });
}

/**
 * Removes a Player.
 *
 * @param owner the Owner who removes them, or nobody
 * @param winnieId the Winnie the Player is on
 * @param playerId the Player
 * @returns the raw response
 */
export function deletePlayer(owner: SignedInOwner | undefined, winnieId: string, playerId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/players/${playerId}`, { as: owner, method: "DELETE" });
}

/**
 * Puts a Player or All on a Challenge or on the Bench (spec #481, #683, #684).
 *
 * @param owner the Owner who puts them, or nobody
 * @param winnieId the Winnie the Player is on
 * @param body what to send, as is (`{ player, target, mode, from }`: the Player's id or `"all"`, a Challenge's id or
 *   `"bench"`, `add`, `move` or `remove`, and the Challenge a move leaves)
 * @returns the raw response
 */
export function postAssign(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/assign`, { as: owner, method: "POST", json: body });
}

/** How an assign puts a Player or All (#684): adds them, moves them from one Challenge, or takes them off one. */
export interface AssignMode {
  mode?: "add" | "move" | "remove";
  from?: string;
}

/**
 * Puts a Player or All on a Challenge or on the Bench and checks that the server took it.
 *
 * @param owner the Owner who puts them
 * @param winnieId the Winnie the Player is on
 * @param player the Player's id, or `"all"`
 * @param target the Challenge's id, or `"bench"`
 * @param how the mode and the Challenge a move leaves; none is an add
 * @returns the Winnie's assignments, as the answer lists them
 */
export async function putOn(owner: SignedInOwner, winnieId: string, player: string, target: string, how: AssignMode = {}): Promise<AssignmentRow[]> {
  return (await assignAnswer(owner, winnieId, player, target, how)).assignments;
}

/**
 * Puts a Player or All somewhere, as `putOn`, and answers the whole answer.
 *
 * @param owner the Owner who puts them
 * @param winnieId the Winnie the Player is on
 * @param player the Player's id, or `"all"`
 * @param target the Challenge's id, or `"bench"`
 * @param how the mode and the Challenge a move leaves; none is an add
 * @returns the Winnie's assignments and the Challenges that have All
 */
export async function assignAnswer(owner: SignedInOwner, winnieId: string, player: string, target: string, how: AssignMode = {}): Promise<{ assignments: AssignmentRow[]; all: string[] }> {
  const response = await postAssign(owner, winnieId, { player, target, ...how });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Who won a Challenge, as the database keeps it (spec #481): the Players on it at its Won, with their names then. The
 * reads carry it as the Winners (#799, `winners.test.ts`) only while Players is on; this reads it whatever the switch.
 * @param db the test file's database (`createTestDb`)
 * @param challengeId the Challenge
 * @returns each winner's Player (null once removed) and name, by name
 */
export async function storedWinners(db: ReturnType<typeof createTestDb>["db"], challengeId: string) {
  const rows = await db.select({ playerId: winner.playerId, name: winner.name }).from(winner).where(eq(winner.challengeId, challengeId));
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Switches a Winnie's Players, or its "several at once", on or off.
 * @param owner the Owner
 * @param winnieId the Winnie
 * @param switches the switches to set
 * @param switches.playersOn the Players switch
 * @param switches.severalAtOnce "A Player can be on several Challenges at once"
 */
export async function setPlayerSwitches(owner: SignedInOwner, winnieId: string, switches: { playersOn?: boolean; severalAtOnce?: boolean }) {
  const response = await api(`/api/winnies/${winnieId}`, { as: owner, method: "PATCH", json: switches });
  expect(response.status).toBe(200);
}

/**
 * A Winnie with Players on, "several at once" on, three Players and four Challenges: Lars and Chris on Elden Ring (in
 * that order), All on Cuphead, Steffi on Celeste.
 * @param owner the Owner
 * @returns the Winnie, its Challenges and its Players
 */
export async function teamOnShare(owner: SignedInOwner) {
  const { winnie, challenges } = await winnieWith(owner, [
    { game: "Elden Ring" },
    { game: "Cuphead" },
    { game: "Celeste" },
    { game: "Hades" },
  ], "Team night");
  const [elden, cuphead, celeste] = challenges;
  await setPlayerSwitches(owner, winnie.id, { playersOn: true, severalAtOnce: true });
  const chris = await addPlayer(owner, winnie.id, "Chris");
  const lars = await addPlayer(owner, winnie.id, "Lars");
  const steffi = await addPlayer(owner, winnie.id, "Big Steffi");
  await putOn(owner, winnie.id, lars.id, elden.id);
  await putOn(owner, winnie.id, chris.id, elden.id);
  await putOn(owner, winnie.id, steffi.id, celeste.id);
  await putOn(owner, winnie.id, "all", cuphead.id);
  return {
    winnie,
    challenges,
    chris,
    lars,
    steffi,
  };
}

/** The answer of the Loss that is the Reset (spec #698): the Challenge that ended the Run, the Run it ended and the Winnie after it. */
export type ResetAnswer = ChallengeRow & { endedRun: number; winnie: WinnieRow; serverNow: string };

/**
 * Creates a Gauntlet and checks that it was created.
 * @param owner its Owner
 * @param settings its Lives, Per Challenge and any other setting
 * @returns the created row
 */
export async function createGauntlet(owner: SignedInOwner, settings: Record<string, unknown> = {}): Promise<WinnieRow> {
  const created = await postWinnie(owner, { name: "Kitty vs. the world", gameMode: "gauntlet", ...settings });
  expect(created.status).toBe(200);
  return created.json();
}

/**
 * Records a Loss and checks that it went through.
 * @param owner the Owner
 * @param challengeId the Challenge lost
 * @returns the Challenge as it stands after it
 */
export async function lose(owner: SignedInOwner, challengeId: string): Promise<ChallengeRow> {
  const response = await recordLoss(owner, challengeId);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Confirms the Loss that is a Gauntlet's Reset and checks that it went through.
 * @param owner the Owner
 * @param challengeId the Challenge that takes the last Life
 * @returns what the Reset answers
 */
export async function confirmReset(owner: SignedInOwner, challengeId: string): Promise<ResetAnswer> {
  const response = await recordLoss(owner, challengeId, { confirmReset: true });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Sets a Challenge Timer's banked time and whether it runs, as if it had run that long: no test waits for minutes.
 * @param db the test database
 * @param challengeId the Challenge whose timer it is
 * @param accumulatedSeconds its banked time
 * @param runningForSeconds how long it has been running since, or null for paused
 */
export async function timerAt(db: ReturnType<typeof createTestDb>["db"], challengeId: string, accumulatedSeconds: number, runningForSeconds: number | null) {
  await db.update(challengeTable).set({
    accumulatedSeconds,
    status: "active",
    runningSince: runningForSeconds === null
      ? null
      : sql`now() - make_interval(secs => ${runningForSeconds})`,
  }).where(eq(challengeTable.id, challengeId));
}

/**
 * Sets the Total Timer's banked time, running since a minute ago.
 * @param db the test database
 * @param winnieId the Winnie
 * @param accumulatedSeconds its banked time
 */
export async function totalRunningAt(db: ReturnType<typeof createTestDb>["db"], winnieId: string, accumulatedSeconds: number) {
  await db.update(winnieTable).set({
    totalAccumulatedSeconds: accumulatedSeconds,
    totalRunningSince: sql`now() - make_interval(secs => 60)`,
  }).where(eq(winnieTable.id, winnieId));
}

// The admin panel's Catalog (spec #654), as an Admin reads and reviews it.

/**
 * A Game as its page in the admin panel reads it (#703).
 * @param admin the Admin who reads it
 * @param gameId the Game
 * @returns the Game, its spellings and its Variants
 */
export async function readAdminGame(admin: SignedInOwner, gameId: string): Promise<AdminGameDetail> {
  const response = await api(`/api/admin/catalog/games/${gameId}`, { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * A Variant as its Game's page shows it (#703).
 * @param admin the Admin who reads it
 * @param seen a Challenge of it: its Game's and its Variant's ids
 * @param seen.gameId its Game
 * @param seen.winConditionId the Variant
 * @returns the Variant's row
 */
export async function winConditionOf(admin: SignedInOwner, { gameId, winConditionId }: { gameId: string; winConditionId: string }): Promise<AdminWinCondition> {
  return (await readAdminGame(admin, gameId)).winConditions.find(one => one.id === winConditionId)!;
}

/**
 * Asks for a page of the admin panel's list of Games (#702, #832) and checks it is answered: 50 a page, unless the query
 * says otherwise.
 * @param admin the Admin who reads it
 * @param query the Review, the search, the page and its size
 * @param query.review the Review of the Games listed, or `all`
 * @param query.text the search
 * @param query.page the page, the first being 1
 * @param query.size the rows a page shows
 * @returns the page
 */
export function listGames(admin: SignedInOwner, query: { review?: string; text?: string; page?: string; size?: string } = {}): Promise<AdminListPage<AdminGame>> {
  return readAdminPage<AdminGame>(admin, "/api/admin/catalog/games", { size: "50", ...query });
}

/**
 * Asks what waits in the Catalog, as the admin panel's nav counts it (#702, #703, #705), or of one Game.
 * @param admin the Admin who asks
 * @param query what to send, as is (`{ game }`)
 * @returns the raw response
 */
export function askCatalogCounts(admin: SignedInOwner, query: Record<string, string> = {}): Promise<Response> {
  return api(`/api/admin/catalog/counts?${new URLSearchParams(query)}`, { as: admin });
}

/**
 * What of one Game waits in the Catalog, counted as the admin panel's nav counts the whole Catalog (#702, #703, #705).
 * Every test file writes to the one Catalog at the same time, so a test reads the counts of a Game of its own: the whole
 * Catalog's move under a write can't be told from the others'.
 * @param admin the Admin who reads it
 * @param gameId the Game
 * @returns each count by its name
 */
export async function catalogCounts(admin: SignedInOwner, gameId: string): Promise<AdminCatalogCounts> {
  const response = await askCatalogCounts(admin, { game: gameId });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Asks to give a Game or a Variant a Review, as an Admin (#702, #703).
 * @param admin the Admin
 * @param what the Game's or the Variant's address in the admin API, with its id
 * @param review the Review, or whatever is to be refused
 * @returns the answer
 */
export function askReview(admin: SignedInOwner, what: string, review: unknown): Promise<Response> {
  return api(`/api/admin/catalog/${what}`, {
    as: admin,
    method: "PATCH",
    json: { review },
  });
}

/**
 * Gives a Game or a Variant a Review, as an Admin, and checks it is given (#702, #703).
 * @param admin the Admin
 * @param what the Game's or the Variant's address in the admin API, with its id
 * @param given the Review
 * @returns the answer's body
 */
export async function giveReview(admin: SignedInOwner, what: string, given: Review) {
  const response = await askReview(admin, what, given);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Sets or removes a Variant's Expected time as an Admin (#706).
 * @param admin the Admin
 * @param winConditionId the Variant
 * @param seconds the time, null to remove it, or whatever is to be refused
 * @returns the answer
 */
export function setExpectedTime(admin: SignedInOwner, winConditionId: string, seconds: unknown): Promise<Response> {
  return api(`/api/admin/catalog/win-conditions/${winConditionId}/expected-time`, {
    as: admin,
    method: "PUT",
    json: { seconds },
  });
}

/**
 * Sets a Variant's Countable as an Admin, or clears the choice with null (#838).
 * @param admin the Admin
 * @param winConditionId the Variant
 * @param countable the choice, null to clear it, or whatever is to be refused
 * @returns the answer
 */
export function setCountable(admin: SignedInOwner, winConditionId: string, countable: unknown): Promise<Response> {
  return api(`/api/admin/catalog/win-conditions/${winConditionId}/countable`, {
    as: admin,
    method: "PUT",
    json: { countable },
  });
}

/**
 * Sets a Game's Genres as an Admin, or hands the Game back to Winnies with null (spec #655, #711).
 * @param admin the Admin
 * @param gameId the Game
 * @param genres the Genre keys, null to hand it back, or whatever is to be refused
 * @returns the answer
 */
export function setGenres(admin: SignedInOwner, gameId: string, genres: unknown): Promise<Response> {
  return api(`/api/admin/catalog/games/${gameId}/genres`, {
    as: admin,
    method: "PUT",
    json: { genres },
  });
}

// The Time checks (spec #654, #705), as an Owner and an Admin come to them: the Time checks' and the merges' tests (#707).

/**
 * Wins a Challenge with a time, as its Owner: the time banked on its Challenge Timer, then Won.
 * @param db the test database
 * @param owner its Owner
 * @param challengeId the Challenge
 * @param seconds its time
 */
export async function winWith(db: ReturnType<typeof createTestDb>["db"], owner: SignedInOwner, challengeId: string, seconds: number) {
  await timerAt(db, challengeId, seconds, null);
  expect((await patchChallenge(owner, challengeId, { status: "won" })).status).toBe(200);
}

/**
 * Every open Time check, read a page at a time, in the list's order.
 * @param admin the Admin who reads them
 * @returns the rows of every page
 */
export function allTimeChecks(admin: SignedInOwner): Promise<AdminTimeCheck[]> {
  return readAdminList<AdminTimeCheck>(admin, "/api/admin/catalog/time-checks");
}

/**
 * The open Time checks of a test's own Games, those whose game has its word, in the list's order.
 * @param admin the Admin who reads them
 * @param word the test's word
 * @returns its rows
 */
export async function timeChecksOf(admin: SignedInOwner, word: string): Promise<AdminTimeCheck[]> {
  return (await allTimeChecks(admin)).filter(row => row.game.includes(word));
}

/**
 * Gives a Time check, for the time and Variant the Admin saw, with the Admin's corrections if any (#839).
 * @param admin the Admin
 * @param seen the Time check as the list showed it
 * @param result Counts or Doesn't count
 * @param counted the corrected time and Units it counts with; none sends none
 * @param counted.seconds the time counted, sent as `countedSeconds`
 * @param counted.units the Units counted
 * @returns the answer
 */
export function checkTime(admin: SignedInOwner, seen: Pick<AdminTimeCheck, "id" | "seconds" | "winConditionId">, result: unknown, counted?: { seconds?: unknown; units?: unknown }): Promise<Response> {
  return api(`/api/admin/catalog/time-checks/${seen.id}`, {
    as: admin,
    method: "PATCH",
    json: {
      result,
      seconds: seen.seconds,
      winConditionId: seen.winConditionId,
      ...(counted && { countedSeconds: counted.seconds, units: counted.units }),
    },
  });
}

/**
 * Gives a Time check and checks it is given.
 * @param admin the Admin
 * @param seen the Time check as the list showed it
 * @param result Counts or Doesn't count
 * @param counted the corrected time and Units it counts with (#839); none sends none
 * @returns the answer
 */
export async function giveTimeCheck(admin: SignedInOwner, seen: Pick<AdminTimeCheck, "id" | "seconds" | "winConditionId">, result: TimeCheckResult, counted?: TimeCheckCounted): Promise<AdminTimeCheckGiven> {
  const response = await checkTime(admin, seen, result, counted);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Wins a Challenge with a time as its Owner, and gives its Time check as an Admin.
 * @param db the test database
 * @param admin the Admin
 * @param owner the Challenge's Owner
 * @param challengeId the Challenge
 * @param seconds its time
 * @param result Counts or Doesn't count
 */
export async function winAndCheck(db: ReturnType<typeof createTestDb>["db"], admin: SignedInOwner, owner: SignedInOwner, challengeId: string, seconds: number, result: TimeCheckResult) {
  await winWith(db, owner, challengeId, seconds);
  const seen = (await allTimeChecks(admin)).find(row => row.id === challengeId);
  await giveTimeCheck(admin, seen!, result);
}

// The Catalog as a test makes it: the Surprise's and the Genres' tests (#713, #858).

/** A Variant of the Catalog a test made: its Game's and its own id, and the Game's name. */
export interface Made {
  gameId: string;
  winConditionId: string;
  game: string;
}

/**
 * Plays a Variant of a fresh Game, and gives it what the test asks of the Catalog as an Admin.
 * @param admin the Admin
 * @param game the Game's name, made unique
 * @param more what the Catalog holds of it
 * @param more.of a Game made before, whose Variant this one is instead of a fresh Game's
 * @param more.winCondition the Variant as played; none unless given
 * @param more.review the Variant's Review, which an Approved one gives its Game too; Approved unless given
 * @param more.gameReview the Game's Review, given after the Variant's; as the Variant gives it unless given
 * @param more.seconds its Expected time; none for null; an hour unless given
 * @param more.genres its Game's Genres; none unless given
 * @param more.countable an Admin's Countable choice; none unless given
 * @param more.player who plays it; a fresh Owner unless given
 * @returns the made records
 */
export async function catalogued(admin: SignedInOwner, game: string, more: {
  of?: Made;
  winCondition?: string;
  review?: "approved" | "rejected" | "unreviewed";
  gameReview?: "approved" | "rejected" | "unreviewed";
  seconds?: number | null;
  genres?: string[];
  countable?: boolean;
  player?: SignedInOwner;
} = {}): Promise<Made> {
  const name = more.of?.game ?? `${game} ${uniqueWord()}`;
  const { challenges: [played] } = await winnieWith(more.player ?? await signInAsOwner(), [
    { game: name, spec: more.winCondition ?? "" },
  ]);
  const made = { gameId: played.gameId, winConditionId: played.winConditionId, game: name };

  const review = more.review ?? "approved";
  if (review !== "unreviewed")
    await giveReview(admin, `win-conditions/${made.winConditionId}`, review);
  if (more.gameReview)
    await giveReview(admin, `games/${made.gameId}`, more.gameReview);
  const seconds = more.seconds === undefined
    ? 3600
    : more.seconds;
  if (seconds !== null)
    expect((await setExpectedTime(admin, made.winConditionId, seconds)).status).toBe(200);
  if (more.genres && !more.of)
    expect((await setGenres(admin, made.gameId, more.genres)).status).toBe(200);
  if (more.countable !== undefined)
    expect((await setCountable(admin, made.winConditionId, more.countable)).status).toBe(200);
  return made;
}
