import type { StandInPost, StandInWebhook } from "../support/discord-stand-in";
import type { SignedInOwner } from "../support/owner";
import type { DiscordSwitchesSent } from "./helpers";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { winnieDiscord, winnie as winnieTable } from "../../server/db/schema";
import { DISCORD_PAUSE_AFTER } from "../../shared/constants";
import { createTestDb } from "../support/db";
import { answerAs, DISCORD_STAND_IN_ORIGIN, postsTo, standInWebhook } from "../support/discord-stand-in";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { addPlayer, afterResponse, challengeTimerOk, createChallenge, deleteChallenge, giveUp, MIN_RUN_MS, patchChallenge, pickUp, postWinnie, putOn, readWinnie, recordLoss, setPlayerSwitches, setTrackLosses, storedDiscordRow, undoLoss, winnieWith, withWebhook } from "./helpers";

// The Discord notifications' posts (#624, spec #603; the Celebration and Losses of spec #629): each Won, the first
// Complete and each Loss of the Owner's own writes post to the Winnie's webhook, as far as its switches let them, after the answer. The Won that
// makes the Winnie Complete for the first time posts the Celebration instead of its Won, while the Celebration is on. Every post goes to the Discord stand-in,
// never to Discord (`tests/support/discord-stand-in.ts`). The posts run after the answer, so a test waits for them.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

// How long a test waits for posts that run after the answer.
const POSTED_WITHIN = { timeout: 8_000, interval: 100 };

async function win(owner: SignedInOwner, challengeId: string): Promise<Response> {
  const response = await patchChallenge(owner, challengeId, { status: "won" });
  expect(response.status).toBe(200);
  return response;
}

async function unwin(owner: SignedInOwner, challengeId: string): Promise<void> {
  expect((await patchChallenge(owner, challengeId, { status: "todo" })).status).toBe(200);
}

function step(owner: SignedInOwner, challengeId: string): Promise<Response> {
  return api(`/api/challenges/${challengeId}/counter`, {
    as: owner,
    method: "PATCH",
    json: { op: "step", delta: 1 },
  });
}

/** Waits until the webhook received this many posts, and answers them. */
async function postsOnceThere(webhook: StandInWebhook, count: number): Promise<StandInPost[]> {
  await expect.poll(async () => (await postsTo(webhook)).length, POSTED_WITHIN).toBe(count);
  return postsTo(webhook);
}

function contents(posts: StandInPost[]): string[] {
  return posts.map(post => (post.body as { content: string }).content);
}

/** A Winnie that tracks Losses, with one Challenge on it. */
async function trackingWith(owner: SignedInOwner, challenge: { game: string; spec?: string }) {
  const created = await postWinnie(owner, { name: "Losses count", trackLosses: true });
  expect(created.status).toBe(200);
  const winnie = await created.json() as { id: string; shareCode: string };
  return { winnie, challenge: await createChallenge(owner, winnie.id, challenge) };
}

async function lose(owner: SignedInOwner, challengeId: string): Promise<void> {
  expect((await recordLoss(owner, challengeId)).status).toBe(200);
}

/** Waits until the webhook's failures in a row reached a number: the posts record them after the answer. */
async function failuresReach(winnieId: string, count: number): Promise<void> {
  await expect.poll(async () => (await storedDiscordRow(db, winnieId))?.failuresInARow, POSTED_WITHIN).toBe(count);
}

