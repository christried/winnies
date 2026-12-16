import type { StandInWebhook } from "../support/discord-stand-in";
import type { SignedInOwner } from "../support/owner";
import type { DiscordSummaryRow } from "../support/rows";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { winnieDiscord } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { answerAs, postsTo, standInWebhook } from "../support/discord-stand-in";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { copyApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { afterResponse, createChallenge, createWinnie, expectError, expectValidationError, listAdminWinnies, postWinnie, readWinnie, storedDiscordRow } from "./helpers";

// The Discord notifications' webhook (#623, spec #603): saved, shown only by its last four characters, replaced,
// removed, tested, and stored with Create. Every post goes to the Discord stand-in, never to Discord
// (`tests/support/discord-stand-in.ts`).

const { pool, db } = createTestDb();
afterAll(() => pool.end());

const INVITE = "https://discord.gg/kittyspeedruns";
const BROKEN_ID = "https://discord.com/api/webhooks/kitty/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
const NO_TOKEN = "https://discord.com/api/webhooks/118912345678901234";
const OTHER_HOST = "https://example.com/api/webhooks/118912345678901234/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

function saveWebhook(owner: SignedInOwner | undefined, winnieId: string, webhook: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/discord`, {
    as: owner,
    method: "PUT",
    json: { webhook },
  });
}

function setSwitches(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/discord`, { as: owner, method: "PATCH", json: body });
}

