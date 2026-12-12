import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { NO_SHARE_CODE, shareApiPath, unusedShareCode } from "../support/share-address";
import { api } from "./api";
import { expectError, ISO, SERVER_NOW, winnieWith } from "./helpers";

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
