// Writes the planned Winnies (`plan.ts`) for one Owner, straight into the database and without the Quota (#601): no
// record of creations, as the dev reset writes its dummy set (`server/dev/reset-dummy-winnies.ts`). One transaction: all
// of them or none. The Challenges point to their Games and Win Conditions as the app's do, which are named again after.
// A Won Challenge gets no Time check row, as one Won before Backstage has none.
import type { CatalogPointers } from "../../server/db/queries/catalog";
import type { PlannedWinnie } from "./plan";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../server/db";
import { nameCatalog, pointersFor } from "../../server/db/queries/catalog";
import { challenge, user, winnie } from "../../server/db/schema";

/** What the import did: the Winnies it wrote, and those it left out because the Owner has one by that name. */
export interface ImportResult {
  written: { name: string; challenges: number }[];
  alreadyThere: string[];
}

/**
 * Writes the Winnies the Owner has none of by name yet; one they have is left out, so a second run writes nothing twice.
 * @param ownerId the Owner whose Winnies they become
 * @param planned the Winnies to write
 * @returns what it wrote and what it left out
 */
export async function writeImport(ownerId: string, planned: readonly PlannedWinnie[]): Promise<ImportResult> {
  return db.transaction(async (tx) => {
    const [owner] = await tx.select({ id: user.id }).from(user).where(eq(user.id, ownerId));
    if (!owner)
      throw new Error(`No Owner with the id ${ownerId}`);

    const names = planned.map(plannedWinnie => plannedWinnie.name);
    const existing = names.length === 0
      ? []
      : await tx.select({ name: winnie.name }).from(winnie).where(and(eq(winnie.ownerId, ownerId), inArray(winnie.name, names)));
    const taken = new Set(existing.map(row => row.name));

    const result: ImportResult = {
      written: [],
      alreadyThere: [...taken],
    };
    const touched: CatalogPointers[] = [];

    for (const plannedWinnie of planned) {
      if (taken.has(plannedWinnie.name))
        continue;

      const at = plannedWinnie.playedOn;
      const [created] = await tx.insert(winnie)
        .values({
          name: plannedWinnie.name,
          ownerId,
          trackLosses: plannedWinnie.trackLosses,
          totalAccumulatedSeconds: plannedWinnie.totalAccumulatedSeconds,
          firstCompletedAt: plannedWinnie.complete ? at : null,
          // Not Complete: Given up that evening, not Paused (#601)
          givenUpAt: plannedWinnie.complete ? null : at,
          lastPlayedAt: at,
          createdAt: at,
          updatedAt: at,
        })
        .returning({ id: winnie.id });

      const pointers: CatalogPointers[] = [];
      for (const plannedChallenge of plannedWinnie.challenges)
        pointers.push(await pointersFor(tx, plannedChallenge.game, plannedChallenge.spec));
      touched.push(...pointers);

      if (plannedWinnie.challenges.length > 0) {
        await tx.insert(challenge).values(plannedWinnie.challenges.map((plannedChallenge, position) => ({
          winnieId: created!.id,
          game: plannedChallenge.game,
          spec: plannedChallenge.spec,
          ...pointers[position]!,
          note: plannedChallenge.note,
          status: plannedChallenge.won ? "won" as const : "todo" as const,
          position,
          target: plannedChallenge.target,
          count: plannedChallenge.count,
          losses: plannedChallenge.losses,
          accumulatedSeconds: plannedChallenge.accumulatedSeconds,
          createdAt: at,
          updatedAt: at,
        })));
      }
      result.written.push({ name: plannedWinnie.name, challenges: plannedWinnie.challenges.length });
    }

    await nameCatalog(tx, touched);
    return result;
  });
}
