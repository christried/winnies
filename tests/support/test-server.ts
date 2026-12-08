import type { Pool, PoolClient } from "@neondatabase/serverless";
import type { TestEnv } from "./env";
import { rm } from "node:fs/promises";
import { createServer } from "node:net";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { buildFixture, createTestContext, getServerLogs, loadFixture, startServer, stopServer } from "@nuxt/test-utils/e2e";
import { migrate } from "drizzle-orm/neon-serverless/migrator";
import { createTestDb } from "./db";
import { readTestEnv, serverEnv, TEST_SERVER_PORT } from "./env";
import { testBuildConfig } from "./test-build";

// The one built server both suites run against (the API tests and the e2e tests), started once per
// run from the suite's global setup: `setup()` of @nuxt/test-utils/e2e would build and start it in
// every test file. This calls the functions behind it from here instead, so test-utils is still what
// builds and starts the server.

// Arbitrary, only has to be the same in every run and in both suites. A session-level advisory lock
// is released by Postgres when the connection closes, so a run that dies cannot leave it held.
const RUN_LOCK_KEY = 1_960_196;
// A run builds the app and several people's runs queue behind each other on one machine.
const LOCK_WAIT_MS = 30 * 60_000;
const LOCK_KEEPALIVE_MS = 30_000;

const PRELOAD = new URL("./neon-local-preload.mjs", import.meta.url).href;

/**
 * What a suite says about itself
 */
export interface TestServerOptions {
  /** The command that starts this suite, named in messages (e.g. "pnpm test:api") */
  command: string;
}

/**
 * The built server of a run, and what it takes to end it
 */
export interface TestServer {
  /** Where the server listens */
  url: string;
  /** The server's output so far, line by line */
  logs: () => string[];
  /** Stops the server, removes the build and releases the run lock */
  stop: () => Promise<void>;
}

type TestDb = ReturnType<typeof createTestDb>["db"];

/**
 * The run lock on the test database, held until released
 */
interface RunLock {
  /** Stops the keep-alive, unlocks and gives the connection back */
  release: () => Promise<void>;
}

// The WebSocket behind the Neon driver reports a refused connection as an event with an empty message.
function describeError(error: unknown): string {
  const e = error as { message?: string; error?: { message?: string; code?: string }; code?: string; type?: string };
  return e.message || e.error?.message || e.error?.code || e.code || "connection failed";
}

function describeTarget(connectionUrl: string): string {
  const url = new URL(connectionUrl);
  return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
}

async function assertPortFree(port: number, command: string) {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer();
    probe.once("error", () => reject(new Error(`Port ${port} is in use, so the server under test cannot start. Stop what is listening there and run "${command}" again.`)));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve()));
  });
}

/**
 * Reaches the database (retrying while `up -d` is still starting it), then takes the run-long advisory
 * lock, waiting up to 30 minutes, and keeps its connection alive. When it throws it has released what
 * it held; the caller still ends the pool.
 *
 * @param pool the pool over the test database
 * @param connectionUrl the test database's URL, named in the message when it is unreachable
 * @param command the command that starts the suite, named in messages
 * @returns the held lock
 */
async function acquireRunLock(pool: Pool, connectionUrl: string, command: string): Promise<RunLock> {
  let lockClient: PoolClient | undefined;
  let keepAlive: NodeJS.Timeout | undefined;

  async function release() {
    clearInterval(keepAlive);
    try {
      await lockClient?.query("select pg_advisory_unlock($1)", [RUN_LOCK_KEY]);
    }
    catch {
      // The connection is gone, and with it the lock.
    }
    lockClient?.release(true);
    lockClient = undefined;
  }

  try {
    // Reach the database. `up -d` returns before Postgres is ready, hence the retry.
    let lastError: unknown;
    for (let attempt = 0; attempt < 20 && !lockClient; attempt++) {
      try {
        const client = await pool.connect();
        await client.query("select 1");
        lockClient = client;
      }
      catch (error) {
        lastError = error;
        await sleep(500);
      }
    }
    if (!lockClient) {
      throw new Error(`The test database is not running or not reachable at ${describeTarget(connectionUrl)} (${describeError(lastError)}). Start it with "pnpm test:db:up" and run "${command}" again.`);
    }

    // Take the run-long lock before anything is emptied: two runs against one database (three agents
    // on one machine) must never empty it under each other. It also serialises the fixed port.
    const waitStarted = Date.now();
    let announced = false;
    for (;;) {
      const { rows } = await lockClient.query("select pg_try_advisory_lock($1) as locked", [RUN_LOCK_KEY]);
      if (rows[0].locked) {
        break;
      }
      if (!announced) {
        console.log("Waiting for another test run to finish (it holds the test database)...");
        announced = true;
      }
      if (Date.now() - waitStarted > LOCK_WAIT_MS) {
        throw new Error("Gave up waiting for another test run (API or e2e) to finish after 30 minutes. If none is running, stop the database with \"pnpm test:db:down\" and start it again.");
      }
      await sleep(1_000);
    }
    // Idle connections can be dropped by the proxy, and with them the lock.
    keepAlive = setInterval(() => void lockClient?.query("select 1").catch(() => {}), LOCK_KEEPALIVE_MS).unref();

    return { release };
  }
  catch (error) {
    await release();
    throw error;
  }
}

