import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { LOOK_COOKIE } from "../../shared/constants";
import { signInAsOwner } from "../support/owner";
import { overlayPath, sharePath } from "../support/share-address";
import { api } from "./api";
import { afterResponse, createWinnie } from "./helpers";

// The Look (#715, spec #653): the fourth half of the account's Preference, saved and read back as the theme is.

function saveLook(look: unknown, as?: SignedInOwner) {
  return api("/api/user/look", {
    as,
    method: "PUT",
    json: { look },
  });
}

// The only read path is the session Better Auth hands out, as for the theme.
async function readUser(owner: SignedInOwner) {
  return (await (await api("/api/auth/get-session", { as: owner })).json()).user;
}

describe("the Look", () => {
  it("a new Owner has Kawaii", async () => {
    const owner = await signInAsOwner();

    expect((await readUser(owner)).look).toBe("kawaii");
  });

  it("both Looks save and read back through the session", async () => {
    const owner = await signInAsOwner();

    for (const look of ["minimal", "kawaii", "minimal"]) {
      const saved = await saveLook(look, owner);

      expect(saved.status).toBe(200);
      expect(await saved.json()).toEqual({ look });
      expect((await readUser(owner)).look).toBe(look);
    }
  });

  it("a cached session reads it back right after saving it", async () => {
    const owner = await signInAsOwner();
    let browser = afterResponse(owner, await api("/api/auth/get-session", { as: owner }));
    expect(browser.headers.get("cookie")).not.toBe(owner.headers.get("cookie"));

    browser = afterResponse(browser, await saveLook("minimal", browser));

    expect((await readUser(browser)).look).toBe("minimal");
  });

  it("any other Look is a validation error and the Look stays", async () => {
    const owner = await signInAsOwner();
    await saveLook("minimal", owner);

    for (const look of ["Minimal", "plain", "", null, true, 1]) {
      const refused = await saveLook(look, owner);

      expect(refused.status).toBe(422);
      expect((await refused.json()).data.fieldErrors.look).toHaveLength(1);
    }
    expect((await readUser(owner)).look).toBe("minimal");
  });

  it("a body without a Look is a validation error and the Look stays", async () => {
    const owner = await signInAsOwner();
    await saveLook("minimal", owner);

    const refused = await api("/api/user/look", { as: owner, method: "PUT", json: {} });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.look).toHaveLength(1);
    expect((await readUser(owner)).look).toBe("minimal");
  });

  it("a signed-out save is refused and no Owner's Look changes", async () => {
    const owner = await signInAsOwner();
    await saveLook("minimal", owner);

    const refused = await saveLook("kawaii");

    expect(refused.status).toBe(401);
    expect((await readUser(owner)).look).toBe("minimal");
  });

  it("one Owner's Look does not change another's", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();

    await saveLook("minimal", owner);

    expect((await readUser(other)).look).toBe("kawaii");
  });

  it("saving the Look leaves theme, Reduce motion and language, and saving those leaves the Look", async () => {
    const owner = await signInAsOwner();
    await api("/api/user/theme", {
      as: owner,
      method: "PUT",
      json: { theme: "dark" },
    });
    await api("/api/user/motion", {
      as: owner,
      method: "PUT",
      json: { reduceMotion: true },
    });
    await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    });

    await saveLook("minimal", owner);
    expect(await readUser(owner)).toMatchObject({
      theme: "dark",
      reduceMotion: true,
      language: "de",
      look: "minimal",
    });

    await api("/api/user/theme", {
      as: owner,
      method: "PUT",
      json: { theme: "light" },
    });
    await api("/api/user/motion", {
      as: owner,
      method: "PUT",
      json: { reduceMotion: false },
    });
    await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "en" },
    });
    expect(await readUser(owner)).toMatchObject({
      theme: "light",
      reduceMotion: false,
      language: "en",
      look: "minimal",
    });
  });
});

// The Look on the page (spec #653): the server renders `data-look="minimal"` on <html> when Minimal holds, and none for
// Kawaii, so the first paint is already in the Look. The Showcase layout and the Overlay drop it.
describe("the Look a page is served in", () => {
  /**
   * The `data-look` the server rendered on a page's <html>.
   * @param path the page's path
   * @param options the Owner whose session is sent, and the Look cookie the browser holds
   * @param options.as the signed-in Owner, or nobody
   * @param options.cookie the Look cookie's value, or none
   * @returns the attribute's value, or null without one
   */
  async function servedLook(path: string, options: { as?: SignedInOwner; cookie?: string } = {}) {
    const headers = new Headers(options.as?.headers);
    if (options.cookie !== undefined) {
      const session = headers.get("cookie");
      headers.set("cookie", [session, `${LOOK_COOKIE}=${options.cookie}`].filter(Boolean).join("; "));
    }
    const response = await api(path, {
      as: { headers },
    });
    expect(response.status).toBe(200);
    const html = (await response.text()).match(/<html[^>]*>/)?.[0] ?? "";
    return html.match(/\sdata-look="([^"]*)"/)?.[1] ?? null;
  }

  it("an Owner on Minimal: the Workspace and the Shared View carry it", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saveLook("minimal", owner);

    expect(await servedLook("/", { as: owner })).toBe("minimal");
    expect(await servedLook(sharePath(winnie), { as: owner })).toBe("minimal");
  });

  it("an Owner on Kawaii: no attribute, whatever the browser's cookie says", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect(await servedLook("/", { as: owner, cookie: "minimal" })).toBeNull();
    expect(await servedLook(sharePath(winnie), { as: owner, cookie: "minimal" })).toBeNull();
  });

  it("a Viewer signed out on Minimal: the Shared View carries it, whatever its Owner's Look", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect(await servedLook(sharePath(winnie), { cookie: "minimal" })).toBe("minimal");
    expect(await servedLook(sharePath(winnie))).toBeNull();
    expect(await servedLook(sharePath(winnie), { cookie: "loud" })).toBeNull();
  });

  it("on Minimal, the Landing, the Changelog and the Overlay carry none", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saveLook("minimal", owner);

    expect(await servedLook("/", { cookie: "minimal" })).toBeNull();
    expect(await servedLook("/changelog", { cookie: "minimal" })).toBeNull();
    expect(await servedLook("/changelog", { as: owner })).toBeNull();
    expect(await servedLook(overlayPath(winnie), { cookie: "minimal" })).toBeNull();
    expect(await servedLook(overlayPath(winnie), { as: owner })).toBeNull();
  });

  it("the Overlay carries its own Look from its Overlay settings, whatever its Owner's or the browser's", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const written = await api("/api/user/overlay-settings", {
      as: owner,
      method: "PATCH",
      json: { look: "minimal" },
    });
    expect(written.status).toBe(200);

    expect(await servedLook(overlayPath(winnie))).toBe("minimal");
    expect(await servedLook(overlayPath(winnie), { as: owner, cookie: "kawaii" })).toBe("minimal");
  });
});
