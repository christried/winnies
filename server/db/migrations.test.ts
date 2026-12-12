import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Drizzle's migrator runs a migration only when its `when` is later than the newest one the database has run, so a
// migration dated before the one numbered ahead of it is skipped without an error. That happens when `staging` and
// `next` each add a migration and the merge of `staging` into `next` keeps both as they are (ADR-0013).

interface JournalEntry {
  idx: number;
  when: number;
  tag: string;
}

const journal = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "migrations/meta/_journal.json"), "utf8"),
) as { entries: JournalEntry[] };

describe("the migrations' journal", () => {
  it("numbers its migrations 0, 1, 2 and on, each tag starting with its number", () => {
    const misnumbered = journal.entries
      .filter((entry, position) => entry.idx !== position || !entry.tag.startsWith(`${String(position).padStart(4, "0")}_`))
      .map(entry => entry.tag);
    expect(misnumbered).toEqual([]);
  });

  it("dates every migration later than the one numbered before it", () => {
    const outOfOrder = journal.entries
      .filter((entry, position) => position > 0 && entry.when <= journal.entries[position - 1]!.when)
      .map(entry => entry.tag);
    expect(outOfOrder).toEqual([]);
  });
});
