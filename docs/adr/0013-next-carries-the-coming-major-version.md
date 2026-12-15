# `next` carries the coming major version, and `staging` stays a copy of `main`

2.0 grew on `staging` (PR #748), and then a fix for production could no longer be tried on staging before its Release: staging ran 2.0. So `staging` goes back to `main`'s files (PR #749 reverts #748), and 2.0 grows on a new long-lived branch `next` until its Release. `next` deploys like staging, as a second staging build: a Vercel preview of `next` at `next.winnies.christried.me`, with the dev sign-in, Storybook and the staging branding (`stage.ts`). (Superseded in part by ADR 0015: no Storybook.) A ticket of 2.0 branches from `next` and its PR goes into `next`; a fix branches from `staging`, goes into `staging` and reaches `main` by the Release PR, as ADR-0007 says. `staging` is merged into `next` regularly, so 2.0 carries every fix. At 2.0's Release, `next` reverts #749's revert commit if it has not already, merges into `staging` by PR, and `staging` goes to `main` by the Release PR.

Rejected: keeping 2.0 on `staging` (it blocks testing fixes for production on staging until 2.0 ships), and building 2.0 on `staging` behind feature flags (2.0 changes the schema, and a flag cannot hide a migration from production's database).

## Consequences

- `next`'s first merge of `staging` brings #749's revert with it; that merge also reverts the revert, so 2.0's files stay on `next` and every later merge of `staging` into `next` is clean.
- `next` has its own Neon branch `next` and its own Vercel variables, bound to the `next` branch, as staging's are to `staging` (ADR-0005).
- `stage.ts` (`STAGING_BRANCHES`) and `vercel.json` name `next` beside `staging`.
- The story run and its required check `stories` also run on a pull request into `next` (ADR-0006). (Superseded by ADR 0015: the component run and its required check `components` do.)
- `Closes #n` in a PR into `next` does not close the issue: `next` is not the default branch. A 2.0 ticket's issue is closed by hand.

## A migration on `staging` while `next` has its own

Drizzle runs a migration only when its `when` in `_journal.json` is later than the newest one the database has run. A
migration of 2.0 dated before a later migration of `staging` would be skipped, without an error, on staging's and
production's databases at 2.0's Release. So when a merge of `staging` into `next` brings a migration:

1. In the merge, `staging`'s migration keeps its number, name and `when`: production runs it as it is. 2.0's migrations
   move after it: the next numbers, `when` later than its, and their snapshots carry its schema change. `pnpm db:generate`
   then writes nothing.
2. Before that PR merges, 2.0's migrations are rolled back on Neon's `next` branch and their rows deleted from
   `drizzle.__drizzle_migrations`, so `next`'s deploy runs `staging`'s migration and then 2.0's, in the journal's order.
   What only 2.0's tables held on `next` is test data and goes; a migration that backfills from older tables fills
   its table again.

`server/db/migrations.test.ts` fails while a migration is numbered or dated out of order, so a merge that skips step 1
does not pass CI.