describe("a Won", () => {
  it("by the Win toggle posts the Challenge, its Challenge Timer, the progress and the Winnie, with the Share Link and mentions off", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades", spec: "Heat 16 clear" },
      { game: "Celeste" },
    ], "Kitty vs. the world");
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });

    await win(owner, hades.id);

    const [post] = await postsOnceThere(webhook, 1);
    expect(post!.body).toEqual({
      content: expect.stringMatching(/^Hades \(Heat 16 clear\) won in Kitty vs\. the world! 1 \/ 2 Challenges won so far\.\nhttps?:\/\/[^/]+\/s\/kitty-vs-the-world-[a-z2-9]{6}$/),
      allowed_mentions: { parse: [] },
    });
    expect((post!.body as { content: string }).content).toContain(`-${winnie.shareCode}`);
  });

  it("answers the Owner as it did before: the row, without what it tells Discord", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    await withWebhook(owner, winnie.id, { notifyWon: true });

    const answer = await (await win(owner, hades.id)).json();

    expect(answer).toMatchObject({ id: hades.id, status: "won", firstCompletedNow: true });
    expect(answer).not.toHaveProperty("wonNow");
  });

  it("posts again after an un-win, each time it is Won", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await unwin(owner, hades.id);
    await win(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^Hades won/),
      expect.stringMatching(/^Hades won/),
    ]);
  });

  it("by a Counter posts once, on the step that reaches its Target, not on a step past it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [mario, celeste] } = await winnieWith(owner, [
      { game: "Super Mario 64", target: 2 },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });

    expect((await step(owner, mario.id)).status).toBe(200);
    expect((await step(owner, mario.id)).status).toBe(200);
    expect((await step(owner, mario.id)).status).toBe(200);
    await win(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 2)).sort()).toEqual([
      expect.stringMatching(/^Celeste won in Test Winnie! 2 \/ 2 Challenges won so far\./),
      expect.stringMatching(/^Super Mario 64 won in Test Winnie! 1 \/ 2 Challenges won so far\./),
    ]);
    // Nothing more arrives
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(await postsTo(webhook)).toHaveLength(2);
  });

  it("posts nothing while its switch is off", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
      { game: "Tetris Effect" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: false, notifyComplete: true });

    await win(owner, hades.id);
    await win(owner, celeste.id);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });
});

describe("the Won that completes the Winnie", () => {
  it("posts only the Celebration while Won and the Celebration are on: the last Challenge, how many and the Total Timer", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste", spec: "Chapter 9" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await win(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^Hades won/),
      expect.stringMatching(/^🎉🏆🎉 Test Winnie IS DONE! 🎉🏆🎉\nCeleste \(Chapter 9\) was the last one – all 2 Challenges won! 🥳🔥 Total Timer: 00:00\. GG! 👑✨\nhttp.*\/s\/test-winnie-[a-z2-9]{6}$/),
    ]);
    // No Won post follows it
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(await postsTo(webhook)).toHaveLength(2);
  });

  it("posts nothing before it while only the Celebration is on, then the Celebration", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: false, notifyComplete: true });

    await win(owner, hades.id);
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(await postsTo(webhook)).toEqual([]);
    await win(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^🎉🏆🎉 Test Winnie IS DONE! 🎉🏆🎉\nCeleste was the last one/),
    ]);
  });

  it("posts a normal Won while only Won is on", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: false });

    await win(owner, hades.id);

    await postsOnceThere(webhook, 1);
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(contents(await postsTo(webhook))).toEqual([
      expect.stringMatching(/^Hades won in Test Winnie! 1 \/ 1 Challenges won so far\./),
    ]);
  });

  it("posts nothing while both are off", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: false, notifyComplete: false });

    await win(owner, hades.id);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });

  it("celebrates only the first time: a Complete again after an un-win posts a normal Won", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await unwin(owner, hades.id);
    await win(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^🎉🏆🎉 Test Winnie IS DONE! 🎉🏆🎉\nHades was the only one – and it’s won!/),
      expect.stringMatching(/^Hades won in Test Winnie! 1 \/ 1 Challenges won so far\./),
    ]);
  });

  it("celebrates no second time while only the Celebration is on: a Complete again after an un-win posts nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyComplete: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await unwin(owner, hades.id);
    await win(owner, hades.id);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(1);
  });
});

describe("a first Complete without a Won", () => {
  it("posts the Celebration without a game when deleting the last Open Challenge makes it Complete", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyComplete: true });
    await win(owner, hades.id);

    const deleted = await deleteChallenge(owner, celeste.id);

    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({
      id: celeste.id,
      complete: true,
      firstCompletedAt: expect.any(String),
      firstCompletedNow: true,
    });
    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^🎉🏆🎉 Test Winnie IS DONE! 🎉🏆🎉\nThe one Challenge is won! 🥳🔥 Total Timer: 00:00\. GG! 👑✨\nhttp/),
    ]);
  });
});

