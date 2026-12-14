import { describe, expect, it, vi } from "vitest";
import { genreSortingState, sortIntoGenres } from "../../server/utils/genre-sorting";

// Sort into Genres without a key for Claude (spec #655, #712): sorting is off, and a press is refused before it reads
// or sends anything. The test server always has the key's placeholder, so this runs the sorting itself, here, against
// the test database, as the dev reset's test does (`dev-reset.test.ts`): the routes hand it `ANTHROPIC_API_KEY` as
// the server's environment has it, and turn the refusal into `no-claude-key`.
vi.mock("../../server/db", async () => {
  const { createTestDb } = await import("../support/db");
  return { db: createTestDb().db };
});

describe("sorting into Genres without a key for Claude", () => {
  it("is off, and still says how many Games wait", async () => {
    const state = await genreSortingState(undefined);

    expect(state.available).toBe(false);
    expect(state.gamesToSort).toBeGreaterThanOrEqual(0);
  });

  it("refuses a press", async () => {
    expect(await sortIntoGenres(undefined)).toEqual({ off: "no-claude-key" });
  });
});
