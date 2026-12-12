import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { NO_SHARE_CODE, overlayApiPath, shareApiPath, unusedShareCode } from "../support/share-address";
import { api } from "./api";
import { confirmReset, createChallenge, createGauntlet, expectError, ISO, lose, patchChallenge, SERVER_NOW, setPlayerSwitches, teamOnShare, winnieWith } from "./helpers";

function share(winnie: { shareCode: string }, owner?: SignedInOwner): Promise<Response> {
  return api(shareApiPath(winnie), { as: owner });
}

describe("reading a Share Link", () => {
  it("a Viewer signed out gets the Winnie and serverNow", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1, c2] } = await winnieWith(owner, [
      { game: "Game One", spec: "Any%" },
      { game: "Game Two", target: 3 },
    ], "Share me");
    // A running timer makes a running field visible.
    const started = await api(`/api/challenges/${c1.id}/timer`, {
      as: owner,
      method: "POST",
      json: { action: "start" },
    });
    expect(started.status).toBe(200);

    const response = await share(winnie);

    expect(response.status).toBe(200);
    const text = await response.text();
    const body = JSON.parse(text);
    expect(Object.keys(body).sort()).toEqual(["language", "serverNow", "winnie"]);
    expect(Object.keys(body.winnie).sort()).toEqual([
      // The Shared View shows it (#740); the Overlay never does
      "briefing",
      "challenges",
      "createdAt",
      "firstCompletedAt",
      // Standard or Gauntlet (spec #698): a Standard Winnie carries nothing else of the Game Mode
      "gameMode",
      // The Winnie state reads Given up off it (spec #165)
      "givenUpAt",
      "name",
      "totalAccumulatedSeconds",
      "totalRunningSince",
      // Whether the Shared View and the Overlay show Losses (#618)
      "trackLosses",
    ]);
    expect(body.winnie).toMatchObject({
      name: "Share me",
      totalAccumulatedSeconds: 0,
      firstCompletedAt: null,
      givenUpAt: null,
    });
    expect(body.winnie.createdAt).toMatch(ISO);
    expect(body.winnie.totalRunningSince).toMatch(ISO);

    const challengeKeys = [
      "accumulatedSeconds",
      "count",
      "game",
      "id",
      // The Shared View and the Overlay show them while the Winnie tracks Losses (#620)
      "losses",
      // A Challenge's Note is public on purpose (#581)
      "note",
      "pinned",
      "position",
      "runningSince",
      "spec",
      "status",
      "target",
    ];
    expect(body.winnie.challenges).toHaveLength(2);
    for (const challenge of body.winnie.challenges)
      expect(Object.keys(challenge).sort()).toEqual(challengeKeys);
    expect(body.winnie.challenges[0]).toMatchObject({
      id: c1.id,
      game: "Game One",
      spec: "Any%",
      status: "active",
      position: 0,
      pinned: false,
      target: 0,
      count: 0,
      accumulatedSeconds: 0,
    });
    expect(body.winnie.challenges[0].runningSince).toMatch(ISO);
    expect(body.winnie.challenges[1]).toMatchObject({
      id: c2.id,
      game: "Game Two",
      spec: "",
      status: "todo",
      position: 1,
      pinned: false,
      target: 3,
      count: 0,
      accumulatedSeconds: 0,
      runningSince: null,
    });

    // serverNow is the database clock that stamped the start, so it is never earlier than it.
    expect(body.serverNow).toMatch(SERVER_NOW);
    expect(Date.parse(body.serverNow)).toBeGreaterThanOrEqual(Date.parse(body.winnie.challenges[0].runningSince));

    // Nothing private reaches a Viewer.
    for (const privateField of [
      "ownerId",
      "shareSlug",
      "shareCode",
      "playersOn",
    ])
      expect(text).not.toContain(privateField);
  });

  it("a signed-in Owner who is not the Owner gets the same Winnie", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "Same for all");

    const signedOut = await share(winnie);
    const signedIn = await share(winnie, other);

    expect(signedOut.status).toBe(200);
    expect(signedIn.status).toBe(200);
    expect((await signedIn.json()).winnie).toEqual((await signedOut.json()).winnie);
  });

  it("the Share Link's data says when the Winnie first became Complete, and keeps saying it after an un-win", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [c1] } = await winnieWith(owner, [
      { game: "One" },
    ], "Won once");
    const setStatus = async (status: string) => {
      const response = await api(`/api/challenges/${c1.id}`, {
        as: owner,
        method: "PATCH",
        json: { status },
      });
      expect(response.status).toBe(200);
      return response.json();
    };
    const won = await setStatus("won");
    expect(won.firstCompletedAt).toMatch(ISO);

    const complete = await (await share(winnie)).json();
    expect(complete.winnie.firstCompletedAt).toBe(won.firstCompletedAt);

    await setStatus("todo");
    const reopened = await (await share(winnie)).json();
    expect(reopened.winnie.challenges[0].status).toBe("todo");
    expect(reopened.winnie.firstCompletedAt).toBe(won.firstCompletedAt);
  });
});

