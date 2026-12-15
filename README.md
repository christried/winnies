# Winnies

Track gaming challenges. A **Winnie** is a named list of challenges — each challenge has
its own stopwatch, and the Winnie has one total timer over all of them. It completes when
every challenge is won. Sign in with Discord or Twitch; share any Winnie read-only through a permanent
link.

**Live:** [winnies.christried.me](https://winnies.christried.me/)

## Stack

Nuxt 4 · Vue 3 · TypeScript · Tailwind 4 · Drizzle ORM + Neon Postgres ·
Better Auth (Discord, Twitch) · Pinia · @nuxtjs/i18n (English and German) · Vitest. Deployed on Vercel.

## Running locally

Requires Node 24.15 or newer in the 24 line (see `.nvmrc`) and pnpm 11 via Corepack.

```bash
corepack enable
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm dev
```

### The first Admin

The admin panel at `/admin` is for an Admin, an Owner with the role `admin` (`GLOSSARY.md`); for everyone else it
answers with the 404 page. No client can write the role, so the first Admin is set by hand in the database, once per
database: sign in so that your account exists, then run this on the database's Neon branch (the SQL editor in the Neon
console, or `psql`), with the email of your account:

```sql
UPDATE "user" SET role = 'admin' WHERE email = 'you@example.com';
```

The admin API counts it at the next request. The `/admin` pages and the account menu read the session's cached user,
which can take up to five minutes to see it (`app/middleware/admin.ts`); signing out and in again shows it at once.
Every later Admin is made in the panel. On `pnpm dev` and on staging no SQL is needed:
`/api/dev/sign-in?as=admin` signs in as the dev Owner `admin`, who is an Admin. No environment variable is involved.

### Environment variables

Each variable lives in five places, and is described in this section: `.env.example`, the Zod schema in
[`server/utils/env.ts`](server/utils/env.ts), the test harness's `HARNESS_ENV` in
[`tests/support/harness-env.mjs`](tests/support/harness-env.mjs) and its schema in
[`tests/support/env.ts`](tests/support/env.ts), the three `env:` blocks in
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) (`check`, `api-tests` and `e2e`; the last two repeat
`HARNESS_ENV` and must match it) plus the repository secrets behind them, and your hosting provider (Vercel in my case,
production and staging each).

`NUXT_APP_SECRET` is Nuxt's own root secret, which Nuxt reads at run time: nuxt-og-image signs the addresses of the
Shared View's Preview Cards with a key derived from it, and without it every such card answers 500. It needs no
repository secret: CI's jobs give it a literal that only has to pass the schema. On the hosting provider each
environment gets its own value of at least 32 characters (`openssl rand -base64 32`). Changing it invalidates every
card address already handed out: an unfurler that asks for an old one gets no picture until it reads the page again.

`DISCORD_WEBHOOK_KEY` is the key the Discord notifications' webhooks are encrypted with in the database (AES-256-GCM),
read at run time: 32 random bytes in base64 (`openssl rand -base64 32`), and the server refuses to start without it.
The `check` job reads it from the repository secret; `api-tests` and `e2e` use the literal of `HARNESS_ENV`. On the
hosting provider each environment gets its own value. Changing it makes every webhook saved under the old one
unreadable: their Discord notifications stop until the Owner saves the webhook again.

`TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` belong to the Twitch application behind Sign in with Twitch. To create
it or rotate its secret, run `bash scripts/twitch-app.sh` from the root of the clone: a wizard through the Twitch
developer console, your `.env` and the Vercel dashboard. CI gets no secret for them, its jobs use literal placeholders.

`ANTHROPIC_API_KEY` is the Claude API key Winnies sorts Approved Games into Genres with, when an Admin presses "Sort
into Genres" on the admin panel's Catalog page (spec #655, #712). Create one in the Claude Console
(console.anthropic.com, API keys). It is optional and read at run time: without it, empty included, the button is off
and says why, and nothing else changes, so a local `.env` may leave it empty. On the hosting provider production and
the Preview builds (`staging` and `next`) each get it. The `check` job builds without it and needs no repository
secret; `api-tests` and `e2e` use the made-up value of `HARNESS_ENV`, which the server under test only ever sends to
the Claude stand-in (`tests/support/claude-stand-in.ts`), never to Anthropic.

