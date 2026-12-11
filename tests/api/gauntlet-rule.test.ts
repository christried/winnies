import type { LivesCase } from "../support/gauntlet-cases";
import type { SignedInOwner } from "../support/owner";
import type { WinnieRow } from "../support/rows";
import { describe, expect, it } from "vitest";
import { LIVES_CASES, PLAYABLE_CASES } from "../support/gauntlet-cases";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, expectError, expectValidationError, patchChallenge, patchWinnie, postWinnie, readWinnie, recordLoss, undoLoss } from "./helpers";

// The Workspace predicts a Gauntlet's Lives, the Loss that is the Reset and the floor of the Lives by the Gauntlet rule
// (`shared/utils/gauntlet.ts`); the server refuses by the same module. Both run one table of cases
// (`tests/support/gauntlet-cases.ts`): the module in its unit test, the server here. Each case builds its Run through the
// routes, checks that the server reads it as the table says, then makes every Loss and Lives change the case decides. The
// Reset itself, confirmed, is `reset.test.ts`'s. In order's playable Challenge (#739) runs here too; the rest of In order
// is `in-order.test.ts`'s.

/**
 * Builds a case's Gauntlet: its Lives, Shared or Per Challenge, and each Challenge's Losses in the Run, recorded one by
 * one. Every case leaves a Life, so none of them is the Reset.
 * @param owner the Owner
 * @param run the case
 * @returns the Gauntlet as the Owner reads it
 */
async function gauntletAt(owner: SignedInOwner, run: LivesCase): Promise<WinnieRow> {
  const created = await postWinnie(owner, {
    name: "Rule",
    gameMode: "gauntlet",
    lives: run.lives,
    livesPerChallenge: run.livesPerChallenge,
  });
  expect(created.status).toBe(200);
  const { id } = await created.json() as WinnieRow;
  for (const [index, losses] of run.runLosses.entries()) {
    const challenge = await createChallenge(owner, id, { game: `Game ${index + 1}` });
    for (let loss = 0; loss < losses; loss++)
      expect((await recordLoss(owner, challenge.id)).status).toBe(200);
  }
  const read = await readWinnie(owner, id);
  expect(read.challenges.map(challenge => challenge.runLosses)).toEqual(run.runLosses);
  return read;
}

describe.each(LIVES_CASES)("the server's Gauntlet rule: $name", (run) => {
  it("refuses the Loss that is the Reset without the confirmation, and the confirmation on every other Loss", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await gauntletAt(owner, run);

    const resets = gauntlet.challenges.filter((_, index) => run.reset[index]);
    const others = gauntlet.challenges.filter((_, index) => !run.reset[index]);
    for (const challenge of resets)
      await expectError(await recordLoss(owner, challenge.id), 409, "reset-not-confirmed");
    for (const challenge of others) {
      await expectError(await recordLoss(owner, challenge.id, { confirmReset: true }), 409, "reset-not-due");
      expect((await recordLoss(owner, challenge.id)).status).toBe(200);
      expect((await undoLoss(owner, challenge.id)).status).toBe(200);
    }
    expect((await readWinnie(owner, gauntlet.id)).challenges.map(challenge => challenge.runLosses)).toEqual(run.runLosses);
  });

  // A floor of 1 is the range's: below it is `lives-out-of-range`, which the schema refuses before the Run is read
  it.skipIf(run.floor === 1)("refuses Lives below the floor", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await gauntletAt(owner, run);

    await expectValidationError(await patchWinnie(owner, gauntlet.id, { lives: run.floor - 1 }), "lives", "lives-below-floor");
    expect((await readWinnie(owner, gauntlet.id)).lives).toBe(run.lives);
  });

  it("takes the floor", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await gauntletAt(owner, run);

    expect((await patchWinnie(owner, gauntlet.id, { lives: run.floor })).status).toBe(200);
    expect((await readWinnie(owner, gauntlet.id)).lives).toBe(run.floor);
  });
});

describe("switching between Shared and Per Challenge mid-Run", () => {
  it("takes the floor of the Lives as they are to be: Shared refuses Lives below all of the Run's Losses", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await gauntletAt(owner, {
      name: "Per Challenge, 3 Lives, 2 and 1 lost",
      lives: 3,
      livesPerChallenge: true,
      runLosses: [2, 1],
      left: [1, 2],
      reset: [true, false],
      floor: 3,
    });

    await expectValidationError(await patchWinnie(owner, gauntlet.id, { livesPerChallenge: false }), "lives", "lives-below-floor");
    expect((await patchWinnie(owner, gauntlet.id, { livesPerChallenge: false, lives: 4 })).status).toBe(200);
    expect(await readWinnie(owner, gauntlet.id)).toMatchObject({ lives: 4, livesPerChallenge: false });
  });
});

describe.each(PLAYABLE_CASES)("the server's playable Challenge In order: $name", (run) => {
  it("starts only the playable Challenge's timer, and refuses every other Open one", async () => {
    const owner = await signInAsOwner();
    const created = await postWinnie(owner, { name: "In order", gameMode: "gauntlet", lives: 3 });
    const { id } = await created.json() as WinnieRow;
    const ids: string[] = [];
    for (const index of run.challenges.keys())
      ids.push((await createChallenge(owner, id, { game: `Game ${index + 1}` })).id);
    const at = (state: "open" | "won") => ids.filter((_, index) => run.challenges[index] === state);
    for (const won of at("won"))
      expect((await patchChallenge(owner, won, { status: "won" })).status).toBe(200);
    expect((await patchWinnie(owner, id, { inOrder: true })).status).toBe(200);

    const playable = run.playable === null
      ? []
      : [ids[run.playable]!];
    for (const locked of at("open").filter(open => !playable.includes(open)))
      await expectError(await startTimer(owner, locked), 409, "out-of-order");
    for (const open of playable)
      expect((await startTimer(owner, open)).status).toBe(200);
  });
});

/**
 * Starts a Challenge Timer.
 * @param owner the Owner
 * @param challengeId the Challenge
 * @returns the answer
 */
function startTimer(owner: SignedInOwner, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/timer`, {
    as: owner,
    method: "POST",
    json: { action: "start" },
  });
}