describe("the posts' words", () => {
  it("speak the Owner's chosen language", async () => {
    const owner = await signInAsOwner();
    const chose = await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    });
    const german = afterResponse(owner, chose);
    const { winnie, challenges: [hades, celeste] } = await winnieWith(german, [
      { game: "Hades" },
      { game: "Celeste" },
    ], "Kitty");
    const webhook = await withWebhook(german, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(german, hades.id);
    await postsOnceThere(webhook, 1);
    await win(german, celeste.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^Hades gewonnen in Kitty! Bisher 1 \/ 2 Challenges gewonnen\./),
      expect.stringMatching(/^🎉🏆🎉 Kitty IST FERTIG! 🎉🏆🎉\nCeleste war die letzte – alle 2 Challenges gewonnen! 🥳🔥 Gesamt-Timer: 00:00\. GG! 👑✨\n/),
    ]);
  });

  it("carry a name with @everyone as written, with mentions off, so it pings nobody", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [game, celeste] } = await winnieWith(owner, [
      { game: "@everyone" },
      { game: "Celeste" },
    ], "@here run");
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, game.id);
    await postsOnceThere(webhook, 1);
    await win(owner, celeste.id);

    const posts = await postsOnceThere(webhook, 2);
    expect(posts.map(post => post.body)).toEqual([
      {
        content: expect.stringMatching(/^@everyone won in @here run!/),
        allowed_mentions: { parse: [] },
      },
      {
        content: expect.stringMatching(/^🎉🏆🎉 @here run IS DONE!/),
        allowed_mentions: { parse: [] },
      },
    ]);
  });
});

describe("a Loss", () => {
  it("posts the Challenge, the Winnie and the Loss's number, with the Share Link and mentions off", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge: hades } = await trackingWith(owner, { game: "Hades", spec: "Heat 16 clear" });
    const webhook = await withWebhook(owner, winnie.id, { notifyLoss: true });

    await lose(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await lose(owner, hades.id);

    const posts = await postsOnceThere(webhook, 2);
    expect(posts.map(post => post.body)).toEqual([1, 2].map(n => ({
      content: expect.stringMatching(new RegExp(`^💀 Hades \\(Heat 16 clear\\) in Losses count: Loss #${n}\\. Keep going!\\nhttps?://[^/]+/s/losses-count-${winnie.shareCode}$`)),
      allowed_mentions: { parse: [] },
    })));
  });

  it("posts in the Owner's language", async () => {
    const owner = await signInAsOwner();
    const german = afterResponse(owner, await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    }));
    const { winnie, challenge: hades } = await trackingWith(german, { game: "Hades" });
    const webhook = await withWebhook(german, winnie.id, { notifyLoss: true });

    await lose(german, hades.id);

    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^💀 Hades in Losses count: Niederlage Nr\. 1\. Weiter geht’s!\n/),
    ]);
  });

  it("an Undo posts nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge: hades } = await trackingWith(owner, { game: "Hades" });
    const webhook = await withWebhook(owner, winnie.id, { notifyLoss: true });

    await lose(owner, hades.id);
    await postsOnceThere(webhook, 1);
    expect((await undoLoss(owner, hades.id)).status).toBe(200);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(1);
  });

  it("posts nothing while its switch is off, whatever the other two say", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge: hades } = await trackingWith(owner, { game: "Hades" });
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true, notifyLoss: false });

    await lose(owner, hades.id);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });

  it("posts nothing while the Winnie doesn't track Losses, which keeps the switch as it was", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge: hades } = await trackingWith(owner, { game: "Hades" });
    const webhook = await withWebhook(owner, winnie.id, { notifyLoss: true });

    expect((await setTrackLosses(owner, winnie.id, false)).status).toBe(200);
    expect((await recordLoss(owner, hades.id)).status).toBe(409);
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({ notifyLoss: true });

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
    expect((await setTrackLosses(owner, winnie.id, true)).status).toBe(200);
    await lose(owner, hades.id);
    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^💀 Hades in Losses count: Loss #1\./),
    ]);
  });

  it(`counts toward the webhook's failures: ${DISCORD_PAUSE_AFTER} in a row pause it, and nothing posts while it is paused`, async () => {
    const owner = await signInAsOwner();
    const { winnie, challenge: hades } = await trackingWith(owner, { game: "Hades" });
    const webhook = await withWebhook(owner, winnie.id, { notifyLoss: true });
    await answerAs(webhook, {
      kind: "status",
      status: 404,
      body: { message: "Unknown Webhook", code: 10015 },
    });

    for (let failure = 1; failure <= DISCORD_PAUSE_AFTER; failure++) {
      await lose(owner, hades.id);
      await failuresReach(winnie.id, failure);
    }

    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({
      pausedAt: expect.any(String),
      lastAnswer: { status: 404, message: "Unknown Webhook" },
    });
    await answerAs(webhook, { kind: "taken" });
    await lose(owner, hades.id);
    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(DISCORD_PAUSE_AFTER);
  }, 60_000);
});