The one exception is `TEST_DATABASE_URL`, which only the API and e2e tests read. It is validated by the
test harness's own schema in [`tests/support/env.ts`](tests/support/env.ts) (the app's schema runs
at every build, and the app never needs it). It lives in `.env.example`, `.env.test` and every CI job
that runs a suite, which are the `api-tests` and `e2e` jobs, with a different host in each: `localhost`
in `api-tests`, `neon-proxy` (the service's name) in `e2e`, which runs in a container. It is never set
on the hosting provider.

`WINNIES_STAGE` is the second exception. It is a build-time switch read by [`stage.ts`](stage.ts), not a
variable the app validates or reads at run time: set to `staging` it makes a local `pnpm build` carry the
dev sign-in like the staging build does, and build Storybook and serve it at `/storybook/` (a few seconds longer). It lives only in `.env.example` (commented out) and in a
developer's `.env`, never in `env.ts`, CI or Vercel: a Vercel build goes by its branch and ignores it, so
no dashboard variable can turn production into staging.

`WINNIES_CHROMIUM` is the third exception: the path of a Chromium for the browser tests to start, for a machine
that brings its own instead of the one
`pnpm exec playwright install chromium` downloads. Unset everywhere but in a cloud session's environment; it lives in `.env.example` (commented out) and nowhere else.

The other values the tests need (`HARNESS_ENV` in `tests/support/harness-env.mjs`) are repeated in those two jobs,
and the copies, the service images and `compose.test.yaml` must agree.

## Scripts

`pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:api` ·
`pnpm test:build` · `pnpm test:e2e` · `pnpm test:db:up` · `pnpm test:db:down` · `pnpm db:generate` ·
`pnpm db:migrate` · `pnpm db:studio` · `pnpm storybook` · `pnpm build-storybook` · `pnpm clip` · `pnpm footage` ·
`pnpm footage:masters`

`pnpm clip` makes the Landing's hero clip and its poster again (`public/hero/`, record in
`scripts/hero-clip/clip.json`): it films the Example run's Overlay and lays it over a cut of four of the footage masters
(`scripts/hero-clip/cuts.mjs`), then encodes the videos `app/utils/hero-clip.ts` lists: 1080p for a large screen and
720p for a phone, each as VP9 WebM and H.264 MP4, each under its budget for the one file a visitor downloads (4.5 MB and
2.5 MB). Run it when the look of the Overlay or the footage has changed, and commit what it writes. It needs Podman and
nothing else: the capture runs in the pinned Playwright image of ADR-0004 plus ffmpeg (`scripts/hero-clip/Containerfile`),
builds the app there with made-up settings and takes about a quarter of an hour. In a cloud session:
`CONTAINER_ENGINE=docker pnpm clip`. `tests/build/hero-clip.test.ts` holds the committed files to the
record.

`pnpm footage` makes the game footage behind the Example run's Overlay again (`app/assets/footage/`, record in
`footage.json` beside it) from the footage masters. It reads the masters now, not the originals the committed footage
was made from, so running it again re-encodes every clip and still: new hashes and a new record. Commit what it writes.
ffmpeg runs in the hero clip's image, so it needs Podman and nothing else; it takes a few minutes.
`tests/build/footage.test.ts` holds the committed files to the record. `pnpm clip <folder>` and `pnpm footage <folder>` take another folder of clips in place of the masters, one per
game, named after the game (`fortnite.mp4`, `fall-guys.mp4`, the seven names in `scripts/footage/games.mjs`).