/**
 * Empties the test database (the `drizzle` and `public` schemas) and migrates it.
 *
 * @param db the Drizzle instance over the test database
 */
async function resetDatabase(db: TestDb): Promise<void> {
  // Empty it. The `drizzle` schema holds the migration journal: leaving it would make the migrate skip everything.
  try {
    await db.execute("drop schema if exists drizzle cascade");
    await db.execute("drop schema if exists public cascade");
    await db.execute("create schema public");
  }
  catch (error) {
    throw new Error(`Could not empty the test database: ${describeError(error)}. The role in TEST_DATABASE_URL must own the "public" schema (the compose superuser does).`);
  }
  await migrate(db, { migrationsFolder: "server/db/migrations" });
}

/**
 * Runs `run` with the server's ten variables in process.env, then puts process.env, the console and the
 * standard streams back as they were, whether `run` returned or threw.
 *
 * The build and the server get the ten variables explicitly: the Nuxt config loader also reads a
 * developer's .env, which holds a real database. Variables already in the process win over .env.
 * Only for the build: the test workers inherit this process's environment, and the guard in
 * readTestEnv() must not see DATABASE_URL there.
 *
 * @param env the validated test environment
 * @param run what needs the variables, given them
 * @returns what `run` returns
 */
async function withBuildEnv<T>(env: TestEnv, run: (buildEnv: Record<string, string>) => Promise<T>): Promise<T> {
  const streams = { stdout: process.stdout.write, stderr: process.stderr.write };
  const consoleMethods = { ...console };
  const buildEnv = serverEnv(env);
  // WINNIES_STAGE is blanked besides: a developer's .env may hold it, the Nuxt config loader reads .env, and a
  // variable already in the process wins, so the server under test never carries the dev sign-in (#235).
  const buildProcessEnv = { ...buildEnv, WINNIES_STAGE: "" };
  const before = Object.fromEntries(Object.keys(buildProcessEnv).map(key => [key, process.env[key]]));
  Object.assign(process.env, buildProcessEnv);

  try {
    return await run(buildEnv);
  }
  finally {
    // Nuxt takes over the console and the standard streams while it loads, and the test runner's own
    // report would vanish into its logger.
    process.stdout.write = streams.stdout;
    process.stderr.write = streams.stderr;
    Object.assign(console, consoleMethods);

    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) {
        delete process.env[key];
      }
      else {
        process.env[key] = value;
      }
    }
  }
}

/**
 * Builds the app with test-utils and starts it on `TEST_SERVER_PORT`. When it throws the server is
 * stopped and the error carries the server's last output.
 *
 * @param buildEnv the ten variables of the build and the server
 * @returns the started server, which the caller must `stop()`
 */
async function buildAndStart(buildEnv: Record<string, string>): Promise<{ stop: () => Promise<void> }> {
  const nodeOptions = [process.env.NODE_OPTIONS, `--import=${PRELOAD}`].filter(Boolean).join(" ");
  const context = createTestContext({
    rootDir: process.cwd(),
    browser: false,
    // Errors only: the build otherwise lists every file it writes.
    logLevel: 0,
    port: TEST_SERVER_PORT,
    env: { ...buildEnv, NODE_OPTIONS: nodeOptions },
    // What only the server under test has: the test pages and the Discord stand-in (`tests/support/test-build.ts`).
    nuxtConfig: testBuildConfig,
  });
  // test-utils' default compatibility date would override the app's own.
  delete context.options.nuxtConfig.compatibilityDate;

  // A dying run must not leave the server alive.
  const killServer = () => context.serverProcess?.kill();
  process.once("exit", killServer);

  try {
    await loadFixture();
    await buildFixture();
    await startServer(context.options.env);
  }
  catch (error) {
    const tail = getServerLogs().slice(-30).join("\n");
    await stopServer();
    throw new Error(`${describeError(error)}${tail
      ? `\n--- last server output ---\n${tail}`
      : ""}`);
  }

  return {
    async stop() {
      process.off("exit", killServer);
      await stopServer();
      // test-utils only removes the build directory when it created it itself, and Nuxt already has.
      await rm(context.nuxt!.options.buildDir, { recursive: true, force: true });
    },
  };
}

/**
 * Takes the run lock on the test database, empties and migrates it, then builds the app and starts
 * it on `TEST_SERVER_PORT`. Waits behind any other run (either suite, any agent) for up to 30 minutes.
 *
 * @param options what the calling suite is called
 * @returns the running server; the caller must `stop()` it
 */
export async function startTestServer(options: TestServerOptions): Promise<TestServer> {
  const { command } = options;
  const env = readTestEnv();
  const { pool, db } = createTestDb(2_000);
  let lock: RunLock | undefined;

  async function endRun() {
    await lock?.release();
    lock = undefined;
    await pool.end().catch(() => {});
  }

  try {
    lock = await acquireRunLock(pool, env.TEST_DATABASE_URL, command);
    await resetDatabase(db);
    await assertPortFree(TEST_SERVER_PORT, command);
    const built = await withBuildEnv(env, buildAndStart);

    return {
      url: `http://127.0.0.1:${TEST_SERVER_PORT}`,
      logs: () => getServerLogs(),
      async stop() {
        await built.stop();
        await endRun();
      },
    };
  }
  catch (error) {
    await endRun();
    throw error;
  }
}