/** A Winnie of two Challenges, one Won and one running, with its webhook saved: ready to be given up. */
async function runningWithWebhook(owner: SignedInOwner, switches: DiscordSwitchesSent, name = "Kitty vs. the world") {
  const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
    { game: "Hades" },
    { game: "Celeste" },
  ], name);
  await win(owner, hades.id);
  await challengeTimerOk(owner, celeste.id, "start");
  return { winnie, webhook: await withWebhook(owner, winnie.id, switches) };
}

async function giveUpOk(owner: SignedInOwner, winnieId: string): Promise<void> {
  expect((await giveUp(owner, winnieId)).status).toBe(200);
}

describe("a give up (spec #165, #724)", () => {
  it("posts the Winnie, the Won count, the Challenge count and the Total Timer, with the Share Link and mentions off", async () => {
    const owner = await signInAsOwner();
    const { winnie, webhook } = await runningWithWebhook(owner, { notifyGiveUp: true });

    await giveUpOk(owner, winnie.id);

    const posts = await postsOnceThere(webhook, 1);
    expect(posts[0]!.body).toEqual({
      content: expect.stringMatching(new RegExp(`^🏳️ Kitty vs\\. the world was given up\\. 1 / 2 Challenges won, then it was over after (\\d+:)?\\d\\d:\\d\\d\\. Skill issue\\? 🫠\\nhttps?://[^/]+/s/kitty-vs-the-world-${winnie.shareCode}$`)),
      allowed_mentions: { parse: [] },
    });
  });

  it("posts in the Owner's language", async () => {
    const owner = await signInAsOwner();
    const german = afterResponse(owner, await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    }));
    const { winnie, webhook } = await runningWithWebhook(german, { notifyGiveUp: true }, "Kätzchen");

    await giveUpOk(german, winnie.id);

    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(new RegExp(`^🏳️ Kätzchen wurde aufgegeben\\. 1 / 2 Challenges gewonnen, nach (\\d+:)?\\d\\d:\\d\\d war Schluss\\. Skill Issue\\? 🫠\\nhttps?://[^/]+/s/[a-z0-9-]+-${winnie.shareCode}$`)),
    ]);
  });

  it("posts nothing while its switch is off, whatever the other three say", async () => {
    const owner = await signInAsOwner();
    const { winnie, webhook } = await runningWithWebhook(owner, {
      notifyWon: true,
      notifyComplete: true,
      notifyLoss: true,
      notifyGiveUp: false,
    });

    await giveUpOk(owner, winnie.id);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });

  it("posts nothing without a webhook, and the give up stands", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    await challengeTimerOk(owner, (await readWinnie(owner, winnie.id)).challenges[0]!.id, "start");

    await giveUpOk(owner, winnie.id);

    expect((await readWinnie(owner, winnie.id)).givenUpAt).not.toBeNull();
  });

  it("posts once per give up, and picking up again posts nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie, webhook } = await runningWithWebhook(owner, { notifyGiveUp: true });
    // Run long enough to bank a second: picked up again, the Winnie is Paused, not Not started, and can be given up again
    await new Promise(resolve => setTimeout(resolve, MIN_RUN_MS));

    await giveUpOk(owner, winnie.id);
    await postsOnceThere(webhook, 1);
    expect((await pickUp(owner, winnie.id)).status).toBe(200);
    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(1);

    await giveUpOk(owner, winnie.id);
    expect(await postsOnceThere(webhook, 2)).toHaveLength(2);
  });

  it("a refused give up posts nothing", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyGiveUp: true });

    expect((await giveUp(owner, winnie.id)).status).toBe(409);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });

  it("counts toward the webhook's failures, as the other posts do", async () => {
    const owner = await signInAsOwner();
    const { winnie, webhook } = await runningWithWebhook(owner, { notifyGiveUp: true });
    await answerAs(webhook, {
      kind: "status",
      status: 404,
      body: { message: "Unknown Webhook", code: 10015 },
    });

    await giveUpOk(owner, winnie.id);

    await failuresReach(winnie.id, 1);
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({
      pausedAt: null,
      lastAnswer: { status: 404, message: "Unknown Webhook" },
    });
  });

  it("posts nothing while the webhook is paused", async () => {
    const owner = await signInAsOwner();
    const { winnie, webhook } = await runningWithWebhook(owner, { notifyGiveUp: true });
    await db.update(winnieDiscord).set({
      pausedAt: new Date(),
      failuresInARow: DISCORD_PAUSE_AFTER,
    }).where(eq(winnieDiscord.winnieId, winnie.id));

    await giveUpOk(owner, winnie.id);

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });
});