describe("the Owner's language on a Share Link (#545)", () => {
  function saveLanguage(language: string, owner: SignedInOwner) {
    return api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language },
    });
  }

  it("an Owner who never chose a language yields English", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);

    const body = await (await share(winnie)).json();

    expect(body.language).toBe("en");
  });

  it("the snapshot carries the language the Owner chose, and the next one follows a change", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);

    expect((await saveLanguage("de", owner)).status).toBe(200);
    expect((await (await share(winnie)).json()).language).toBe("de");

    expect((await saveLanguage("en", owner)).status).toBe(200);
    expect((await (await share(winnie)).json()).language).toBe("en");
  });

  it("a Viewer's own language changes nothing: the snapshot speaks the Owner's", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner("A Viewer");
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await saveLanguage("de", owner);
    await saveLanguage("en", viewer);

    const asViewer = await share(winnie, viewer);

    expect((await asViewer.json()).language).toBe("de");
  });

  it("the snapshot names no Owner: the language is the only thing read of the account", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Game One" },
    ]);
    await saveLanguage("de", owner);

    const text = await (await share(winnie)).text();

    expect(text).not.toContain(owner.user.id);
    expect(text).not.toContain(owner.user.email);
    expect(Object.keys(JSON.parse(text).winnie)).not.toContain("owner");
  });
});

describe("a Share Link that does not lead to a Winnie", () => {
  it("the share endpoint answers by share code alone: not by the Winnie's id, its old UUID or its whole address", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "By code");

    await expectError(await share({ shareCode: winnie.id }), 400, "invalid");
    await expectError(await share({ shareCode: winnie.shareSlug }), 400, "invalid");
    await expectError(await share({ shareCode: `by-code-${winnie.shareCode}` }), 400, "invalid");
  });

  it("a Share Link to a deleted Winnie is not found", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ], "Soon gone");
    expect((await share(winnie)).status).toBe(200);

    const deleted = await api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" });
    expect(deleted.status).toBe(200);

    await expectError(await share(winnie), 404, "winnie-not-found");
  });

  it("an unknown Share Link is not found", async () => {
    await expectError(await share({
      shareCode: unusedShareCode(),
    }), 404, "winnie-not-found");
  });

  it.each([
    ["a look-alike the codes leave out", NO_SHARE_CODE],
    ["five characters", "x7k2q"],
    ["seven characters", "x7k2qpa"],
    ["upper case", "X7K2QP"],
  ])("a share code of %s is a validation error", async (_what, shareCode) => {
    await expectError(await share({ shareCode }), 400, "invalid");
  });
});

