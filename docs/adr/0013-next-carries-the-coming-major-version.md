# `next` carries the coming major version, and `staging` stays a copy of `main`

2.0 grew on `staging` (PR #748), and then a fix for production could no longer be tried on staging before its Release: staging ran 2.0. So `staging` goes back to `main`'s files (PR #749 reverts #748), and 2.0 grows on a new long-lived branch `next` until its Release. `next` deploys like staging, as a second staging build: a Vercel preview of `next` at `next.winnies.christried.me`, with the dev sign-in, Storybook and the staging branding (`stage.ts`). A ticket of 2.0 branches from `next` and its PR goes into `next`; a fix branches from `staging`, goes into `staging` and reaches `main` by the Release PR, as ADR-0007 says. `staging` is merged into `next` regularly, so 2.0 carries every fix. At 2.0's Release, `next` reverts #749's revert commit if it has not already, merges into `staging` by PR, and `staging` goes to `main` by the Release PR.

Rejected: keeping 2.0 on `staging` (it blocks testing fixes for production on staging until 2.0 ships), and building 2.0 on `staging` behind feature flags (2.0 changes the schema, and a flag cannot hide a migration from production's database).

## Consequences

- `next`'s first merge of `staging` brings #749's revert with it; that merge also reverts the revert, so 2.0's files stay on `next` and every later merge of `staging` into `next` is clean.
- `next` has its own Neon branch `next` and its own Vercel variables, bound to the `next` branch, as staging's are to `staging` (ADR-0005).
- `stage.ts` (`STAGING_BRANCHES`) and `vercel.json` name `next` beside `staging`.
- The story run and its required check `stories` also run on a pull request into `next` (ADR-0006).
- `Closes #n` in a PR into `next` does not close the issue: `next` is not the default branch. A 2.0 ticket's issue is closed by hand.
