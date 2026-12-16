import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

// A small local stand-in for the Claude API (#712, spec #655): when an Admin sorts Games into Genres, the server under
// test asks it instead of Anthropic, so no test ever reaches Claude or needs a key. The test build points the Claude
// client at it (`tests/support/test-build.ts`); the API suite's global setup starts it. It answers the Messages API's
// `POST /v1/messages` as Claude answers a request with structured outputs: one text block of JSON, `{ games: [{ id,
// genres }] }`, read from the request's one user message, `{ games: [{ id, name }] }`.
//
// What it answers is told by a test, by a word of the Games' names (`sortingAnswers`), and only while told: a test tells
// it just before it presses Sort into Genres and takes it back after (`withSortingAnswers`). A Game it was told nothing of
// it leaves out of its answer, which leaves that Game as it was: a sorting test changes no other file's Game.
//
// It records every request it got (`claudeRequests`), with how many were open at once when it came. A request with a Game
// told to be held is answered only once the test lets it (`releaseHeldAnswers`), so a test can change the list of Genres
// while Claude answers.

/** Where the stand-in listens. Fixed, as the server under test's and the Discord stand-in's ports are. */
export const CLAUDE_STAND_IN_PORT = 3103;
/** The origin the test build's Claude client asks in place of Anthropic's. */
export const CLAUDE_STAND_IN_ORIGIN = `http://127.0.0.1:${CLAUDE_STAND_IN_PORT}`;

/** How long each answer waits, so the requests of one sorting are open at the same time, as Claude's are. */
const ANSWER_DELAY_MS = 40;

/** How the stand-in answers the Games whose names have a word. */
export type SortingAnswer
  /**
   * These keys for the Game: zero to three of the list as Claude answers, or four, which Claude's schema cannot forbid.
   * Held, the request is answered only once the test lets it (`releaseHeldAnswers`).
   */
  = | { kind: "genres"; genres: readonly string[]; held?: true }
  /** These keys, for an id that was not asked for in place of the Game's. */
    | { kind: "unknown-id"; genres: readonly string[] }
  /** The whole request fails: 500, the API's error body. */
    | { kind: "error" }
  /** The whole request is refused: `stop_reason: "refusal"`, as Claude's safeguards decline. */
    | { kind: "refusal" };

/** A Game a request asked about. */
export interface AskedGame {
  id: string;
  name: string;
}

/** A request the stand-in got. */
export interface ClaudeRequest {
  /** The request's body as sent. */
  body: {
    model?: unknown;
    max_tokens?: unknown;
    system?: unknown;
    output_config?: { effort?: unknown; format?: { type?: unknown; schema?: unknown } };
    messages?: unknown;
  };
  /** The Games of its user message. */
  games: AskedGame[];
  /** How many requests were open when it came, itself included. */
  atOnce: number;
}

const ANSWERS = "/stand-in/claude/answers";
const REQUESTS = "/stand-in/claude/requests";
const RELEASE = "/stand-in/claude/release";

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
 * The Games of a request: its one user message is the JSON of them.
 * @param body the request's body
 * @returns the Games, none when the message is not theirs
 */
function askedGames(body: ClaudeRequest["body"]): AskedGame[] {
  try {
    const [message] = body.messages as { content: unknown }[];
    const content = typeof message!.content === "string"
      ? message!.content
      : (message!.content as { type: string; text?: string }[]).find(block => block.type === "text")!.text!;
    return (JSON.parse(content) as { games: AskedGame[] }).games;
  }
  catch {
    return [];
  }
}

/** A message as the Messages API answers it. */
function message(model: unknown, content: unknown[], stopReason: string) {
  return {
    id: `msg_standin_${randomUUID().replaceAll("-", "")}`,
    type: "message",
    role: "assistant",
    model,
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    stop_details: stopReason === "refusal"
      ? { type: "refusal", category: "general_harms", explanation: "The stand-in declines." }
      : null,
    usage: { input_tokens: 1, output_tokens: 1 },
  };
}

/**
 * Starts the stand-in on `CLAUDE_STAND_IN_PORT`.
 * @returns how to stop it
 */
