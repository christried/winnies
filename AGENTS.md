# Winnies

Track gaming challenges: a Winnie is a named list of challenges with stopwatches.
Nuxt 4, Vue 3, Tailwind 4, Drizzle on Neon Postgres.

- Terms: `GLOSSARY.md`. Decisions: `docs/adr/`. Code rules: `CODING_STANDARDS.md`. Setup and tests: `README.md`.
- Path to production (ADR 0007): ticket branch from `staging`, PR into `staging`, Release PR into `main`.
  `staging` is the default branch and deploys to staging; `main` deploys to production.
- Every merge into `main` is Chris's decision.
- The look comes from `docs/design_handoff_winnies/`. Deliberate differences: `docs/design-deviations.md`.
- Asking for a design, and a design thread's hand-off: `docs/design_handoff_winnies/PROMPTING.md`.
