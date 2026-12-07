import { describe, expect, it } from "vitest";
import { setRole, signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { afterResponse } from "./helpers";

// The admin API's guard (#584, spec #566): every route under /api/admin answers an Admin and nobody else. Everyone
// else, signed in or out, gets the 404 of an address that has no route, so nothing says a panel exists.

// Every admin route, each with a request that an Admin gets a 2xx for. A ticket that adds a route adds it here.
const ADMIN_ROUTES: { method: string; path: string }[] = [
  { method: "GET", path: "/api/admin/winnies" },
];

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
  describe.each(ADMIN_ROUTES)("$method $path", ({ method, path }) => {
    it("answers a signed-out visitor as an address without a route does", async () => {
      const refused = await told(await api(path, { method }), path);

      expect(refused.status).toBe(404);
      expect(refused).toEqual(await told(await api(NO_ROUTE, { method }), NO_ROUTE));
    });

    it("answers an Owner who is not an Admin as an address without a route does", async () => {
      const owner = await signInAsOwner();

      const refused = await told(await api(path, { as: owner, method }), path);

      expect(refused.status).toBe(404);
      expect(refused).toEqual(await told(await api(NO_ROUTE, { as: owner, method }), NO_ROUTE));
    });

    it("answers an Admin", async () => {
      const admin = await signInAsAdmin();

      expect((await api(path, { as: admin, method })).ok).toBe(true);
    });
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