The footage masters (`media/footage/`, record in `masters.json` beside it) are the maintainer's original clips at 1080p
and 30 fps, without their sound and their tags, committed so that `pnpm clip` and `pnpm footage` need nothing outside
the repository. Nothing serves or bundles them. `pnpm footage:masters <folder>` makes them again from the originals,
which are not committed (their sound carries the players' voices): the folder holds one per game, named after the game.
Commit what it writes. `tests/build/footage-masters.test.ts` holds the masters to their record.

`pnpm storybook` serves Storybook on <http://localhost:6006>. Staging serves it too, at `/storybook/` (behind Vercel
login, like every path there): the non-production Vercel build builds it (§ Deployment), and a production build never
carries it.
It loads the app's own `app/assets/css/main.css`, so the stories see the real token file, the Tailwind entry and the
self-hosted fonts. The toolbar sets the three switches as the app does: theme (`data-theme` on `<html>`), dialect
(`data-dialect` on `<body>`, none for Workspace) and reduced motion (`data-motion="reduce"` on `<html>`). Stories are
plain `.stories.ts` files in `stories/`; the config is in `.storybook/`. The addon-a11y panel runs axe on a story;
the check that fails on a violation is the `stories` job (`pnpm test:stories`, see § Tests): it runs axe on every story
and fails on one (`a11y.test` is `"error"`). `pnpm build-storybook` builds the static Storybook, which only proves every
story compiles. A story can import a `.vue` file of `app/` and it renders without the Nuxt app: `tests/components/nuxt/`
resolves its auto-imports as Nuxt does (composables, utils, Vue APIs, components in templates, `~/`, `#shared/`,
`#components`, `import.meta.dev`), with a stub for `Icon`, `NuxtLink` (a plain `<a>`) and `useState` and nothing else. A
component that reaches another Nuxt-only name (`useRoute`, `$fetch`, ...) fails its own story and its component test, in the
browser and in the `stories` and `components` jobs; the fix is a stub beside `useState` or a prop instead of the global.

A Storybook that outlives the shell that started it (a stopped background task leaves it listening) keeps port 6006. On Windows, `Get-NetTCPConnection -LocalPort 6006 -State Listen | Select-Object OwningProcess` in PowerShell names the process, and `Stop-Process -Id <that id>` ends it.

CI runs lint, typecheck, the Storybook build, test, build and the build test (the `check` job), the API tests (the
`api-tests` job) and the browser tests (the `e2e` job) on every pull request and every push to `main`, `staging` and `next`; any other branch is checked by its PR. The story run (the
`stories` job, one entry per variant) and the component run (the `components` job, one entry per variant) run only on a pull
request into `staging`, `next` or `main`, once the work is ready (ADR-0006); their checks `stories` and `components` are green
when every variant passed.

## Tests

- A fresh checkout, a worktree or a cloud container: `pnpm env:test` before `pnpm install`. It writes `.env` (only when
  missing) and `.env.test` (or adds what an existing one lacks) with the harness's test values and no secret, enough for
  install, typecheck, lint and every test suite. `nuxt prepare` (the postinstall) and the unit tests stop with "Invalid
  environment configuration" without them.
