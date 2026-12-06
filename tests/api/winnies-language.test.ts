import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";

function saveLanguage(language: unknown, as?: SignedInOwner) {
  return api("/api/user/language", {
    as,
    method: "PUT",
    json: { language },
  });
}

// The only read path is the session Better Auth hands out, as for the theme.
async function readLanguage(owner: SignedInOwner): Promise<string | null | undefined> {
  const session = await (await api("/api/auth/get-session", { as: owner })).json();
  return session.user.language;
}

describe("the language preference", () => {
  it("a new Owner has not chosen one", async () => {
    const owner = await signInAsOwner();

    // Better Auth leaves an empty field out of the session or hands it over as null
    expect(await readLanguage(owner) ?? null).toBeNull();
  });

  it("english and German each save and read back", async () => {
    const owner = await signInAsOwner();

    for (const language of ["de", "en", "de"]) {
      const saved = await saveLanguage(language, owner);

      expect(saved.status).toBe(200);
      expect(await saved.json()).toEqual({ language });
      expect(await readLanguage(owner)).toBe(language);
    }
  });

  it("a language Winnies does not speak is a validation error and the language stays", async () => {
    const owner = await signInAsOwner();
    await saveLanguage("de", owner);

    for (const language of ["fr", "de-DE", "", null, true]) {
      const refused = await saveLanguage(language, owner);

      expect(refused.status).toBe(422);
      expect((await refused.json()).data.fieldErrors.language).toHaveLength(1);
    }
    expect(await readLanguage(owner)).toBe("de");
  });

  it("a body without a language is a validation error and the language stays", async () => {
    const owner = await signInAsOwner();
    await saveLanguage("de", owner);

    const refused = await api("/api/user/language", { as: owner, method: "PUT", json: {} });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.language).toHaveLength(1);
    expect(await readLanguage(owner)).toBe("de");
  });

  it("a signed-out save is rejected and no Owner's language changes", async () => {
    const owner = await signInAsOwner();
    await saveLanguage("de", owner);

    const rejected = await saveLanguage("en");

    expect(rejected.status).toBe(401);
    expect(await readLanguage(owner)).toBe("de");
  });

  it("one Owner's language does not change another's", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    await saveLanguage("de", other);

    await saveLanguage("en", owner);

    expect(await readLanguage(other)).toBe("de");
  });

  it("saving it leaves the theme and Reduce motion, and a cached session reads it back at once", async () => {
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

    await saveLanguage("de", owner);

    const { user } = await (await api("/api/auth/get-session", { as: owner })).json();
    expect(user).toMatchObject({ theme: "dark", reduceMotion: true, language: "de" });
  });
});
