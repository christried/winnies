import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { Buffer } from "node:buffer";
import { randomBytes, randomInt } from "node:crypto";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { DISCORD_WEBHOOK_PATH } from "../../shared/utils/discord-webhook";

// A small local stand-in for Discord (#623, spec #603): the server under test posts here instead of to Discord, so no
// test ever reaches Discord. The test build points the Discord module at it (`tests/support/test-build.ts`); the API
// suite's global setup starts it. It records every post a webhook receives and answers each webhook as a test told it:
// taken, an error status, slow, or no answer at all.
//
// The stand-in runs in the suite's main process and the tests in workers, so a test talks to it over HTTP, through
// `answerAs` and `postsTo`. Each test makes its own webhooks (`standInWebhook`), so tests running side by side never
// share one.

/** Where the stand-in listens. Fixed, as the server under test's port is: the run lock keeps runs apart. */
export const DISCORD_STAND_IN_PORT = 3102;
/** The origin the test build posts to in place of Discord's. */
export const DISCORD_STAND_IN_ORIGIN = `http://127.0.0.1:${DISCORD_STAND_IN_PORT}`;

/** How the stand-in answers a webhook's posts. */
export type StandInAnswer
  /** Takes it: 204, as Discord does. The answer of a webhook no test told otherwise. */
  = | { kind: "taken" }
  /** Refuses it with a status and Discord's JSON error body, e.g. 404 `{ message: "Unknown Webhook", code: 10015 }`. */
    | { kind: "status"; status: number; body?: unknown }
  /** Takes it after a wait. */
    | { kind: "slow"; ms: number }
  /** Closes the connection without an answer. */
    | { kind: "no-answer" }
  /** Answers 307 to another address, where a followed redirect would post the same message again. */
    | { kind: "redirect"; to: string };

/** A post the stand-in received. */
export interface StandInPost {
  /** The webhook's token, as it was in the address. */
  token: string;
  /** The JSON body. */
  body: unknown;
}

/** A made-up webhook on Discord's host, unique to the test that made it. */
export interface StandInWebhook {
  /** The address, as an Owner pastes it. */
  url: string;
  /** The webhook's id. */
  id: string;
  /** The last four characters of its token. */
  lastFour: string;
}

const ANSWER = /^\/stand-in\/answer\/(\d+)$/;
const RECEIVED = /^\/stand-in\/received\/(\d+)$/;

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request)
    chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/**
 * Starts the stand-in on `DISCORD_STAND_IN_PORT`.
 * @returns how to stop it
 */
export async function startDiscordStandIn(): Promise<{ stop: () => Promise<void> }> {
  const answers = new Map<string, StandInAnswer>();
  const received = new Map<string, StandInPost[]>();

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const path = request.url ?? "";
    // A post to a webhook, at the path Discord has it (the test build swaps only the origin)
    const post = DISCORD_WEBHOOK_PATH.exec(path);
    if (post && request.method === "POST") {
      const [, id, token] = post as unknown as [string, string, string];
      const text = await readBody(request);
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      }
      catch {}
      received.set(id, [
        ...received.get(id) ?? [],
        { token, body },
      ]);

      const answer = answers.get(id) ?? { kind: "taken" };
      if (answer.kind === "no-answer") {
        request.socket.destroy();
        return;
      }
      if (answer.kind === "status") {
        sendJson(response, answer.status, answer.body ?? {});
        return;
      }
      if (answer.kind === "redirect") {
        response.writeHead(307, { location: answer.to }).end();
        return;
      }
      if (answer.kind === "slow")
        await sleep(answer.ms);
      response.writeHead(204).end();
      return;
    }

    const told = ANSWER.exec(path);
    if (told && request.method === "PUT") {
      answers.set(told[1]!, JSON.parse(await readBody(request)) as StandInAnswer);
      response.writeHead(204).end();
      return;
    }

    const asked = RECEIVED.exec(path);
    if (asked && request.method === "GET") {
      sendJson(response, 200, received.get(asked[1]!) ?? []);
      return;
    }

    sendJson(response, 404, { message: "404: Not Found", code: 0 });
  }

  const server: Server = createServer((request, response) => {
    handle(request, response).catch(() => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", () => reject(new Error(`Port ${DISCORD_STAND_IN_PORT} is in use, so the Discord stand-in cannot start. Stop what is listening there and run the tests again.`)));
    server.listen(DISCORD_STAND_IN_PORT, "127.0.0.1", () => resolve());
  });

  return {
    stop: () => new Promise((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    }),
  };
}

/**
 * A new webhook address on Discord's host that only the calling test uses. The server under test posts it to the
 * stand-in.
 * @returns the webhook
 */
export function standInWebhook(): StandInWebhook {
  // A snowflake's length, and a token of Discord's alphabet and length
  const id = `1${String(randomInt(0, 10 ** 9)).padStart(9, "0")}${String(randomInt(0, 10 ** 8)).padStart(8, "0")}`;
  const token = randomBytes(51).toString("base64url");
  return {
    url: `https://discord.com/api/webhooks/${id}/${token}`,
    id,
    lastFour: token.slice(-4),
  };
}

/**
 * Tells the stand-in how to answer a webhook's posts from now on.
 * @param webhook the webhook
 * @param answer how to answer
 */
export async function answerAs(webhook: StandInWebhook, answer: StandInAnswer): Promise<void> {
  const response = await fetch(`${DISCORD_STAND_IN_ORIGIN}/stand-in/answer/${webhook.id}`, {
    method: "PUT",
    body: JSON.stringify(answer),
  });
  if (!response.ok)
    throw new Error(`The Discord stand-in did not take the answer (${response.status})`);
}

/**
 * What a webhook received so far, oldest first.
 * @param webhook the webhook
 * @returns its posts
 */
export async function postsTo(webhook: StandInWebhook): Promise<StandInPost[]> {
  const response = await fetch(`${DISCORD_STAND_IN_ORIGIN}/stand-in/received/${webhook.id}`);
  return response.json() as Promise<StandInPost[]>;
}