describe("who played (spec #481)", () => {
  /** Switches the Winnie's Players on or off. */
  async function players(owner: SignedInOwner, winnieId: string, playersOn: boolean): Promise<void> {
    expect((await api(`/api/winnies/${winnieId}`, {
      as: owner,
      method: "PATCH",
      json: { playersOn },
    })).status).toBe(200);
  }

  /**
   * A Winnie with Players on, "several at once" on, so that All and single Players stand side by side (#798), tracking
   * Losses, three Challenges and three Players.
   */
  async function teamWinnie(owner: SignedInOwner) {
    const { winnie, challenges } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
      { game: "Tunic" },
    ]);
    await players(owner, winnie.id, true);
    await setPlayerSwitches(owner, winnie.id, { severalAtOnce: true });
    expect((await setTrackLosses(owner, winnie.id, true)).status).toBe(200);
    const chris = await addPlayer(owner, winnie.id, "Chris");
    const lars = await addPlayer(owner, winnie.id, "Lars");
    const steffi = await addPlayer(owner, winnie.id, "Steffi");
    return {
      winnie,
      challenges,
      team: [chris, lars, steffi] as const,
    };
  }

  it("a Won names the Players who were on the Challenge, as they stood when it was Won", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste, tunic], team: [chris, lars, steffi] } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, hades.id);
    await putOn(owner, winnie.id, chris.id, hades.id);
    await putOn(owner, winnie.id, steffi.id, celeste.id);
    await putOn(owner, winnie.id, "all", tunic.id);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await win(owner, tunic.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^Hades won in Test Winnie! Played by Lars and Chris\. 1 \/ 3 Challenges won so far\.\n/),
      expect.stringMatching(/^Tunic won in Test Winnie! Played by everyone\. 2 \/ 3 Challenges won so far\.\n/),
    ]);
  });

  it("a Won of a Challenge nobody played says no line", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await teamWinnie(owner);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });

    await win(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^Hades won in Test Winnie! 1 \/ 3 Challenges won so far\.\n/),
    ]);
  });

  it("a Won after an un-win names who played it the second time, not \"everyone\" of the first", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades], team: [, , steffi] } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", hades.id);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await unwin(owner, hades.id);
    await putOn(owner, winnie.id, steffi.id, hades.id);

    await win(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 2))[1]).toMatch(/^Hades won in Test Winnie! Played by Steffi\. 1 \/ 3/);
  });

  it("a Loss names the Players on the Challenge, or everyone for All", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste], team: [chris, lars, steffi] } = await teamWinnie(owner);
    await putOn(owner, winnie.id, chris.id, hades.id);
    await putOn(owner, winnie.id, lars.id, hades.id);
    await putOn(owner, winnie.id, steffi.id, hades.id);
    await putOn(owner, winnie.id, "all", celeste.id);
    const webhook = await withWebhook(owner, winnie.id, { notifyLoss: true });

    await lose(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await lose(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^💀 Hades in Test Winnie: Loss #1\. Played by Chris, Lars and Steffi\. Keep going!\n/),
      expect.stringMatching(/^💀 Celeste in Test Winnie: Loss #1\. Played by everyone\. Keep going!\n/),
    ]);
  });

  it("the Celebration names every Player the Winnie has, in German too", async () => {
    const owner = await signInAsOwner();
    const german = afterResponse(owner, await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    }));
    const { winnie, challenges: [hades, celeste, tunic], team: [chris] } = await teamWinnie(german);
    await putOn(german, winnie.id, chris.id, tunic.id);
    await win(german, hades.id);
    await win(german, celeste.id);
    const webhook = await withWebhook(german, winnie.id, { notifyComplete: true });

    await win(german, tunic.id);

    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/\nTunic war die letzte – alle 3 Challenges gewonnen! 🥳🔥 Gespielt von Chris, Lars und Steffi\. Gesamt-Timer: /),
    ]);
  });

  it("with Players off, a Won, a Loss and the Celebration say no line, though the team and its places are kept", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste, tunic], team: [chris, lars] } = await teamWinnie(owner);
    await putOn(owner, winnie.id, chris.id, hades.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);
    await putOn(owner, winnie.id, "all", tunic.id);
    await players(owner, winnie.id, false);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyLoss: true, notifyComplete: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await lose(owner, celeste.id);
    await postsOnceThere(webhook, 2);
    await win(owner, celeste.id);
    await postsOnceThere(webhook, 3);
    await win(owner, tunic.id);

    const posted = contents(await postsOnceThere(webhook, 4));
    expect(posted).toEqual([
      expect.stringMatching(/^Hades won in Test Winnie! 1 \/ 3 Challenges won so far\.\n/),
      expect.stringMatching(/^💀 Celeste in Test Winnie: Loss #1\. Keep going!\n/),
      expect.stringMatching(/^Celeste won in Test Winnie! 2 \/ 3 Challenges won so far\.\n/),
      expect.stringMatching(/\nTunic was the last one – all 3 Challenges won! 🥳🔥 Total Timer: /),
    ]);
    expect(posted.join("")).not.toMatch(/Played by/);
  });
});

