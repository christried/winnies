import type { AdminGenre, CountedGenre, Genre } from "../../shared/utils/genres";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { MIGRATED_GENRES, migratedGenre, migratedGenreList } from "../support/genres";
import { signInAsAdmin, signInAsDevOwner, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { catalogued, expectError, NOT_SIGNED_IN } from "./helpers";

// The list of Genres (GLOSSARY.md, ADR 0014, #835): rows of their own since 2.0's review, which the migration filled with
// the 19 the code had. The admin panel names them from its own read of the whole list; the Surprise's picker reads the
// Catalog's, which counts the Games the Surprise can draw from each (spec #849, #858). The database is one for the whole
// run, so a test only looks at the Genres the migration wrote. The counts' test gives Games only to Genres no other test
// file gives one, and adds no Genre: the sorting's tests hold the list to the migrated 19.

/**
 * The Catalog's Genres as a signed-in Owner reads them.
 * @param as who reads them
 * @returns the Genres with Games to draw from, in the order answered
 */
async function readCatalogGenres(as: SignedInOwner): Promise<CountedGenre[]> {
  const response = await api("/api/catalog/genres", { as });
  expect(response.status).toBe(200);
  return response.json();
}

describe("the list of Genres", () => {
  it("holds the 19 Genres the code had, in its order, each with its English and German name, for an Admin", async () => {
    const response = await api("/api/admin/catalog/genres", { as: await signInAsAdmin() });
    expect(response.status).toBe(200);
    const list = (await response.json() as AdminGenre[])
      .filter(genre => MIGRATED_GENRES.some(migrated => migrated.key === genre.key))
      .map(({ key, name }): Genre => ({ key, name }));
    expect(list).toEqual(migratedGenreList());
  });

  it("answers nobody signed in with 401", async () => {
    await expectError(await api("/api/catalog/genres"), 401, NOT_SIGNED_IN);
  });
});

describe("the Catalog's Genres, for the Surprise (spec #849 story 27 and 29, #858)", () => {
  it("counts each Genre's distinct Games the Surprise can draw from, and leaves out a Genre with none", async () => {
    const admin = await signInAsAdmin();
    const counted = migratedGenre("metroidvania");
    const empty = migratedGenre("soulslike");
    const genres = [counted.key];

    // Two Games in the pool, one of them with two Variants: two Games
    const first = await catalogued(admin, "Ikaruga", { winCondition: "Any%", genres });
    await catalogued(admin, "Ikaruga", { of: first, winCondition: "No deaths" });
    await catalogued(admin, "Touhou", { winCondition: "1cc", genres });
    // Out of the pool: no Expected time, an Unreviewed Variant, a dev Owner's Game alone
    await catalogued(admin, "Radiant Silvergun", { winCondition: "Any%", seconds: null, genres });
    await catalogued(admin, "DoDonPachi", {
      winCondition: "1cc",
      review: "unreviewed",
      gameReview: "approved",
      genres,
    });
    await catalogued(admin, "Mushihimesama", { winCondition: "1cc", genres, player: await signInAsDevOwner() });
    // A Game of the empty Genre, out of the pool
    await catalogued(admin, "Espgaluda", {
      winCondition: "1cc",
      seconds: null,
      genres: [empty.key],
    });

    const read = await readCatalogGenres(await signInAsOwner());

    expect(read.find(genre => genre.key === counted.key)).toEqual({
      key: counted.key,
      name: counted.name,
      count: 2,
    } satisfies CountedGenre);
    expect(read.map(genre => genre.key)).not.toContain(empty.key);
    expect(read.every(genre => genre.count > 0)).toBe(true);
  });
});