- `pnpm test` runs the unit tests. No database needed.
- `pnpm build`, then `pnpm test:build`: fails if the production build carries `/api/dev/sign-in` or `/storybook`
  (ADR-0005), or the Discord stand-in the API tests post to in place of Discord (#623).
  It reads `.output`, so it needs the build first; CI runs it after `pnpm build`.
  The Storybook token test, `tests/build/storybook-tokens.test.ts`, reads `storybook-static` the same way, so it needs
  `pnpm build-storybook` first: it fails if a minified `--dur-*` reads as another time than the token file's (#378).
  The variants test, `tests/build/story-variants.test.ts`, needs no build: it pins the story run's twelve variants, which
  story runs in which variant and the `stories` job's matrix, and fails if a picture or a screenshot matcher comes back
  (ADR-0006). `tests/build/component-variants.test.ts` does the same for the component run: the `components` job's matrix,
  and no picture.
- The API tests build the app, start it, and call it over HTTP, signed in as a throwaway Owner,
  against a local Postgres that they empty on every run:
  1. Install [Podman](https://podman.io) with its compose provider (`winget install RedHat.Podman`,
     then `podman machine init` and `podman machine start`). Podman is the prerequisite on this machine and Docker is not used here; a cloud container has Docker
     instead.
  2. `pnpm env:test` creates `.env.test` (git-ignored) with the `TEST_DATABASE_URL` of `.env.example`. The other
     values the tests need are committed in `tests/support/harness-env.mjs`.
  3. `pnpm test:db:up` starts the test database, `pnpm test:api` runs the tests,
     `pnpm test:db:down` removes the database again. The compose project is named `winnies-test`, so
     `up` and `down` act on the same database from every checkout and worktree. `test:db:down` therefore
     stops it for every checkout, also under another checkout's run in progress: run it only when no run is going.
- The database is two containers: Postgres and a WebSocket proxy in front of it, because the Neon
  driver the app uses only speaks WebSocket. The image and the reason for it are written at the top
  of [`compose.test.yaml`](compose.test.yaml); CI uses the same images as `services:`.
- The app's database setup is untouched. A test-only file (`tests/support/neon-local.mjs`) points the
  Neon driver at the proxy, inside the test server process and the test process only.
- `pnpm test:api` and `pnpm test:e2e` build into `.nuxt/test/` (not `.output`) and remove that build afterwards.
- The e2e tests drive the same built server in a real browser with [Playwright](https://playwright.dev),
  signed in as a throwaway Owner. Same setup as the API tests (the database, `.env.test`), plus once
  per machine `pnpm exec playwright install chromium`. Then `pnpm test:e2e` runs them, natively on
  Windows. Spec files are `tests/e2e/*.spec.ts`; read the header of `tests/e2e/fixtures.ts` before adding one.
  - `pnpm test:api` and `pnpm test:e2e` share the build, the database and the run lock, so two runs
    (yours, or another person's) queue behind each other, for up to 30 minutes.
  - A failed test leaves its trace in `test-results/`: `pnpm exec playwright show-trace <trace.zip>`.
    In CI the `e2e` job uploads `playwright-report/` and `test-results/` as the `playwright-report` artifact.
  - CI runs the e2e tests in the `mcr.microsoft.com/playwright:v<X.Y.Z>-noble` image
    (ADR-0004). The image tags and `@playwright/test` in `package.json` move together.
- The component run, `pnpm test:components`, mounts parts of the app in a real Chromium through Vitest's browser mode
  (ADR 0015) in each of the twelve variants of the story run, runs each test, then axe with the story run's rules. It takes
  no picture (ADR-0006). It takes the stories' place folder by folder, until Storybook goes (spec #769).
  - The config is `vitest.components.config.ts`, one project per variant; the variants are in
    `tests/components/support/variants.ts`, which the story run reads too. The setup (`tests/components/support/setup.ts`)
    loads the app's stylesheet and jest-dom's matchers, as `storybook/test` had them, and skips a test in a variant it
    does not run in.
  - `mount` of `tests/components/support/mount.ts` mounts a part as the story preview did: with vue-i18n, the Nuxt stubs
    of `tests/components/nuxt/` and the Look, the variant's theme, Dialect, Look, language and motion set on the page.
    Axe runs when the test has passed. A test that pins a language or a Look whatever the variant says so:
    `mount(part, { globals: { locale: "de" } })`.
  - A test file is `tests/components/<folder>/<name>.test.ts`. The tags of its `describe` (or of one test) say which
    variants it runs in, as a story's tags did: `frame:workspace` (or `frame:broadcast`, `frame:showcase`) for a frame,
    which also sets the frame's Dialect, and `look:minimal` for a part the Minimal Look changes (`runsIn`). In a variant it
    does not run in, a test reports skipped.
  - It runs where the story run runs, with the same Chromium; in CI the `components` job runs it in the pinned image.
  - One test file in one variant: `pnpm test:components --project workspace-light tests/components/tokens/colors.test.ts`.
- The story run, `pnpm test:stories`, renders the stories in Storybook in each of twelve variants, runs their play
  functions and runs axe on them. It takes no picture: the maintainer checks the look on staging (ADR-0006). The variants are in
  `tests/components/support/variants.ts`: light and dark for each of the three Dialects, `browser-prefers-reduced`, which
  emulates the browser's own preference for reduced motion, so `withMotion("full")` skips its step there and says why
  under it, `german`, which runs the frame stories only, in German (#549), and four for the Minimal Look (spec #653),
  light and dark for the Workspace and Broadcast. A story with no play function is rendered and checked by axe.
  - A frame story, a whole page as a frame of the handoff draws it, declares its Dialect in its meta with the literal
    tag `tags: ["frame:workspace"]` (or `frame:broadcast`, `frame:showcase`; Storybook reads tags without running the
    file, so a tag built by a call is not seen). It runs in that Dialect's light and dark, in `browser-prefers-reduced`
    and in `german` only. A Broadcast or Showcase frame also sets `globals: { dialect: "broadcast" }` (or
    `"showcase"`), so the reduced-motion run and the German run render it in its own Dialect. Any other story runs in
    the seven English variants, since axe's contrast check depends on the theme and the Dialect (`runsIn`).
  - A story of a component the Minimal Look changes declares the literal tag `look:minimal` as well (in its meta, or on
    one story), and then also runs in the Minimal variants: a frame in its own Dialect's two, any other story in all
    four. A Showcase page stays Kawaii, so no Showcase frame carries the tag. A story that shows one Look whatever the
    variant sets `globals: { look: "minimal" }` (or `"kawaii"`).
  - A frame's play function looks for words in the story's language: `t("common.close")` of
    `tests/components/support/words.ts`, not "Close", and `inLanguage({ en, de })` for a date or a number in the language's form.
  - It runs on a bare machine, natively on Windows, with the Chromium of `pnpm exec playwright install chromium`; it needs
    no database, no `.env` and no container. In CI the `stories` job runs it in the pinned image, whose browsers are
    installed there.
  - One story file in one variant: `pnpm test:stories --project workspace-light stories/<folder>/<name>.stories.ts`.
- The one flow automation cannot cover is signing in with Discord or Twitch.

## Deployment

Only `main`, `staging` and `next` build on Vercel ([`vercel.json`](vercel.json), ADR-0005). A push to any
other branch creates no deployment, and a pull request into `staging` or `next` gets no preview: a ticket is
checked on staging, or a 2.0 ticket on next, after its merge.

The path to production (ADR-0007, ADR-0013): a fix goes from `staging` into `staging`, then by the Release PR into
`main`. 2.0 grows on `next`: its tickets go from `next` into `next`, `staging` is merged into `next` regularly, and at
2.0's Release `next` goes into `staging` by PR. `next` is a second staging build, with the dev sign-in, Storybook and
the staging branding.

| Branch    | Served at                                                  | Database                                                 |
| --------- | ---------------------------------------------------------- | -------------------------------------------------------- |
| `staging` | https://staging.winnies.christried.me, behind Vercel login | Neon `staging` branch, database `winnies_staging`        |
| `next`    | https://next.winnies.christried.me, behind Vercel login    | Neon `next` branch, database `winnies_staging`           |
| `main`    | https://winnies.christried.me                              | Neon `production` branch, the project's primary database |

The Vercel build command is `pnpm db:migrate && pnpm build`: each deploy first applies the committed
migrations in `server/db/migrations/` to that environment's `DATABASE_URL`. drizzle-kit runs all pending
migrations in one transaction. If one fails, nothing is applied, the build fails, and the previous
deployment keeps serving. Fix forward with a new migration; never edit a migration that has already run
on staging.

A non-production Vercel build (`VERCEL_ENV` `preview` or `development`, which in practice is the `staging`
and `next` deployments) also runs `storybook build` inside `nuxt build` and serves the result at `/storybook/`; `nuxt.config.ts`
does it and `buildsStorybook` in [`stage.ts`](stage.ts) decides. A production build never does, and the build command
above is unchanged.

A build or a local command that fails with `Cannot find module '<name>'`, although the lockfile lists the package and
`pnpm install --frozen-lockfile` answers "Already up to date", has a stale `node_modules` (#342). It predates the package
becoming a regular dependency: pnpm keeps a package it once skipped in `node_modules/.modules.yaml` and never installs it
into that folder again. Vercel's build cache for `staging` can hold such a folder, and so can a long-lived local checkout;
CI and a fresh worktree install cleanly. On Vercel, redeploy the commit with "Use existing Build Cache" switched off, so the
clean install becomes the new cache. Locally, delete `node_modules` and run `pnpm install --frozen-lockfile`.

## License

Source-available, all rights reserved — see [LICENSE.md](LICENSE.md). Contributions are
welcome; reuse needs permission.
