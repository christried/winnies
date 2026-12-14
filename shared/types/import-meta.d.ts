// The stand-ins' origins: the test build replaces `import.meta.discordStandIn` (#623) and `import.meta.claudeStandIn`
// (#712) with them (`tests/support/test-build.ts`), every other build with undefined (`nuxt.config.ts`). Read by
// `server/utils/discord.ts` and `server/utils/claude.ts`.
interface ImportMeta {
  readonly discordStandIn: string | undefined;
  readonly claudeStandIn: string | undefined;
}
