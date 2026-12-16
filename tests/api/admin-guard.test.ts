import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { setRole, signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { afterResponse, listAdminOwners, patchChallenge, timerAt, uniqueWord, winnieWith } from "./helpers";

// The admin API's guard (#584, spec #566): every route under /api/admin answers an Admin and nobody else. Everyone
// else, signed in or out, gets the 404 of an address that has no route, so nothing says a panel exists.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

// Every admin route, each with a request that an Admin gets a 2xx for. A ticket that adds a route adds it here. Sort into
// Genres' press (#712) is the one an Admin makes in its own file alone (`adminElsewhere`): a press from here could come
// between that file telling the Claude stand-in how to answer and its own press, and sort its Games first. The writes of
// the list of Genres (#836) are made there alone too: a change asks every Game that fits no Genre again.
// A route that acts on another Owner, or on their Winnie or Challenge, or on a Game or a Variant of the Catalog,
// or on a Won Challenge that waits for its Time check, or merges a Game or a Variant into another, gets it from
// `target`, made fresh for each request; a body that names more of the target is made from what `targetOf` answers.
type Target = "owner" | "winnie" | "challenge" | "game" | "win-condition" | "time-check" | "game-merge" | "win-condition-merge";
interface Made {
  id: string;
  winConditionId?: string;
  intoId?: string;
}
const ADMIN_ROUTES: { method: string; path: string; target?: Target; json?: unknown | ((made: Made) => unknown); adminElsewhere?: true }[] = [
  { method: "GET", path: "/api/admin/winnies" },
  { method: "GET", path: "/api/admin/owners" },
  {
    method: "PATCH",
    path: "/api/admin/owners/:id",
    target: "owner",
    json: { role: "admin" },
  },
  { method: "DELETE", path: "/api/admin/owners/:id", target: "owner" },
  { method: "GET", path: "/api/admin/winnies/:id", target: "winnie" },
  {
    method: "PATCH",
    path: "/api/admin/winnies/:id",
    target: "winnie",
    json: { name: "Renamed" },
  },
  { method: "DELETE", path: "/api/admin/winnies/:id", target: "winnie" },
  {
    method: "PATCH",
    path: "/api/admin/challenges/:id",
    target: "challenge",
    json: { game: "Edited" },
  },
  { method: "DELETE", path: "/api/admin/challenges/:id", target: "challenge" },
  { method: "GET", path: "/api/admin/catalog/counts" },
  { method: "GET", path: "/api/admin/catalog/games" },
  {
    method: "PATCH",
    path: "/api/admin/catalog/games/:id",
    target: "game",
    json: { review: "approved" },
  },
  { method: "GET", path: "/api/admin/catalog/games/:id", target: "game" },
  {
    method: "PATCH",
    path: "/api/admin/catalog/win-conditions/:id",
    target: "win-condition",
    json: { review: "approved" },
  },
  {
    method: "PUT",
    path: "/api/admin/catalog/games/:id/name",
    target: "game",
    json: { name: "Fixed" },
  },
  {
    method: "PUT",
    path: "/api/admin/catalog/win-conditions/:id/name",
    target: "win-condition",
    // The target is "no Variant", which keeps no name: clearing is what it takes
    json: { name: null },
  },
  {
    method: "PUT",
    path: "/api/admin/catalog/win-conditions/:id/expected-time",
    target: "win-condition",
    json: { seconds: 3600 },
  },
  {
    method: "PUT",
    path: "/api/admin/catalog/win-conditions/:id/countable",
    target: "win-condition",
    json: { countable: true },
  },
  {
    method: "PUT",
    path: "/api/admin/catalog/games/:id/genres",
    target: "game",
    json: {
      genres: ["action"],
    },
  },
  { method: "GET", path: "/api/admin/catalog/time-checks" },
  {
    method: "PATCH",
    path: "/api/admin/catalog/time-checks/:id",
    target: "time-check",
    json: ({ winConditionId }: Made) => ({ result: "counts", seconds: 60, winConditionId }),
  },
  {
    method: "POST",
    path: "/api/admin/catalog/games/:id/merge",
    target: "game-merge",
    json: ({ intoId }: Made) => ({ into: intoId }),
  },
  {
    method: "POST",
    path: "/api/admin/catalog/win-conditions/:id/merge",
    target: "win-condition-merge",
    json: ({ intoId }: Made) => ({ into: intoId }),
  },
  { method: "GET", path: "/api/admin/catalog/genre-sorting" },
  { method: "POST", path: "/api/admin/catalog/genre-sorting", adminElsewhere: true },
  { method: "GET", path: "/api/admin/catalog/genres" },
  {
    method: "POST",
    path: "/api/admin/catalog/genres",
    json: { nameEn: "Deckbuilder", nameDe: "Deckbuilder", description: "Games about building a deck of cards." },
    adminElsewhere: true,
  },
  {
    method: "PUT",
    path: "/api/admin/catalog/genres/action",
    json: { nameEn: "Action", nameDe: "Action", description: "Fast games." },
    adminElsewhere: true,
  },
  { method: "DELETE", path: "/api/admin/catalog/genres/action", adminElsewhere: true },
];

/**
 * A fresh Owner's id, or the id of a fresh Owner's Winnie, of its one Challenge or of that Challenge's Game or Variant;
 * for a Time check, its Challenge Won with a minute's time, and its Variant; for a merge, a Game or a
 * Variant of its own and the one to merge it into: no other test's.
 * @param target what the route acts on
 * @returns its id, and its Variant's or the one's it merges into
 */
async function targetOf(target: Target): Promise<Made> {
  const owner = await signInAsOwner("Target");
  if (target === "owner")
    return { id: owner.user.id };
  if (target === "game-merge" || target === "win-condition-merge") {
    const word = uniqueWord();
    const { challenges: [merged, kept] } = await winnieWith(owner, [
      { game: `CS2 ${word}`, spec: "No hit" },
      {
        game: target === "game-merge"
          ? `Counter-Strike 2 ${word}`
          : `CS2 ${word}`,
        spec: "Hitless",
      },
    ]);
    return target === "game-merge"
      ? { id: merged.gameId, intoId: kept.gameId }
      : { id: merged.winConditionId, intoId: kept.winConditionId };
  }
  const { winnie, challenges: [challenge] } = await winnieWith(owner, [
    { game: "Celeste" },
  ]);
  if (target === "game")
    return { id: challenge.gameId };
  if (target === "win-condition")
    return { id: challenge.winConditionId };
  if (target === "time-check") {
    await timerAt(db, challenge.id, 60, null);
    expect((await patchChallenge(owner, challenge.id, { status: "won" })).status).toBe(200);
    return { id: challenge.id, winConditionId: challenge.winConditionId };
  }
  return {
    id: target === "winnie"
      ? winnie.id
      : challenge.id,
  };
}

/** The route's address and body, with a fresh target's id where it needs one. */
async function requestOf(route: { path: string; target?: Target; json?: unknown | ((made: Made) => unknown) }): Promise<{ path: string; json: unknown }> {
  const made = route.target
    ? await targetOf(route.target)
    : undefined;
  return {
    path: made
      ? route.path.replace(":id", made.id)
      : route.path,
    json: typeof route.json === "function"
      ? route.json(made!)
      : route.json,
  };
}

// An address under /api/admin that no route serves.
const NO_ROUTE = "/api/admin/nope";

/** An answer as a caller can tell it from another: its status and its body, with the address it names taken out. */
async function told(response: Response, path: string) {
  const text = await response.text();
  return {
    status: response.status,
    statusText: response.statusText.replaceAll(path, "<path>"),
    contentType: response.headers.get("content-type"),
    body: text.replaceAll(path, "<path>"),
  };
}

describe("the admin API's guard", () => {
  describe.each(ADMIN_ROUTES)("$method $path", (route) => {
    const { method } = route;

    it("answers a signed-out visitor as an address without a route does", async () => {
      const { path, json } = await requestOf(route);

      const refused = await told(await api(path, { method, json }), path);

      expect(refused.status).toBe(404);
      expect(refused).toEqual(await told(await api(NO_ROUTE, { method, json }), NO_ROUTE));
    });

    it("answers an Owner who is not an Admin as an address without a route does", async () => {
      const owner = await signInAsOwner();
      const { path, json } = await requestOf(route);

      const refused = await told(await api(path, { as: owner, method, json }), path);

      expect(refused.status).toBe(404);
      expect(refused).toEqual(await told(await api(NO_ROUTE, { as: owner, method, json }), NO_ROUTE));
    });

    it.skipIf(route.adminElsewhere)("answers an Admin", async () => {
      const admin = await signInAsAdmin();
      const { path, json } = await requestOf(route);

      expect((await api(path, { as: admin, method, json })).ok).toBe(true);
    });
  });

  it("changes nothing for an Owner who is not an Admin", async () => {
    const owner = await signInAsOwner();
    const target = await signInAsOwner("Target");

    await api(`/api/admin/owners/${target.user.id}`, {
      as: owner,
      method: "PATCH",
      json: { role: "admin" },
    });
    await api(`/api/admin/owners/${owner.user.id}`, {
      as: owner,
      method: "PATCH",
      json: { role: "admin" },
    });
    await api(`/api/admin/owners/${target.user.id}`, { as: owner, method: "DELETE" });

    const listed = await listAdminOwners(await signInAsAdmin(), [target.user.id, owner.user.id]);
    const roleOf = (id: string) => listed.find(one => one.id === id)?.role;
    expect(roleOf(target.user.id)).toBe("user");
    expect(roleOf(owner.user.id)).toBe("user");
  });

  it("counts a role taken away at once, while the session lives on", async () => {
    const admin = await signInAsAdmin();
    // The session's cookie cache now holds the Admin (server/utils/auth.ts, five minutes).
    const cached = afterResponse(admin, await api("/api/auth/get-session", { as: admin }));
    expect(cached.headers.get("cookie")).not.toBe(admin.headers.get("cookie"));
    expect((await api("/api/admin/winnies", { as: cached })).status).toBe(200);

    await setRole(admin, "user");

    expect((await api("/api/admin/winnies", { as: cached })).status).toBe(404);
    expect((await api("/api/admin/winnies", { as: admin })).status).toBe(404);
  });

  it("counts a role given at once", async () => {
    const owner = await signInAsOwner();
    expect((await api("/api/admin/winnies", { as: owner })).status).toBe(404);

    await setRole(owner, "admin");

    expect((await api("/api/admin/winnies", { as: owner })).status).toBe(200);
  });
});

describe("the role", () => {
  it("is `user` for a new Owner", async () => {
    const owner = await signInAsOwner();

    const { user } = await (await api("/api/auth/get-session", { as: owner })).json();

    expect(user.role).toBe("user");
  });

  it("is `admin` in an Admin's session, for the account menu", async () => {
    const admin = await signInAsAdmin();

    const { user } = await (await api("/api/auth/get-session", { as: admin })).json();

    expect(user.role).toBe("admin");
  });

  it("cannot be set by the client", async () => {
    const owner = await signInAsOwner("Climber");

    const answer = await api("/api/auth/update-user", {
      as: owner,
      method: "POST",
      json: { role: "admin" },
    });

    expect(answer.ok).toBe(false);
    const { user } = await (await api("/api/auth/get-session", { as: owner })).json();
    expect(user.role).toBe("user");
    expect((await api("/api/admin/winnies", { as: owner })).status).toBe(404);
  });

  it("stays as it is when the client changes what it may, with a role slipped in", async () => {
    const owner = await signInAsOwner("Climber");

    await api("/api/auth/update-user", {
      as: owner,
      method: "POST",
      json: { name: "Climber II", role: "admin" },
    });

    expect((await api("/api/admin/winnies", { as: owner })).status).toBe(404);
  });
});