describe("a Gauntlet's Reset and Celebration (spec #698)", () => {
  /** A Gauntlet with two Shared Lives and its Challenges. */
  async function gauntletWith<const T extends readonly string[]>(owner: SignedInOwner, games: T, settings: Record<string, unknown> = {}) {
    const created = await postWinnie(owner, {
      name: "Kitty vs. the world",
      gameMode: "gauntlet",
      lives: 2,
      ...settings,
    });
    expect(created.status).toBe(200);
    const winnie = await created.json() as { id: string; shareCode: string };
    const challenges: Awaited<ReturnType<typeof createChallenge>>[] = [];
    for (const game of games)
      challenges.push(await createChallenge(owner, winnie.id, { game }));
    return { winnie, challenges: challenges as { -readonly [K in keyof T]: Awaited<ReturnType<typeof createChallenge>> } };
  }

  async function confirmReset(owner: SignedInOwner, challengeId: string): Promise<void> {
    expect((await recordLoss(owner, challengeId, { confirmReset: true })).status).toBe(200);
  }

  /** Sets the Total Timer paused at a time, the Run begun at another, so that the post's numbers can be read. */
  async function totalAt(winnieId: string, totalSeconds: number, runStartSeconds: number): Promise<void> {
    await db.update(winnieTable)
      .set({ totalAccumulatedSeconds: totalSeconds, totalRunningSince: null, runStartSeconds })
      .where(eq(winnieTable.id, winnieId));
  }

  it("with the Reset switch on, the Reset posts once in place of its Loss's post, and other Losses post as usual", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await gauntletWith(owner, ["Hades", "Celeste"]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyLoss: true, notifyReset: true });

    await win(owner, celeste.id);
    await postsOnceThere(webhook, 1);
    await lose(owner, hades.id);
    await postsOnceThere(webhook, 2);
    await totalAt(winnie.id, 9_000, 3_500);
    await confirmReset(owner, hades.id);

    const posted = contents(await postsOnceThere(webhook, 3));
    expect(posted.slice(1)).toEqual([
      expect.stringMatching(/^💀 Hades in Kitty vs\. the world: Loss #1\. Keep going!\n/),
      expect.stringMatching(new RegExp(`^💥 RUN 1 IS OVER! 💥
Hades took the last Life in Kitty vs\\. the world\\. Everything starts over in Run 2\\.
Run 1 lasted 1:31:40 · Won in Run 1: 1 / 2 · Total Timer 2:30:00, kept\\.
https?://[^/]+/s/kitty-vs-the-world-${winnie.shareCode}$`)),
    ]);
    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(3);
  });

  it("with the Reset switch on and the Loss switch off, the Reset still posts", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await gauntletWith(owner, ["Hades"], { lives: 1 });
    const webhook = await withWebhook(owner, winnie.id, { notifyReset: true });

    await confirmReset(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^💥 RUN 1 IS OVER! 💥\nHades took the last Life/),
    ]);
  });

  it("with the Reset switch off, the Loss that resets posts its Loss post while the Loss switch is on, and nothing while it is off", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await gauntletWith(owner, ["Hades"], { lives: 1 });
    const webhook = await withWebhook(owner, winnie.id, { notifyLoss: true });

    await confirmReset(owner, hades.id);
    expect(contents(await postsOnceThere(webhook, 1))).toEqual([
      expect.stringMatching(/^💀 Hades in Kitty vs\. the world: Loss #1\. Keep going!\n/),
    ]);

    expect((await api(`/api/winnies/${winnie.id}/discord`, {
      as: owner,
      method: "PATCH",
      json: { notifyLoss: false },
    })).status).toBe(200);
    await confirmReset(owner, hades.id);
    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(1);
  });

  it("the Reset post names who played the Challenge, as the Loss post does", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await gauntletWith(owner, ["Hades", "Celeste"], { lives: 1 });
    await setPlayerSwitches(owner, winnie.id, { playersOn: true, severalAtOnce: true });
    const lars = await addPlayer(owner, winnie.id, "Lars");
    const steffi = await addPlayer(owner, winnie.id, "Steffi");
    await putOn(owner, winnie.id, lars.id, hades.id);
    await putOn(owner, winnie.id, steffi.id, hades.id);
    await putOn(owner, winnie.id, "all", celeste.id);
    const webhook = await withWebhook(owner, winnie.id, { notifyReset: true });

    await confirmReset(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await confirmReset(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/Run 2\.\nPlayed by Lars and Steffi\.\nRun 1 lasted /),
      expect.stringMatching(/^💥 RUN 2 IS OVER! 💥\nCeleste took the last Life in Kitty vs\. the world\. Everything starts over in Run 3\.\nPlayed by everyone\.\nRun 2 lasted /),
    ]);
  });

  it("the Celebration comes once per Run: not again after an un-win in the same Run, again in the next Run", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await gauntletWith(owner, ["Hades", "Celeste"], { lives: 1 });
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, hades.id);
    await win(owner, celeste.id);
    await postsOnceThere(webhook, 2);
    await unwin(owner, celeste.id);
    await win(owner, celeste.id);
    await postsOnceThere(webhook, 3);
    await unwin(owner, hades.id);
    await confirmReset(owner, hades.id);
    await win(owner, hades.id);
    await postsOnceThere(webhook, 4);
    await win(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 5))).toEqual([
      expect.stringMatching(/^Hades won/),
      expect.stringMatching(/^🎉🏆🎉 Kitty vs\. the world IS DONE!/),
      expect.stringMatching(/^Celeste won/),
      expect.stringMatching(/^Hades won/),
      expect.stringMatching(/^🎉🏆🎉 Kitty vs\. the world IS DONE!/),
    ]);
  });

  it("in a Standard Winnie the Celebration comes once ever", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, hades.id);
    await win(owner, celeste.id);
    await postsOnceThere(webhook, 2);
    await unwin(owner, hades.id);
    await unwin(owner, celeste.id);
    await win(owner, hades.id);
    await postsOnceThere(webhook, 3);
    await win(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 4))).toEqual([
      expect.stringMatching(/^Hades won/),
      expect.stringMatching(/IS DONE!/),
      expect.stringMatching(/^Hades won/),
      expect.stringMatching(/^Celeste won/),
    ]);
  });
});