function removeWebhook(owner: SignedInOwner | undefined, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/discord`, { as: owner, method: "DELETE" });
}

function sendTest(owner: SignedInOwner | undefined, winnieId: string): Promise<Response> {
  return api(`/api/winnies/${winnieId}/discord/test`, { as: owner, method: "POST" });
}

function sendTestAlong(owner: SignedInOwner | undefined, webhook: unknown, winnie?: string): Promise<Response> {
  return api("/api/discord/test", {
    as: owner,
    method: "POST",
    json: {
      webhook,
      ...(winnie !== undefined && { winnie }),
    },
  });
}

async function saved(owner: SignedInOwner, winnieId: string, webhook: StandInWebhook): Promise<DiscordSummaryRow> {
  const response = await saveWebhook(owner, winnieId, webhook.url);
  expect(response.status).toBe(200);
  return response.json();
}

/** Fails when a text holds the webhook or a part of it beyond its last four characters. */
function expectNoWebhookIn(text: string, webhook: StandInWebhook) {
  const token = webhook.url.split("/").at(-1)!;
  expect(text).not.toContain(token.slice(0, -4));
  expect(text).not.toContain(webhook.id);
  expect(text).not.toContain("api/webhooks");
}

describe("saving a webhook", () => {
  it("answers only its last four characters, with all three switches off and nothing paused", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();

    const response = await saveWebhook(owner, winnie.id, `  ${webhook.url} `);

    expect(response.status).toBe(200);
    const text = await response.text();
    expectNoWebhookIn(text, webhook);
    expect(JSON.parse(text)).toEqual({
      webhookLastFour: webhook.lastFour,
      notifyWon: false,
      notifyComplete: false,
      notifyLoss: false,
      notifyGiveUp: false,
      notifyReset: false,
      pausedAt: null,
      lastAnswer: null,
    });
  });

  it("the Owner's read of the Winnie carries the same summary and no more", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);

    const response = await api(`/api/winnies/${winnie.id}`, { as: owner });
    const text = await response.text();

    expectNoWebhookIn(text, webhook);
    expect(JSON.parse(text).discord).toEqual({
      webhookLastFour: webhook.lastFour,
      notifyWon: false,
      notifyComplete: false,
      notifyLoss: false,
      notifyGiveUp: false,
      notifyReset: false,
      pausedAt: null,
      lastAnswer: null,
    });
  });

  it("a Winnie without a webhook reads none", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect((await readWinnie(owner, winnie.id)).discord).toBeNull();
  });

  it("the database holds the webhook only encrypted", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);

    const row = await storedDiscordRow(db, winnie.id);

    expect(row?.webhookLastFour).toBe(webhook.lastFour);
    expectNoWebhookIn(JSON.stringify(row), webhook);
    expect(row?.webhookSealed).toMatch(/^v1\./);
  });

  it.each([
    ["an invite link", INVITE, "webhook-invite"],
    ["an invite link on discord.com", "https://discord.com/invite/kittyspeedruns", "webhook-invite"],
    ["an address on another host", OTHER_HOST, "webhook-not-discord"],
    ["the webhook path with a broken id", BROKEN_ID, "webhook-invalid"],
    ["the webhook path with a missing token", `${NO_TOKEN}/`, "webhook-invalid"],
    ["a channel link", "https://discord.com/channels/118912345678901234/118912345678901235", "webhook-not-discord"],
    ["nothing", "  ", "webhook-required"],
  ] as const)("refuses %s with its own code and saves nothing", async (_case, value, code) => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await expectValidationError(await saveWebhook(owner, winnie.id, value), "webhook", code);

    expect(await storedDiscordRow(db, winnie.id)).toBeUndefined();
  });

  it("is refused on another Owner's Winnie and for nobody signed in", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await expectError(await saveWebhook(stranger, winnie.id, standInWebhook().url), 403, "not-your-winnie");
    await expectError(await saveWebhook(undefined, winnie.id, standInWebhook().url), 401, "not-signed-in");
    expect(await storedDiscordRow(db, winnie.id)).toBeUndefined();
  });
});

describe("replacing a webhook", () => {
  it("the new one takes the old one's place and keeps the switches", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const old = standInWebhook();
    const next = standInWebhook();
    await saved(owner, winnie.id, old);
    await setSwitches(owner, winnie.id, { notifyWon: true });

    const replaced = await saved(owner, winnie.id, next);

    expect(replaced).toMatchObject({ webhookLastFour: next.lastFour, notifyWon: true, notifyComplete: false });
    expect((await sendTest(owner, winnie.id)).status).toBe(200);
    expect(await postsTo(next)).toHaveLength(1);
    expect(await postsTo(old)).toEqual([]);
  });

  it("the current one keeps working when the new one is refused", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const current = standInWebhook();
    await saved(owner, winnie.id, current);

    await expectValidationError(await saveWebhook(owner, winnie.id, INVITE), "webhook", "webhook-invite");

    expect((await readWinnie(owner, winnie.id)).discord?.webhookLastFour).toBe(current.lastFour);
    expect((await sendTest(owner, winnie.id)).status).toBe(200);
    expect(await postsTo(current)).toHaveLength(1);
  });

  it("a saved webhook posts again after a pause", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());
    await db.update(winnieDiscord)
      .set({
        failuresInARow: 10,
        pausedAt: new Date(),
        lastAnswer: { status: 404, message: "Unknown Webhook" },
      })
      .where(eq(winnieDiscord.winnieId, winnie.id));

    const replaced = await saved(owner, winnie.id, standInWebhook());

    expect(replaced.pausedAt).toBeNull();
    expect(await storedDiscordRow(db, winnie.id)).toMatchObject({ failuresInARow: 0, pausedAt: null, lastAnswer: null });
  });
});

describe("removing a webhook", () => {
  it("removes it and its switches: the Winnie reads none, and its test and switches are refused", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);
    await setSwitches(owner, winnie.id, { notifyWon: true, notifyComplete: true });

    const response = await removeWebhook(owner, winnie.id);

    expect(response.status).toBe(204);
    expect((await readWinnie(owner, winnie.id)).discord).toBeNull();
    expect(await storedDiscordRow(db, winnie.id)).toBeUndefined();
    await expectError(await sendTest(owner, winnie.id), 409, "no-discord-webhook");
    await expectError(await setSwitches(owner, winnie.id, { notifyWon: true }), 409, "no-discord-webhook");
    expect(await postsTo(webhook)).toEqual([]);
  });

  it("is refused on another Owner's Winnie, which keeps its webhook", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());

    await expectError(await removeWebhook(stranger, winnie.id), 403, "not-your-winnie");

    expect(await storedDiscordRow(db, winnie.id)).toBeDefined();
  });

  it("goes with its Winnie", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());

    expect((await api(`/api/winnies/${winnie.id}`, { as: owner, method: "DELETE" })).status).toBeLessThan(300);

    expect(await storedDiscordRow(db, winnie.id)).toBeUndefined();
  });
});

describe("the switches", () => {
  it("each saves on its own and holds on the next read", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());

    const won = await setSwitches(owner, winnie.id, { notifyWon: true });

    expect(won.status).toBe(200);
    expect(await won.json()).toMatchObject({ notifyWon: true, notifyComplete: false, notifyLoss: false });
    await setSwitches(owner, winnie.id, { notifyComplete: true });
    await setSwitches(owner, winnie.id, { notifyWon: false });
    const loss = await setSwitches(owner, winnie.id, { notifyLoss: true });
    expect(await loss.json()).toMatchObject({ notifyWon: false, notifyComplete: true, notifyLoss: true });
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({
      notifyWon: false,
      notifyComplete: true,
      notifyLoss: true,
      notifyGiveUp: false,
    });
    const giveUp = await setSwitches(owner, winnie.id, { notifyGiveUp: true });
    expect(await giveUp.json()).toMatchObject({
      notifyWon: false,
      notifyComplete: true,
      notifyLoss: true,
      notifyGiveUp: true,
    });
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({ notifyGiveUp: true });
    const reset = await setSwitches(owner, winnie.id, { notifyReset: true });
    expect(await reset.json()).toMatchObject({ notifyGiveUp: true, notifyReset: true });
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({ notifyReset: true });
  });

  it("are refused while no webhook is saved", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await expectError(await setSwitches(owner, winnie.id, { notifyWon: true }), 409, "no-discord-webhook");
  });

  it("a body with neither switch, or a switch that is no switch, is refused", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());

    await expectError(await setSwitches(owner, winnie.id, {}), 422, "invalid");
    await expectValidationError(await setSwitches(owner, winnie.id, { notifyWon: "yes" }), "notifyWon", "invalid");
    await expectValidationError(await setSwitches(owner, winnie.id, { notifyLoss: 1 }), "notifyLoss", "invalid");
    await expectValidationError(await setSwitches(owner, winnie.id, { notifyGiveUp: "yes" }), "notifyGiveUp", "invalid");
    await expectValidationError(await setSwitches(owner, winnie.id, { notifyReset: "yes" }), "notifyReset", "invalid");
    expect((await readWinnie(owner, winnie.id)).discord).toMatchObject({
      notifyWon: false,
      notifyComplete: false,
      notifyLoss: false,
      notifyGiveUp: false,
    });
  });

  it("are refused on another Owner's Winnie", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());

    await expectError(await setSwitches(stranger, winnie.id, { notifyWon: true }), 403, "not-your-winnie");
  });
});

describe("the test message with the saved webhook", () => {
  it("posts a hello that names the Winnie, with mentions off, and says Discord took it", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Kitty vs. the world");
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);

    const response = await sendTest(owner, winnie.id);

    expect(response.status).toBe(200);
    const text = await response.text();
    expectNoWebhookIn(text, webhook);
    expect(JSON.parse(text).delivery).toEqual({ delivered: true });
    const posts = await postsTo(webhook);
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toEqual({
      content: "Heyhey, quick little test-test for the connection to your Winnie (Kitty vs. the world)",
      allowed_mentions: { parse: [] },
    });
  });

  it("speaks the Owner's chosen language", async () => {
    const owner = await signInAsOwner();
    const chose = await api("/api/user/language", {
      as: owner,
      method: "PUT",
      json: { language: "de" },
    });
    const german = afterResponse(owner, chose);
    const winnie = await createWinnie(german, "Kitty");
    const webhook = standInWebhook();
    await saved(german, winnie.id, webhook);

    await sendTest(german, winnie.id);

    expect((await postsTo(webhook))[0]!.body).toMatchObject({
      content: "Heyhey, kleiner Testitest zur Anbindung an deine Winnie (Kitty)",
    });
  });

  it("says what Discord answered when it refused, and pauses nothing", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);
    await answerAs(webhook, {
      kind: "status",
      status: 404,
      body: { message: "Unknown Webhook", code: 10015 },
    });

    const response = await sendTest(owner, winnie.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      delivery: {
        delivered: false,
        answer: { status: 404, message: "Unknown Webhook" },
      },
      discord: {
        webhookLastFour: webhook.lastFour,
        notifyWon: false,
        notifyComplete: false,
        notifyLoss: false,
        notifyGiveUp: false,
        notifyReset: false,
        pausedAt: null,
        lastAnswer: null,
      },
    });
    expect(await storedDiscordRow(db, winnie.id)).toMatchObject({ failuresInARow: 0, pausedAt: null });
  });

  it("says there was no answer when Discord hung up", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);
    await answerAs(webhook, { kind: "no-answer" });

    const { delivery } = await (await sendTest(owner, winnie.id)).json();

    expect(delivery).toEqual({
      delivered: false,
      answer: { status: null, message: null },
    });
  });

  it("says there was no answer when Discord is too slow", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);
    await answerAs(webhook, { kind: "slow", ms: 7_000 });

    const { delivery } = await (await sendTest(owner, winnie.id)).json();

    expect(delivery).toEqual({
      delivered: false,
      answer: { status: null, message: null },
    });
  }, 15_000);

  it("lets a paused webhook post again once Discord takes it", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());
    await db.update(winnieDiscord)
      .set({
        failuresInARow: 10,
        pausedAt: new Date(),
        lastAnswer: { status: 404, message: "Unknown Webhook" },
      })
      .where(eq(winnieDiscord.winnieId, winnie.id));
    expect((await readWinnie(owner, winnie.id)).discord?.pausedAt).not.toBeNull();

    const { discord } = await (await sendTest(owner, winnie.id)).json();

    expect(discord.pausedAt).toBeNull();
    expect(await storedDiscordRow(db, winnie.id)).toMatchObject({ failuresInARow: 0, pausedAt: null, lastAnswer: null });
  });

  it("is refused on another Owner's Winnie, which posts nothing", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);

    await expectError(await sendTest(stranger, winnie.id), 403, "not-your-winnie");

    expect(await postsTo(webhook)).toEqual([]);
  });
});

describe("the test message with a webhook sent along (Create Winnie, before the Winnie exists)", () => {
  it("posts a hello and stores the webhook nowhere", async () => {
    const owner = await signInAsOwner();
    const webhook = standInWebhook();

    const response = await sendTestAlong(owner, webhook.url);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      delivery: { delivered: true },
    });
    expect(await postsTo(webhook)).toHaveLength(1);
    const rows = await db.select().from(winnieDiscord).where(eq(winnieDiscord.webhookLastFour, webhook.lastFour));
    expect(rows).toEqual([]);
  });

  it("names the Winnie by the name sent along, and leaves it out while there is none", async () => {
    const owner = await signInAsOwner();
    const webhook = standInWebhook();

    expect((await sendTestAlong(owner, webhook.url, "  Kitty  ")).status).toBe(200);
    expect((await sendTestAlong(owner, webhook.url)).status).toBe(200);

    expect((await postsTo(webhook)).map(post => (post.body as { content: string }).content)).toEqual([
      "Heyhey, quick little test-test for the connection to your Winnie (Kitty)",
      "Heyhey, quick little test-test for the connection to your Winnie",
    ]);
  });

  it("says what Discord answered when it refused", async () => {
    const owner = await signInAsOwner();
    const webhook = standInWebhook();
    await answerAs(webhook, {
      kind: "status",
      status: 401,
      body: { message: "Invalid Webhook Token", code: 50027 },
    });

    const { delivery } = await (await sendTestAlong(owner, webhook.url)).json();

    expect(delivery).toEqual({
      delivered: false,
      answer: { status: 401, message: "Invalid Webhook Token" },
    });
  });

  it.each([
    ["an invite link", INVITE, "webhook-invite"],
    ["an address on another host", OTHER_HOST, "webhook-not-discord"],
    ["the webhook path with a broken id", BROKEN_ID, "webhook-invalid"],
  ] as const)("refuses %s and posts nothing", async (_case, value, code) => {
    const owner = await signInAsOwner();

    await expectValidationError(await sendTestAlong(owner, value), "webhook", code);
  });

  it("is refused for nobody signed in", async () => {
    const webhook = standInWebhook();

    await expectError(await sendTestAlong(undefined, webhook.url), 401, "not-signed-in");

    expect(await postsTo(webhook)).toEqual([]);
  });
});

describe("creating a Winnie with its Discord notifications", () => {
  it("stores the webhook, encrypted, and its switches with the Winnie, and answers only the summary", async () => {
    const owner = await signInAsOwner();
    const webhook = standInWebhook();

    const response = await postWinnie(owner, {
      name: "Posted",
      trackLosses: true,
      discord: {
        webhook: webhook.url,
        notifyWon: true,
        notifyLoss: true,
        notifyGiveUp: true,
      },
    });

    expect(response.status).toBe(200);
    const text = await response.text();
    expectNoWebhookIn(text, webhook);
    const created = JSON.parse(text);
    expect(created.discord).toEqual({
      webhookLastFour: webhook.lastFour,
      notifyWon: true,
      notifyComplete: false,
      notifyLoss: true,
      notifyGiveUp: true,
      notifyReset: false,
      pausedAt: null,
      lastAnswer: null,
    });
    expect((await readWinnie(owner, created.id)).discord).toEqual(created.discord);
    expectNoWebhookIn(JSON.stringify(await storedDiscordRow(db, created.id)), webhook);
    expect((await sendTest(owner, created.id)).status).toBe(200);
    expect(await postsTo(webhook)).toHaveLength(1);
  });

  it("without one, the Winnie has none", async () => {
    const owner = await signInAsOwner();

    const created = await (await postWinnie(owner, { name: "Quiet" })).json();

    expect(created.discord).toBeNull();
    expect(await storedDiscordRow(db, created.id)).toBeUndefined();
  });

  it("an invite link is refused and creates nothing", async () => {
    const owner = await signInAsOwner();

    const refused = await postWinnie(owner, {
      name: "Odd",
      discord: { webhook: INVITE },
    });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.discord).toEqual(["webhook-invite"]);
    expect(await (await api("/api/winnies", { as: owner })).json()).toEqual([]);
  });
});

describe("the webhook never leaves the server", () => {
  it("not in the Owner's list, the Share Link's payload or the admin panel", async () => {
    const owner = await signInAsOwner();
    const admin = await signInAsAdmin();
    const winnie = await createWinnie(owner);
    const webhook = standInWebhook();
    await saved(owner, winnie.id, webhook);

    const reads = [
      await api("/api/winnies", { as: owner }),
      await api(shareApiPath(winnie)),
      await api(`/api/admin/winnies/${winnie.id}`, { as: admin }),
    ];

    for (const read of reads) {
      expect(read.status).toBe(200);
      const text = await read.text();
      expectNoWebhookIn(text, webhook);
      expect(text).not.toContain(webhook.lastFour);
    }
    expect(JSON.stringify(await listAdminWinnies(admin, [winnie.id]))).not.toContain(webhook.lastFour);
  });

  it("a Duplicate carries no webhook, and none of its switches", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await saved(owner, winnie.id, standInWebhook());
    await setSwitches(owner, winnie.id, {
      notifyWon: true,
      notifyComplete: true,
      notifyLoss: true,
      notifyGiveUp: true,
    });

    const response = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });

    expect(response.status).toBe(200);
    const copy = await response.json();
    expect((await readWinnie(owner, copy.id)).discord).toBeNull();
    expect(await storedDiscordRow(db, copy.id)).toBeUndefined();
  });

  it("a Copy by Play this myself! carries no webhook, and none of its switches", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await createChallenge(owner, winnie.id, { game: "Celeste" });
    await saved(owner, winnie.id, standInWebhook());
    await setSwitches(owner, winnie.id, {
      notifyWon: true,
      notifyComplete: true,
      notifyLoss: true,
      notifyGiveUp: true,
    });

    const response = await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "My run" },
    });

    expect(response.status).toBe(200);
    const copy = await response.json();
    expect((await readWinnie(viewer, copy.id)).discord).toBeNull();
    expect(await storedDiscordRow(db, copy.id)).toBeUndefined();
  });
});
