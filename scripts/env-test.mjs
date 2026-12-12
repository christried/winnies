// `pnpm env:test`: gives a fresh checkout, a worktree or a cloud container the env files that install, typecheck, lint
// and every test suite need, with the harness's test values and no secret. Runs before `pnpm install`: it imports
// nothing outside Node.
//
// - `.env` is written only when it is missing: a developer's own `.env` holds the real dev values and is left alone.
// - `.env.test` is written when missing, and an existing one gets every variable of `.env.example` it lacks.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { HARNESS_ENV } from "../tests/support/harness-env.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const example = parseEnv(readFileSync(join(ROOT, ".env.example"), "utf8"));

const VALUES = {
  ...HARNESS_ENV,
  // Only has to parse, for `nuxt prepare`; nothing connects to it. As in CI's `api-tests`: the harness refuses to run
  // when it equals TEST_DATABASE_URL.
  DATABASE_URL: "postgres://placeholder:placeholder@localhost:5432/placeholder",
  TEST_DATABASE_URL: example.TEST_DATABASE_URL,
};

const keys = Object.keys(example);
const unknown = keys.filter(key => !VALUES[key]);
if (unknown.length > 0) {
  console.error(`No test value for ${unknown.join(", ")}: add it to HARNESS_ENV in tests/support/harness-env.mjs.`);
  process.exit(1);
}

const lines = names => names.map(key => `${key}="${VALUES[key]}"\n`).join("");

for (const [name, fill] of [
  [".env", false],
  [".env.test", true],
]) {
  const path = join(ROOT, name);
  if (!existsSync(path)) {
    writeFileSync(path, `# Written by pnpm env:test: the test harness's values, no secret.\n${lines(keys)}`);
    console.log(`${name}: written`);
    continue;
  }
  const missing = keys.filter(key => !(key in parseEnv(readFileSync(path, "utf8"))));
  if (!fill || missing.length === 0) {
    console.log(`${name}: kept${missing.length > 0
      ? `, lacks ${missing.join(", ")}`
      : ""}`);
    continue;
  }
  appendFileSync(path, `\n# Added by pnpm env:test.\n${lines(missing)}`);
  console.log(`${name}: added ${missing.join(", ")}`);
}
