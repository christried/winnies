import type { SignedInOwner } from "../support/owner";
import type { WinnerRow } from "../support/rows";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { overlayApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { addPlayer, confirmReset, createChallenge, createGauntlet, deletePlayer, patchChallenge, patchPlayer, putOn, readWinnie, setCount, setPlayerSwitches, winnieWith } from "./helpers";

// The Winners (spec #791 stories 31–36, #799): a Won Challenge keeps who won it, read from the record of winners (spec
// #481) that a Won writes and an un-win and a Reset delete, with the name each had at the Won, kept after a rename and
// after their Player's removal. The Owner's read, the Shared View's snapshot and the Overlay's read carry each Won
// Challenge's Winners while the Winnie has Players on; with Players off they carry none, and switching on brings them
// back.

/** The three reads of a Winnie: the Workspace's, the Shared View's and the Overlay's. */
type Read = "workspace" | "shared" | "overlay";
const READS: readonly Read[] = ["workspace", "shared", "overlay"];

/**
 * The Winners a read of the Winnie carries.
 * @param owner the Owner, for the Workspace's read
 * @param winnie the Winnie
 * @param winnie.id its id
 * @param winnie.shareCode its Share Link's code
 * @param read which read
 * @returns its Winners; undefined where the read carries no word of them
 */
async function winnersIn(owner: SignedInOwner, winnie: { id: string; shareCode: string }, read: Read): Promise<WinnerRow[] | undefined> {
  if (read === "workspace")
    return (await readWinnie(owner, winnie.id)).winners;
  const response = await api(read === "shared"
    ? shareApiPath(winnie)
    : overlayApiPath(winnie));
  expect(response.status).toBe(200);
  return (await response.json()).winnie.winners;
}

/**
 * Checks that every read carries the same Winners.
 * @param owner the Owner
 * @param winnie the Winnie
 * @param winnie.id its id
 * @param winnie.shareCode its Share Link's code
 * @param expected the Winners, in the list's order and each record's
 */
async function expectWinners(owner: SignedInOwner, winnie: { id: string; shareCode: string }, expected: WinnerRow[]) {
  for (const read of READS)
    expect(await winnersIn(owner, winnie, read), read).toEqual(expected);
}

/**
 * A Winnie with Players on and three Open Challenges, three Players on the Bench and "several at once" off.
 * @param owner the Owner
 * @returns the Winnie, its Challenges and its Players
 */
async function teamWinnie(owner: SignedInOwner) {
  const { winnie, challenges } = await winnieWith(owner, [
    { game: "Elden Ring" },
    { game: "Celeste" },
    { game: "Super Mario 64", target: 3 },
  ], "Team night");
  await setPlayerSwitches(owner, winnie.id, { playersOn: true });
  const chris = await addPlayer(owner, winnie.id, "Chris");
  const lars = await addPlayer(owner, winnie.id, "Lars");
  const steffi = await addPlayer(owner, winnie.id, "Big Steffi");
  return {
    winnie,
    challenges,
    chris,
    lars,
    steffi,
  };
}

/**
 * Wins a Challenge with its Win toggle.
 * @param owner the Owner
 * @param challengeId the Challenge
 */
async function win(owner: SignedInOwner, challengeId: string) {
  expect((await patchChallenge(owner, challengeId, { status: "won" })).status).toBe(200);
}

describe("the Winners of a Won Challenge", () => {
  it("every read carries the Players who stood on it, in the order they were put on, while they are back on the Bench", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars, steffi } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);
    await putOn(owner, winnie.id, steffi.id, celeste.id);

    await win(owner, elden.id);

    await expectWinners(owner, winnie, [
      {
        challengeId: elden.id,
        playerId: lars.id,
        name: "Lars",
        initials: "L",
        all: false,
      },
      {
        challengeId: elden.id,
        playerId: chris.id,
        name: "Chris",
        initials: "C",
        all: false,
      },
    ]);
    // The Players themselves are back on the Bench; an Open Challenge has no Winners
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: celeste.id, playerId: steffi.id },
    ]);
  });

  it("a Challenge Won with All carries every Player of the team, in the team's order, marked All", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], chris, lars, steffi } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);

    await win(owner, elden.id);

    await expectWinners(owner, winnie, [
      {
        challengeId: elden.id,
        playerId: chris.id,
        name: "Chris",
        initials: "C",
        all: true,
      },
      {
        challengeId: elden.id,
        playerId: lars.id,
        name: "Lars",
        initials: "L",
        all: true,
      },
      {
        challengeId: elden.id,
        playerId: steffi.id,
        name: "Big Steffi",
        initials: "BS",
        all: true,
      },
    ]);
  });

  it("are in the list's order across Challenges, Won by the Counter too; one nobody was on has none", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, mario.id);
    expect((await setCount(owner, mario.id, 3)).status).toBe(200);
    await putOn(owner, winnie.id, chris.id, elden.id);
    await win(owner, elden.id);
    await win(owner, celeste.id);

    await expectWinners(owner, winnie, [
      {
        challengeId: elden.id,
        playerId: chris.id,
        name: "Chris",
        initials: "C",
        all: false,
      },
      {
        challengeId: mario.id,
        playerId: lars.id,
        name: "Lars",
        initials: "L",
        all: false,
      },
    ]);
  });

  it("keep the name of the Won after a rename, and stay after their Player's removal, with no Player", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars, steffi } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);
    await win(owner, elden.id);
    await putOn(owner, winnie.id, "all", celeste.id);
    await win(owner, celeste.id);

    expect((await patchPlayer(owner, winnie.id, chris.id, { name: "Max Power" })).status).toBe(200);
    expect((await deletePlayer(owner, winnie.id, lars.id)).status).toBe(200);

    await expectWinners(owner, winnie, [
      {
        challengeId: elden.id,
        playerId: null,
        name: "Lars",
        initials: "L",
        all: false,
      },
      {
        challengeId: elden.id,
        playerId: chris.id,
        name: "Chris",
        initials: "C",
        all: false,
      },
      {
        challengeId: celeste.id,
        playerId: chris.id,
        name: "Chris",
        initials: "C",
        all: true,
      },
      {
        challengeId: celeste.id,
        playerId: null,
        name: "Lars",
        initials: "L",
        all: true,
      },
      {
        challengeId: celeste.id,
        playerId: steffi.id,
        name: "Big Steffi",
        initials: "BS",
        all: true,
      },
    ]);
  });

  it("stay after every Player was removed", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], chris, lars, steffi } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);
    await win(owner, elden.id);

    for (const gone of [chris, lars, steffi])
      expect((await deletePlayer(owner, winnie.id, gone.id)).status).toBe(200);

    await expectWinners(owner, winnie, [
      {
        challengeId: elden.id,
        playerId: null,
        name: "Chris",
        initials: "C",
        all: true,
      },
      {
        challengeId: elden.id,
        playerId: null,
        name: "Lars",
        initials: "L",
        all: true,
      },
      {
        challengeId: elden.id,
        playerId: null,
        name: "Big Steffi",
        initials: "BS",
        all: true,
      },
    ]);
  });
});

