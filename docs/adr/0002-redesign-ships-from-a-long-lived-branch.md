# The redesign ships from a long-lived branch as 1.0.0

Done with 1.0.0. Since then `redesign` is `staging`: ADR-0007.

The redesign (ADR-0001) is built on a long-lived `redesign` branch, one PR per ticket, and merges into `main` once as v1.0.0. Its first ticket deletes the old design, so it can't land piece by piece on a `main` that deploys to production, and ADR-0001 rules out two design systems side by side. `main` stays frozen except for hotfixes, which are merged forward into `redesign`.

Rejected: landing on `main` behind a feature flag or separate route (the two design systems ADR-0001 rejected), and landing on `main` with a broken production site for a while.

## Consequences

- No user-facing release between 0.9.x and 1.0.0 except hotfixes. The release notes get one 1.0.0 file at release, `content/releases/1.0.0.md` (#190; this said one entry in `CHANGELOG.md`, which #465 removed).
- Manual QA runs on staging, the Vercel deployment of `redesign` (ADR-0005), not on PR previews, where sign-in can't work.
