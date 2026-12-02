import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";

// The account's Preference (#391): theme and Reduce motion together, as the session hands them to every page.
// Each half's own saves and refusals are in winnies-theme.test.ts and winnies-motion.test.ts.

interface AccountPreference {
  theme: string;
  reduceMotion: boolean;
}

async function readPreference(owner: SignedInOwner): Promise<AccountPreference> {
  const { user } = await (await api("/api/auth/get-session", { as: owner })).json();
  return {
    theme: user.theme,
    reduceMotion: user.reduceMotion,
  };
}

function save(path: "/api/user/theme" | "/api/user/motion", json: unknown, as: SignedInOwner) {
  return api(path, { as, method: "PUT", json });
}

/**
 * The Owner as a browser that keeps what the server sets: an answer's cookies replace the ones it holds.
 * @param owner the Owner, whose `headers` hold the cookies so far
 * @param response an answer to that Owner
 * @returns the Owner with the cookies a browser would send next
 */
function afterResponse(owner: SignedInOwner, response: Response): SignedInOwner {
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

describe("the account's Preference", () => {
  it("a new Owner has Match system with Reduce motion off", async () => {
    const owner = await signInAsOwner();

    expect(await readPreference(owner)).toEqual({ theme: "system", reduceMotion: false });
  });

  it("saving one half leaves the other", async () => {
    const owner = await signInAsOwner();

    await save("/api/user/theme", { theme: "dark" }, owner);
    expect(await readPreference(owner)).toEqual({ theme: "dark", reduceMotion: false });

    await save("/api/user/motion", { reduceMotion: true }, owner);
    expect(await readPreference(owner)).toEqual({ theme: "dark", reduceMotion: true });

    await save("/api/user/theme", { theme: "light" }, owner);
    expect(await readPreference(owner)).toEqual({ theme: "light", reduceMotion: true });
  });

  it("a browser holding a cached session reads each half back right after saving it", async () => {
    const owner = await signInAsOwner();
    // Better Auth caches the session, with the Preference in it, in a cookie it hands out here.
    const handedOut = await api("/api/auth/get-session", { as: owner });
    let browser = afterResponse(owner, handedOut);
    expect(browser.headers.get("cookie")).not.toBe(owner.headers.get("cookie"));
    expect(await readPreference(browser)).toEqual({ theme: "system", reduceMotion: false });

    browser = afterResponse(browser, await save("/api/user/theme", { theme: "dark" }, browser));
    expect(await readPreference(browser)).toEqual({ theme: "dark", reduceMotion: false });

    browser = afterResponse(browser, await save("/api/user/motion", { reduceMotion: true }, browser));
    expect(await readPreference(browser)).toEqual({ theme: "dark", reduceMotion: true });
  });

  it("a refused save leaves a cached session's Preference as it was", async () => {
    const owner = await signInAsOwner();
    let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));

    const refused = await save("/api/user/theme", { theme: "neon" }, browser);
    browser = afterResponse(browser, refused);

    expect(refused.status).toBe(422);
    expect(await readPreference(browser)).toEqual({ theme: "system", reduceMotion: false });
  });
});