describe("forgetting the Winners", () => {
  it("an un-win clears them, by the Win toggle and by the Counter", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, , mario], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, chris.id, elden.id);
    await win(owner, elden.id);
    await putOn(owner, winnie.id, lars.id, mario.id);
    expect((await setCount(owner, mario.id, 3)).status).toBe(200);

    expect((await patchChallenge(owner, elden.id, { status: "active" })).status).toBe(200);
    expect((await setCount(owner, mario.id, 2)).status).toBe(200);

    await expectWinners(owner, winnie, []);
  });

  it("a Reset clears them: every Challenge is Open again", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner);
    await setPlayerSwitches(owner, gauntlet.id, { playersOn: true });
    const kitty = await addPlayer(owner, gauntlet.id, "Kitty");
    const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await putOn(owner, gauntlet.id, kitty.id, celeste.id);
    await win(owner, celeste.id);
    await expectWinners(owner, gauntlet, [
      {
        challengeId: celeste.id,
        playerId: kitty.id,
        name: "Kitty",
        initials: "K",
        all: false,
      },
    ]);

    const reset = await confirmReset(owner, elden.id);

    // The Reset's own answer has the Winnie as the Reset left it
    expect(reset.winnie.winners).toEqual([]);
    await expectWinners(owner, gauntlet, []);
  });
});

describe("players off", () => {
  it("hides the Winners from every read, and switching Players on brings them back", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await win(owner, elden.id);
    const winners = [
      {
        challengeId: elden.id,
        playerId: lars.id,
        name: "Lars",
        initials: "L",
        all: false,
      },
    ];

    await setPlayerSwitches(owner, winnie.id, { playersOn: false });

    expect(await winnersIn(owner, winnie, "workspace")).toEqual([]);
    // The Share Link's snapshots say not a word of the team
    expect(await winnersIn(owner, winnie, "shared")).toBeUndefined();
    expect(await winnersIn(owner, winnie, "overlay")).toBeUndefined();

    await setPlayerSwitches(owner, winnie.id, { playersOn: true });

    await expectWinners(owner, winnie, winners);
  });

  it("a Winnie that never had Players on carries none", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden] } = await winnieWith(owner, [
      { game: "Elden Ring" },
    ]);
    await win(owner, elden.id);

    expect(await winnersIn(owner, winnie, "workspace")).toEqual([]);
    expect(await winnersIn(owner, winnie, "shared")).toBeUndefined();
  });
});

describe("a Copy", () => {
  it("has no Winners: Duplicate brings the team to the Bench and the Challenges Open", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await win(owner, elden.id);

    const made = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });
    expect(made.status).toBe(200);
    const copy = await made.json();

    expect(copy.winners).toEqual([]);
    expect((await readWinnie(owner, copy.id)).winners).toEqual([]);
  });
});
