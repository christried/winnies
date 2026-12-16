// This project's server/db/index.ts reads `import.meta.dev`, which Nitro defines and the `node` types do not.
// tests/api/dev-reset.test.ts imports server code through it (with the database replaced), and this tsconfig
// does not have Nuxt's types. tests/api/genre-sorting-off.test.ts imports the Claude client (#712), which reads
// `import.meta.claudeStandIn`, as the app's own types declare it (`shared/types/import-meta.d.ts`).
interface ImportMeta {
  readonly dev: boolean;
  readonly claudeStandIn: string | undefined;
}