describe("the admin panel's writes", () => {
  it("post nothing: an admin Won, an admin Complete and an admin delete", async () => {
    const owner = await signInAsOwner();
    const admin = await signInAsAdmin();
    const { winnie, challenges: [hades, celeste, tetris] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
      { game: "Tetris Effect" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true, notifyLoss: true });

    expect((await api(`/api/admin/challenges/${hades.id}`, {
      as: admin,
      method: "PATCH",
      json: { won: true },
    })).status).toBe(200);
    expect((await api(`/api/admin/challenges/${celeste.id}`, {
      as: admin,
      method: "PATCH",
      json: { won: true },
    })).status).toBe(200);
    expect((await api(`/api/admin/challenges/${tetris.id}`, { as: admin, method: "DELETE" })).status).toBe(200);
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).not.toBeNull();

    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toEqual([]);
  });
});

describe("a slow Discord", () => {
  it("leaves the Won's answer as fast, and the post still arrives", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    await answerAs(webhook, { kind: "slow", ms: 3_000 });

    const started = performance.now();
    await win(owner, hades.id);
    const took = performance.now() - started;

    expect(took).toBeLessThan(1_500);
    expect((await readWinnie(owner, winnie.id)).challenges.find(c => c.id === hades.id)?.status).toBe("won");
    await postsOnceThere(webhook, 1);
  });

  it("a Won stands when Discord refuses the post", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    await answerAs(webhook, {
      kind: "status",
      status: 500,
      body: { message: "Internal Server Error" },
    });

    await win(owner, hades.id);

    await failuresReach(winnie.id, 1);
    expect((await readWinnie(owner, winnie.id)).challenges.find(c => c.id === hades.id)?.status).toBe("won");
  });
});

