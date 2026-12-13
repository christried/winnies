import { describe, expect, it } from "vitest";
import { setRole, signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { afterResponse, winnieWith } from "./helpers";

// The admin API's guard (#584, spec #566): every route under /api/admin answers an Admin and nobody else. Everyone
// else, signed in or out, gets the 404 of an address that has no route, so nothing says a panel exists.

// Every admin route, each with a request that an Admin gets a 2xx for. A ticket that adds a route adds it here.
// A route that acts on another Owner, or on their Winnie or Challenge, or on a Game or a Win Condition of the Catalog,
// gets it from `target`, made fresh for each request.
type Target = "owner" | "winnie" | "challenge" | "game" | "win-condition";
const ADMIN_ROUTES: { method: string; path: string; target?: Target; json?: unknown }[] = [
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
    // The target is "no Win Condition", which keeps no name: clearing is what it takes
    json: { name: null },
  },
];

/**
 * A fresh Owner's id, or the id of a fresh Owner's Winnie, of its one Challenge or of that Challenge's Game or Win
 * Condition.
 * @param target what the route acts on
 * @returns its id
 */
async function targetId(target: Target): Promise<string> {
  const owner = await signInAsOwner("Target");
  if (target === "owner")
    return owner.user.id;
  const { winnie, challenges: [challenge] } = await winnieWith(owner, [
    { game: "Celeste" },
  ]);
  if (target === "game")
    return challenge.gameId;
  if (target === "win-condition")
    return challenge.winConditionId;
  return target === "winnie"
    ? winnie.id
    : challenge.id;
}

/** The route's address, with a fresh target's id where it needs one. */
async function addressOf(route: { path: string; target?: Target }): Promise<string> {
  return route.target
    ? route.path.replace(":id", await targetId(route.target))
    : route.path;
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
    const { method, json } = route;

    it("answers a signed-out visitor as an address without a route does", async () => {
      const path = await addressOf(route);

      const refused = await told(await api(path, { method, json }), path);

      expect(refused.status).toBe(404);
      expect(refused).toEqual(await told(await api(NO_ROUTE, { method, json }), NO_ROUTE));
    });

    it("answers an Owner who is not an Admin as an address without a route does", async () => {
      const owner = await signInAsOwner();
      const path = await addressOf(route);

      const refused = await told(await api(path, { as: owner, method, json }), path);

      expect(refused.status).toBe(404);
      expect(refused).toEqual(await told(await api(NO_ROUTE, { as: owner, method, json }), NO_ROUTE));
    });

    it("answers an Admin", async () => {
      const admin = await signInAsAdmin();

      expect((await api(await addressOf(route), { as: admin, method, json })).ok).toBe(true);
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

    const listed = await (await api("/api/admin/owners", { as: await signInAsAdmin() })).json();
    const roleOf = (id: string) => listed.find((one: { id: string; role: string }) => one.id === id)?.role;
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
