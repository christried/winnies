// Imports Chris's old Winnies from the CSV export of the review sheet, once (#601). Not part of any Release.
//
//   node --env-file=.env --env-file=<file with the target's DATABASE_URL> scripts/import-winnies/run.mjs \
//     --csv <export.csv> --owner <user id> [--write]
//
// Without --write it only reads the CSV and says what it would write. The server's environment (`server/utils/env.ts`)
// has to parse, so the local `.env` comes first and the target database's DATABASE_URL after it, which wins. The CSV is
// Chris's data: it stays outside the repo. Node runs the server's TypeScript itself; the hook below lets its imports
// leave out ".ts", as Nuxt's do.
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !/\.[cm]?[jt]s$/.test(specifier)) {
      for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
        if (existsSync(fileURLToPath(new URL(candidate, context.parentURL))))
          return nextResolve(candidate, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { values } = parseArgs({
  options: {
    csv: { type: "string" },
    owner: { type: "string" },
    write: { type: "boolean", default: false },
  },
});

if (!values.csv || !values.owner) {
  console.error("Usage: run.mjs --csv <export.csv> --owner <user id> [--write]");
  process.exit(1);
}

const { planImport } = await import("./plan.ts");
const plan = planImport(readFileSync(values.csv, "utf8"));

if ("problems" in plan) {
  console.error(`Nothing written. The CSV has ${plan.problems.length} problem(s):`);
  for (const problem of plan.problems)
    console.error(`- ${problem}`);
  process.exit(1);
}

const challenges = plan.winnies.reduce((sum, winnie) => sum + winnie.challenges.length, 0);
const complete = plan.winnies.filter(winnie => winnie.complete).length;
console.log(`${plan.winnies.length} Winnies (${complete} Complete, ${plan.winnies.length - complete} Given up), ${challenges} Challenges; ${plan.skippedRows} rows marked no.`);

if (!values.write) {
  console.log("Dry run: nothing written. Add --write to write them.");
  process.exit(0);
}

const { writeImport } = await import("./write.ts");
const { db } = await import("../../server/db/index.ts");
try {
  const result = await writeImport(values.owner, plan.winnies);
  console.log(`Written: ${result.written.length} Winnies, ${result.written.reduce((sum, winnie) => sum + winnie.challenges, 0)} Challenges.`);
  if (result.alreadyThere.length > 0)
    console.log(`Left out, the Owner has a Winnie by that name: ${result.alreadyThere.join(", ")}`);
}
finally {
  await db.$client.end();
}