describe("failures", () => {
  it("each failed post counts one and keeps Discord's answer, which the Owner reads; a post Discord takes resets the count", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    await answerAs(webhook, {
      kind: "status",
      status: 404,
      body: { message: "Unknown Webhook", code: 10015 },
    });

    await win(owner, hades.id);
    await failuresReach(winnie.id, 1);
    await unwin(owner, hades.id);
    await answerAs(webhook, { kind: "no-answer" });
    await win(owner, hades.id);
    await failuresReach(winnie.id, 2);

    expect(await storedDiscordRow(db, winnie.id)).toMatchObject({
      pausedAt: null,
      lastAnswer: { status: null, message: null },
    });
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({
      pausedAt: null,
      lastAnswer: { status: null, message: null },
    });

    await unwin(owner, hades.id);
    await answerAs(webhook, { kind: "taken" });
    await win(owner, hades.id);
    await failuresReach(winnie.id, 0);
    expect(await storedDiscordRow(db, winnie.id)).toMatchObject({ pausedAt: null, lastAnswer: null });
  });

  it("a post that Discord's host redirects elsewhere is not followed: it counts one, with no answer", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    // Where the redirect leads: another webhook on the stand-in, which a followed redirect would post to.
    const elsewhere = standInWebhook();
    await answerAs(webhook, {
      kind: "redirect",
      to: `${DISCORD_STAND_IN_ORIGIN}${new URL(elsewhere.url).pathname}`,
    });

    await win(owner, hades.id);
    await failuresReach(winnie.id, 1);

    expect(await storedDiscordRow(db, winnie.id)).toMatchObject({
      lastAnswer: { status: null, message: null },
    });
    expect(await postsTo(webhook)).toHaveLength(1);
    expect(await postsTo(elsewhere)).toEqual([]);
  });

  it(`${DISCORD_PAUSE_AFTER} in a row pause the webhook: the Owner reads since when and Discord's answer, and nothing posts while it is paused`, async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    await answerAs(webhook, {
      kind: "status",
      status: 404,
      body: { message: "Unknown Webhook", code: 10015 },
    });

    for (let failure = 1; failure <= DISCORD_PAUSE_AFTER; failure++) {
      await win(owner, hades.id);
      await failuresReach(winnie.id, failure);
      await unwin(owner, hades.id);
    }

    const { discord } = await readWinnie(owner, winnie.id);
    expect(discord).toMatchObject({
      pausedAt: expect.any(String),
      lastAnswer: { status: 404, message: "Unknown Webhook" },
    });

    await answerAs(webhook, { kind: "taken" });
    await win(owner, hades.id);
    await new Promise(resolve => setTimeout(resolve, 1_000));
    expect(await postsTo(webhook)).toHaveLength(DISCORD_PAUSE_AFTER);
  }, 60_000);

  it("a test Discord takes lifts the pause, and the next Won posts", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true });
    await db.update(winnieDiscord)
      .set({
        failuresInARow: DISCORD_PAUSE_AFTER,
        pausedAt: new Date(),
        lastAnswer: { status: 404, message: "Unknown Webhook" },
      })
      .where(eq(winnieDiscord.winnieId, winnie.id));

    await win(owner, hades.id);
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(await postsTo(webhook)).toEqual([]);

    const tested = await api(`/api/winnies/${winnie.id}/discord/test`, { as: owner, method: "POST" });
    expect((await tested.json()).discord).toMatchObject({ pausedAt: null, lastAnswer: null });
    await unwin(owner, hades.id);
    await win(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^Heyhey, quick little test-test for the connection to your Winnie \(Test Winnie\)$/),
      expect.stringMatching(/^Hades won/),
    ]);
  });

  it("a new webhook lifts the pause, and the next Won posts to it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    await withWebhook(owner, winnie.id, { notifyWon: true });
    await db.update(winnieDiscord)
      .set({
        failuresInARow: DISCORD_PAUSE_AFTER,
        pausedAt: new Date(),
        lastAnswer: { status: 404, message: "Unknown Webhook" },
      })
      .where(eq(winnieDiscord.winnieId, winnie.id));
    const fresh = standInWebhook();

    const replaced = await api(`/api/winnies/${winnie.id}/discord`, {
      as: owner,
      method: "PUT",
      json: { webhook: fresh.url },
    });
    expect(await replaced.json()).toMatchObject({ notifyWon: true, pausedAt: null, lastAnswer: null });
    await win(owner, hades.id);

    expect(contents(await postsOnceThere(fresh, 1))).toEqual([
      expect.stringMatching(/^Hades won/),
    ]);
  });
});
