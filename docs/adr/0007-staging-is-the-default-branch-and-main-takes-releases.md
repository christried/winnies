# Staging is the default branch, and `main` takes releases from it

With 1.0.0 the redesign is on `main` (ADR-0002), and the long-lived `redesign` branch became `staging`. `staging` is the default branch and the base of every ticket branch; each ticket's PR goes into it, and it deploys to `staging.winnies.christried.me` with the dev sign-in, its own Neon branch and its own secrets (ADR-0005). `main` deploys to production and changes only through a Release PR from `staging`, or a hotfix that is then merged back into `staging`. The shape follows the Compies repository (its ADR 0007).

Rejected: keeping the name `redesign` (it names work that is finished), and making `main` the default branch (an issue closes on a merge into the default branch only, and a new worktree starts from it, so every ticket would start from production instead of from `staging`).

## Consequences

- `Closes #n` in a PR into `staging` closes the issue on the merge.
- `stage.ts` (`STAGING_BRANCHES`, which also holds `next` since ADR 0013) and `vercel.json` name `staging`; the staging domain and its Vercel variables are bound to the `staging` branch.
- The story run and its required check `stories` run on a pull request into `staging` or `main` (ADR-0006). (Superseded by ADR 0015: the component run and its required check `components` do.)
