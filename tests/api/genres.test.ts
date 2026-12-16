import type { Genre } from "../../shared/utils/genres";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { MIGRATED_GENRES, migratedGenreList } from "../support/genres";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { expectError, NOT_SIGNED_IN } from "./helpers";

// The list of Genres (GLOSSARY.md, ADR 0014, #835): rows of their own since 2.0's review, which the migration filled with
// the 19 the code had. The Surprise's picker and the admin panel name them from this read. The database is one for the
// whole run, so a test only looks at the Genres the migration wrote: another file may add one of its own.

/**
 * The list as a signed-in Owner reads it, without Genres another test file added.
 * @param as who reads it
 * @returns the migrated Genres, in the order the list answered them
 */
async function readList(as: SignedInOwner): Promise<Genre[]> {
  const response = await api("/api/catalog/genres", { as });
  expect(response.status).toBe(200);
  const list = await response.json() as Genre[];
  return list.filter(genre => MIGRATED_GENRES.some(migrated => migrated.key === genre.key));
}

describe("the list of Genres", () => {
  it("holds the 19 Genres the code had, in its order, each with its English and German name", async () => {
    expect(await readList(await signInAsOwner())).toEqual(migratedGenreList());
  });

  it("is the same for an Admin", async () => {
    expect(await readList(await signInAsAdmin())).toEqual(migratedGenreList());
  });

  it("answers nobody signed in with 401", async () => {
    await expectError(await api("/api/catalog/genres"), 401, NOT_SIGNED_IN);
  });
});
