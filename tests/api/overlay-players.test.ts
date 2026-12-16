import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { overlayApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { addPlayer, patchChallenge, putOn, setPlayerSwitches, teamOnShare } from "./helpers";

// The Players on the Overlay (#695, spec #477 story 24): the Overlay's own snapshot carries the team and who plays what
// while the Winnie has Players on, as the Shared View's does (#685), whatever the Owner's Players switch of What shows:
// the Overlay hides the chips itself. With Players off for the Winnie the snapshot says not a word of the team.

/**
 * Reads the Overlay's snapshot of a Winnie.
 * @param winnie the Winnie, by its share code
 * @param winnie.shareCode its Share Link's code
 * @returns the snapshot
 */
async function overlaySnapshot(winnie: { shareCode: string }) {
  const response = await api(overlayApiPath(winnie));
  expect(response.status).toBe(200);
  return response.json();
}

describe("the Players on the Overlay's snapshot", () => {
  it("while Players is on, it carries the team, who plays what in the order put on, and All", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, cuphead, celeste, hades], chris, lars, steffi } = await teamOnShare(owner);

    const body = await overlaySnapshot(winnie);

    expect(body.winnie.players).toEqual([
      {
        id: chris.id,
        name: "Chris",
        colour: 0,
        initials: "C",
      },
      {
        id: lars.id,
        name: "Lars",
        colour: 1,
        initials: "L",
      },
      {
        id: steffi.id,
        name: "Big Steffi",
        colour: 2,
        initials: "BS",
      },
    ]);
    expect(body.winnie.assignments).toEqual([
      { challengeId: elden!.id, playerId: lars.id },
      { challengeId: elden!.id, playerId: chris.id },
      { challengeId: celeste!.id, playerId: steffi.id },
    ]);
    const allOf = (id: string) => body.winnie.challenges.find((c: { id: string }) => c.id === id).allPlayers;
    expect(allOf(cuphead!.id)).toBe(true);
    expect(allOf(elden!.id)).toBe(false);
    expect(allOf(hades!.id)).toBe(false);
    // The same team as the Shared View's, which stays as it was.
    const shared = await (await api(shareApiPath(winnie))).json();
    expect(body.winnie).toEqual(shared.winnie);
  });

  it("carries them with the Players switch of What shows off too: the Overlay hides the chips", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await teamOnShare(owner);
    const off = await api("/api/user/overlay-settings", {
      as: owner,
      method: "PATCH",
      json: { showPlayers: false },
    });
    expect(off.status).toBe(200);

    const body = await overlaySnapshot(winnie);

    expect(body.overlaySettings.showPlayers).toBe(false);
    expect(body.winnie.players.map((p: { name: string }) => p.name)).toEqual(["Chris", "Lars", "Big Steffi"]);
  });

  it("a change of Players reaches the Overlay's next snapshot", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [, , , hades], steffi } = await teamOnShare(owner);
    await overlaySnapshot(winnie);

    const mo = await addPlayer(owner, winnie.id, "Mo");
    await putOn(owner, winnie.id, mo.id, hades!.id);
    await putOn(owner, winnie.id, steffi.id, hades!.id);

    const body = await overlaySnapshot(winnie);
    expect(body.winnie.players.map((p: { name: string }) => p.name)).toEqual(["Chris", "Lars", "Big Steffi", "Mo"]);
    expect(body.winnie.assignments.filter((a: { challengeId: string }) => a.challengeId === hades!.id)).toEqual([
      { challengeId: hades!.id, playerId: mo.id },
      { challengeId: hades!.id, playerId: steffi.id },
    ]);
  });

  it("a Won Challenge's Players are gone from it on the Overlay too", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden] } = await teamOnShare(owner);
    expect((await patchChallenge(owner, elden!.id, { status: "won" })).status).toBe(200);

    const body = await overlaySnapshot(winnie);

    expect(body.winnie.assignments.map((a: { challengeId: string }) => a.challengeId)).not.toContain(elden!.id);
  });

  it("while Players is off, it carries no team, no assignments and no All", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await teamOnShare(owner);
    await setPlayerSwitches(owner, winnie.id, { playersOn: false });

    const response = await api(overlayApiPath(winnie));
    const text = await response.text();
    const body = JSON.parse(text);

    expect(Object.keys(body.winnie)).not.toContain("players");
    expect(Object.keys(body.winnie)).not.toContain("assignments");
    for (const c of body.winnie.challenges)
      expect(Object.keys(c)).not.toContain("allPlayers");
    for (const name of ["Chris", "Lars", "Big Steffi"])
      expect(text).not.toContain(name);
  });
});
