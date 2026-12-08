// The Discord stand-in's origin (#623): the test build replaces `import.meta.discordStandIn` with it
// (`tests/support/test-build.ts`), every other build with undefined (`nuxt.config.ts`). Read by `server/utils/discord.ts`.
interface ImportMeta {
  readonly discordStandIn: string | undefined;
}
