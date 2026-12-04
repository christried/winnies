# Visual regression is self-hosted in a pinned Playwright image

Superseded in part by ADR-0006: Winnies has no screenshot tests and no baselines. The pinned image stays for the e2e tests.

Component states are screenshot-tested from Storybook stories (Storybook's Vitest addon with Vitest's screenshot matcher). Baselines are generated and compared only inside one pinned `mcr.microsoft.com/playwright:v<X.Y.Z>-noble` image, the same image as the CI job's container, run by Podman on the maintainer's Windows machine and by Docker in a cloud session's container. Font rasterization differs between Windows and Linux, so baselines from a bare machine never match CI; one image on both ends removes the platform from the comparison, with no quota and no third party. Baselines are committed to the repo and reviewed as image diffs in the PR.

Rejected: Chromatic's free tier and Argos Hobby (their snapshot quotas run out against roughly 400 snapshots per full run); baselines updated by a CI workflow (CI would push commits; it stays the fallback if Podman doesn't hold up on Windows). Storybook is not hosted by a third party: staging serves it at `/storybook/` (ADR-0005).

## Consequences

- Version bumps of Playwright and the image move together; a mismatch fails every comparison.
- In the container, `node_modules` are installed separately on Linux, not mounted from Windows (native modules such as `better-sqlite3`).
- Stories carry no service-specific parameters, so swapping the runner or adding a hosted service later doesn't touch them.
- Baselines live in plain git; Git LFS only if the repo noticeably bloats.
- Baselines are generated in the container and committed under the human's identity.