describe("the Players on a Share Link (spec #481, #685)", () => {
  it("while Players is on, a Viewer gets the team, who plays what and All", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, cuphead, celeste, hades], chris, lars, steffi } = await teamOnShare(owner);

    const response = await share(winnie);
    expect(response.status).toBe(200);
    const text = await response.text();
    const body = JSON.parse(text);

    // The team in the order added: what the legend and the chips show, nothing more.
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
    // Who plays what, in the order they were put on.
    expect(body.winnie.assignments).toEqual([
      { challengeId: elden!.id, playerId: lars.id },
      { challengeId: elden!.id, playerId: chris.id },
      { challengeId: celeste!.id, playerId: steffi.id },
    ]);
    const allOf = (id: string) => body.winnie.challenges.find((c: { id: string }) => c.id === id).allPlayers;
    expect(allOf(cuphead!.id)).toBe(true);
    expect(allOf(elden!.id)).toBe(false);
    expect(allOf(hades!.id)).toBe(false);

    // The Owner's switches are not the Viewers' business.
    for (const privateField of ["playersOn", "severalAtOnce", "winnieId"])
      expect(text).not.toContain(privateField);
  });

  it("a Won Challenge sends its Players back to the Bench and ends All on the Share Link too", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, cuphead] } = await teamOnShare(owner);
    expect((await patchChallenge(owner, elden!.id, { status: "won" })).status).toBe(200);
    expect((await patchChallenge(owner, cuphead!.id, { status: "won" })).status).toBe(200);

    const body = await (await share(winnie)).json();

    expect(body.winnie.assignments.map((a: { challengeId: string }) => a.challengeId)).not.toContain(elden!.id);
    expect(body.winnie.challenges.find((c: { id: string }) => c.id === cuphead!.id).allPlayers).toBe(false);
  });

  it("while Players is off, a Viewer gets no team, no assignments and no All: the payload is as without Players", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await teamOnShare(owner);
    await setPlayerSwitches(owner, winnie.id, { playersOn: false });

    const response = await share(winnie);
    const text = await response.text();
    const body = JSON.parse(text);

    expect(Object.keys(body.winnie)).not.toContain("players");
    expect(Object.keys(body.winnie)).not.toContain("assignments");
    for (const c of body.winnie.challenges)
      expect(Object.keys(c)).not.toContain("allPlayers");
    for (const name of ["Chris", "Lars", "Big Steffi"])
      expect(text).not.toContain(name);
  });

  it("switching Players on again brings the team back to the Share Link", async () => {
    const owner = await signInAsOwner();
    const { winnie, lars } = await teamOnShare(owner);
    await setPlayerSwitches(owner, winnie.id, { playersOn: false });
    await setPlayerSwitches(owner, winnie.id, { playersOn: true });

    const body = await (await share(winnie)).json();

    expect(body.winnie.players.map((p: { name: string }) => p.name)).toEqual(["Chris", "Lars", "Big Steffi"]);
    expect(body.winnie.assignments).toContainEqual(expect.objectContaining({ playerId: lars.id }));
  });
});

describe("a Gauntlet's Share Link (spec #698, #737)", () => {
  it("carries the Game Mode, the Lives, the Run and each Challenge's Run beside its totals, and no Reset before the first", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    await lose(owner, celeste.id);

    const body = await (await share(gauntlet)).json();

    expect(body.winnie).toMatchObject({
      gameMode: "gauntlet",
      lives: 2,
      livesPerChallenge: false,
      inOrder: false,
      runNumber: 1,
      runStartSeconds: 0,
      // The Loss played the Run (#739)
      runPlayed: true,
      lastReset: null,
    });
    expect(body.winnie.challenges[0]).toMatchObject({
      id: celeste.id,
      losses: 1,
      runLosses: 1,
      runStartSeconds: 0,
    });
  });

  it("after a Reset carries the next Run and the last Reset's Run, game and moment, on the Shared View and the Overlay alike", async () => {
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2, livesPerChallenge: true });
    const celeste = await createChallenge(owner, gauntlet.id, { game: "Celeste" });
    const elden = await createChallenge(owner, gauntlet.id, { game: "Elden Ring" });
    expect((await patchChallenge(owner, celeste.id, { status: "won" })).status).toBe(200);
    await lose(owner, elden.id);
    await confirmReset(owner, elden.id);

    const body = await (await share(gauntlet)).json();

    expect(body.winnie).toMatchObject({
      gameMode: "gauntlet",
      lives: 2,
      livesPerChallenge: true,
      runNumber: 2,
      lastReset: { endedRun: 1, game: "Elden Ring" },
    });
    expect(body.winnie.lastReset.endedAt).toMatch(ISO);
    expect(Date.parse(body.winnie.lastReset.endedAt)).toBeLessThanOrEqual(Date.parse(body.serverNow));
    // The Win is gone, the Run's Losses are back to zero and the totals stay
    expect(body.winnie.challenges.map((c: { status: string }) => c.status)).not.toContain("won");
    expect(body.winnie.challenges.find((c: { id: string }) => c.id === elden.id)).toMatchObject({ losses: 2, runLosses: 0 });

    const overlay = await (await api(overlayApiPath(gauntlet))).json();
    expect(overlay.winnie).toEqual(body.winnie);
  });
});
