import type { TestProject } from "vitest/node";
import { startDiscordStandIn } from "../support/discord-stand-in";
import { startTestServer } from "../support/test-server";

// Once per run, not once per file: the server is built and started by tests/support/test-server.ts,
// which the e2e suite shares. The Discord stand-in (#623) starts once the run holds the run lock, which keeps its fixed
// port to one run at a time.
export default async function setup(project: TestProject) {
  const server = await startTestServer({ command: "pnpm test:api" });
  let standIn: Awaited<ReturnType<typeof startDiscordStandIn>>;
  try {
    standIn = await startDiscordStandIn();
  }
  catch (error) {
    await server.stop();
    throw error;
  }
  project.provide("serverUrl", server.url);

  return async function teardown() {
    if (project.vitest.state.getCountOfFailedTests() > 0) {
      console.log(`--- last server output ---\n${server.logs().slice(-30).join("\n")}`);
    }
    await standIn.stop();
    await server.stop();
  };
}
