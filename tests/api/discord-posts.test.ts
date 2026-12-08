import type { StandInPost, StandInWebhook } from "../support/discord-stand-in";
import type { SignedInOwner } from "../support/owner";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { winnieDiscord } from "../../server/db/schema";
import { DISCORD_PAUSE_AFTER } from "../../shared/constants";
import { createTestDb } from "../support/db";
import { answerAs, DISCORD_STAND_IN_ORIGIN, postsTo, standInWebhook } from "../support/discord-stand-in";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { afterResponse, deleteChallenge, patchChallenge, readWinnie, winnieWith } from "./helpers";

// The Discord notifications' posts (#624, spec #603): each Won and the first Complete of the Owner's own writes post to
// the Winnie's webhook, as far as its switches let them, after the answer. Every post goes to the Discord stand-in,
// never to Discord (`tests/support/discord-stand-in.ts`). The posts run after the answer, so a test waits for them.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

// How long a test waits for posts that run after the answer.
const POSTED_WITHIN = { timeout: 8_000, interval: 100 };

interface Switches {
  notifyWon?: boolean;
  notifyComplete?: boolean;
}

async function withWebhook(owner: SignedInOwner, winnieId: string, switches: Switches): Promise<StandInWebhook> {
  const webhook = standInWebhook();
  const saved = await api(`/api/winnies/${winnieId}/discord`, {
    as: owner,
    method: "PUT",
    json: { webhook: webhook.url },
  });
  expect(saved.status).toBe(200);
  const switched = await api(`/api/winnies/${winnieId}/discord`, { as: owner, method: "PATCH", json: switches });
  expect(switched.status).toBe(200);
  return webhook;
}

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

async function storedRow(winnieId: string) {
  const [row] = await db.select().from(winnieDiscord).where(eq(winnieDiscord.winnieId, winnieId));
  return row;
}

/** Waits until the webhook's failures in a row reached a number: the posts record them after the answer. */
async function failuresReach(winnieId: string, count: number): Promise<void> {
  await expect.poll(async () => (await storedRow(winnieId))?.failuresInARow, POSTED_WITHIN).toBe(count);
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
      content: expect.stringMatching(/^Hades \(Heat 16 clear\) is Won in Kitty vs\. the world! Challenge Timer 00:00 · 1 \/ 2 won\.\nhttps?:\/\/[^/]+\/s\/kitty-vs-the-world-[a-z2-9]{6}$/),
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
      expect.stringMatching(/^Hades is Won/),
      expect.stringMatching(/^Hades is Won/),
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
      expect.stringMatching(/^Celeste is Won in Test Winnie! .* 2 \/ 2 won\./),
      expect.stringMatching(/^Super Mario 64 is Won in Test Winnie! .* 1 \/ 2 won\./),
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

describe("the first Complete", () => {
  it("posts once, after the Won that made it, with how many Challenges it had and its Total Timer", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades, celeste] } = await winnieWith(owner, [
      { game: "Hades" },
      { game: "Celeste" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 1);
    await win(owner, celeste.id);

    expect(contents(await postsOnceThere(webhook, 3))).toEqual([
      expect.stringMatching(/^Hades is Won/),
      expect.stringMatching(/^Celeste is Won .* 2 \/ 2 won\./),
      expect.stringMatching(/^Test Winnie is Complete! All 2 Challenges Won, Total Timer 00:00\.\nhttp.*\/s\/test-winnie-[a-z2-9]{6}$/),
    ]);
  });

  it("posts only the first time: a Complete again after an un-win posts no second one", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, hades.id);
    await postsOnceThere(webhook, 2);
    await unwin(owner, hades.id);
    await win(owner, hades.id);

    expect(contents(await postsOnceThere(webhook, 3))).toEqual([
      expect.stringMatching(/^Hades is Won/),
      expect.stringMatching(/^Test Winnie is Complete! Its one Challenge is Won/),
      expect.stringMatching(/^Hades is Won/),
    ]);
  });

  it("posts when deleting the last Open Challenge makes it Complete", async () => {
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
      expect.stringMatching(/^Test Winnie is Complete! Its one Challenge is Won/),
    ]);
  });

  it("posts nothing while its switch is off", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [hades] } = await winnieWith(owner, [
      { game: "Hades" },
    ]);
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: false });

    await win(owner, hades.id);

    await postsOnceThere(webhook, 1);
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(contents(await postsTo(webhook))).toEqual([
      expect.stringMatching(/^Hades is Won/),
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
    const { winnie, challenges: [hades] } = await winnieWith(german, [
      { game: "Hades" },
    ], "Kitty");
    const webhook = await withWebhook(german, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(german, hades.id);

    expect(contents(await postsOnceThere(webhook, 2))).toEqual([
      expect.stringMatching(/^Hades ist gewonnen in Kitty! Challenge-Timer 00:00 · 1 \/ 1 gewonnen\./),
      expect.stringMatching(/^Kitty ist fertig! Ihre eine Challenge ist gewonnen, Gesamt-Timer 00:00\./),
    ]);
  });

  it("carry a name with @everyone as written, with mentions off, so it pings nobody", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [game] } = await winnieWith(owner, [
      { game: "@everyone" },
    ], "@here run");
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    await win(owner, game.id);

    const posts = await postsOnceThere(webhook, 2);
    expect(posts.map(post => post.body)).toEqual([
      {
        content: expect.stringMatching(/^@everyone is Won in @here run!/),
        allowed_mentions: { parse: [] },
      },
      {
        content: expect.stringMatching(/^@here run is Complete!/),
        allowed_mentions: { parse: [] },
      },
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
    const webhook = await withWebhook(owner, winnie.id, { notifyWon: true, notifyComplete: true });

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

    expect(await storedRow(winnie.id)).toMatchObject({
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
    expect(await storedRow(winnie.id)).toMatchObject({ pausedAt: null, lastAnswer: null });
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

    expect(await storedRow(winnie.id)).toMatchObject({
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
      expect.stringMatching(/Winnies/),
      expect.stringMatching(/^Hades is Won/),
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
      expect.stringMatching(/^Hades is Won/),
    ]);
  });
});