export async function startClaudeStandIn(): Promise<{ stop: () => Promise<void> }> {
  let answers: [word: string, answer: SortingAnswer][] = [];
  const requests: ClaudeRequest[] = [];
  let open = 0;
  // What a held request waits for; a test's release, or the answers taken back, lets it go
  let released = Promise.resolve();
  let release = () => {};
  function hold() {
    release();
    released = new Promise((resolve) => {
      release = resolve;
    });
  }

  async function answerMessages(request: IncomingMessage, response: ServerResponse) {
    const body = JSON.parse(await readBody(request)) as ClaudeRequest["body"];
    const games = askedGames(body);
    open++;
    requests.push({ body, games, atOnce: open });
    try {
      const told = games.map(game => ({ game, answer: answers.find(([word]) => game.name.includes(word))?.[1] }));
      if (told.some(({ answer }) => answer?.kind === "genres" && answer.held))
        await released;
      await sleep(ANSWER_DELAY_MS);

      if (told.some(({ answer }) => answer?.kind === "error")) {
        sendJson(response, 500, {
          type: "error",
          error: { type: "api_error", message: "Internal server error" },
        });
        return;
      }
      if (told.some(({ answer }) => answer?.kind === "refusal")) {
        sendJson(response, 200, message(body.model, [], "refusal"));
        return;
      }
      const sorted = told.flatMap(({ game, answer }) => {
        if (answer?.kind === "genres") {
          return [
            { id: game.id, genres: answer.genres },
          ];
        }
        if (answer?.kind === "unknown-id") {
          return [
            {
              id: randomUUID(),
              genres: answer.genres,
            },
          ];
        }
        return [];
      });
      sendJson(response, 200, message(body.model, [
        {
          type: "text",
          text: JSON.stringify({ games: sorted }),
        },
      ], "end_turn"));
    }
    finally {
      open--;
    }
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const path = request.url ?? "";
    if (path === "/v1/messages" && request.method === "POST") {
      await answerMessages(request, response);
      return;
    }
    if (path === ANSWERS && request.method === "PUT") {
      answers = JSON.parse(await readBody(request)) as typeof answers;
      hold();
      response.writeHead(204).end();
      return;
    }
    if (path === ANSWERS && request.method === "DELETE") {
      answers = [];
      release();
      response.writeHead(204).end();
      return;
    }
    if (path === RELEASE && request.method === "POST") {
      release();
      response.writeHead(204).end();
      return;
    }
    if (path === REQUESTS && request.method === "GET") {
      sendJson(response, 200, requests);
      return;
    }
    sendJson(response, 404, {
      type: "error",
      error: { type: "not_found_error", message: "Not found" },
    });
  }

  const server: Server = createServer((request, response) => {
    handle(request, response).catch(() => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", () => reject(new Error(`Port ${CLAUDE_STAND_IN_PORT} is in use, so the Claude stand-in cannot start. Stop what is listening there and run the tests again.`)));
    server.listen(CLAUDE_STAND_IN_PORT, "127.0.0.1", () => resolve());
  });

  return {
    stop: () => new Promise((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    }),
  };
}

/**
 * Tells the stand-in how to answer from now on, in place of what it was told before: each Game whose name has a word
 * of these is answered as that word says, the first word that matches.
 * @param answers each word and its answer
 */
export async function sortingAnswers(answers: Record<string, SortingAnswer>): Promise<void> {
  const response = await fetch(`${CLAUDE_STAND_IN_ORIGIN}${ANSWERS}`, {
    method: "PUT",
    body: JSON.stringify(Object.entries(answers)),
  });
  if (!response.ok)
    throw new Error(`The Claude stand-in did not take the answers (${response.status})`);
}

/** Takes back what the stand-in was told: from now on it leaves every Game out of its answers. */
export async function noSortingAnswers(): Promise<void> {
  await fetch(`${CLAUDE_STAND_IN_ORIGIN}${ANSWERS}`, { method: "DELETE" });
}

/**
 * Runs `run` while the stand-in answers as told, and takes it back after, whether `run` returned or threw.
 * @param answers each word and its answer
 * @param run what presses Sort into Genres
 * @returns what `run` returns
 */
export async function withSortingAnswers<T>(answers: Record<string, SortingAnswer>, run: () => Promise<T>): Promise<T> {
  await sortingAnswers(answers);
  try {
    return await run();
  }
  finally {
    await noSortingAnswers();
  }
}

/** Lets the stand-in answer the requests it holds (`held`), and the held ones it gets from now on. */
export async function releaseHeldAnswers(): Promise<void> {
  const response = await fetch(`${CLAUDE_STAND_IN_ORIGIN}${RELEASE}`, { method: "POST" });
  if (!response.ok)
    throw new Error(`The Claude stand-in did not release its answers (${response.status})`);
}

/**
 * Every request the stand-in got in this run, oldest first.
 * @returns the requests
 */
export async function claudeRequests(): Promise<ClaudeRequest[]> {
  const response = await fetch(`${CLAUDE_STAND_IN_ORIGIN}${REQUESTS}`);
  return response.json() as Promise<ClaudeRequest[]>;
}
