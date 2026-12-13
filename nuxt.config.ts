import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { addServerHandler, createResolver, defineNuxtModule } from "nuxt/kit";
import { ICONS } from "./app/utils/icons";
import de from "./i18n/locales/de.json";
import en from "./i18n/locales/en.json";
import pkg from "./package.json";
import env from "./server/utils/env";
import { DEFAULT_LANGUAGE } from "./shared/constants";
import { describeMessageGaps, messageGaps } from "./shared/utils/message-gaps";
import { LANDING_CARD_PATHS, PREVIEW_CARD_SIZE } from "./shared/utils/preview-card";
import { SECTION_ARRIVAL_SCRIPT } from "./shared/utils/section-arrival";
import { MATCH_SYSTEM_SCRIPT, SCRIPTS_RUN_SCRIPT } from "./shared/utils/theme";
import { buildsStorybook, carriesDevSignIn, DEV_SIGN_IN_ROUTE, isStagingBuild, stageBranding, STORYBOOK_ROUTE } from "./stage";

// Storybook's default output: already in .gitignore and in eslint's ignores
const STORYBOOK_DIR = "storybook-static";

// Fixed when the build starts. appConfig, not runtimeConfig: no run-time variable can change it (ADR-0005).
const brand = stageBranding(isStagingBuild());

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: [
    "@nuxt/eslint",
    "@nuxt/icon",
    "@pinia/nuxt",
    "@nuxt/content",
    // The Preview Cards (#189, spec #456): nuxt-og-image renders the templates in app/components/OgImage/ with Takumi,
    // and reads their fonts from @nuxt/fonts only.
    "@nuxt/fonts",
    "nuxt-og-image",
    "@nuxtjs/i18n",
    // The completeness check (spec #483): a build stops when a message key, a named value or a plural form is in one
    // message file and not the other. `shared/utils/message-gaps.test.ts` says the same without a build.
    defineNuxtModule({
      meta: { name: "message-gaps" },
      setup(_options, nuxt) {
        if (nuxt.options.dev || nuxt.options._prepare) {
          return;
        }
        const gaps = messageGaps({ en, de });
        if (gaps.length > 0) {
          throw new Error(`The message files disagree:\n${describeMessageGaps(gaps)}`);
        }
      },
    }),
    // The dev sign-in (server/dev/sign-in.ts) is registered only in the builds stage.ts names: the dev
    // server and the staging build. tests/build/dev-sign-in.test.ts checks no production build carries it.
    defineNuxtModule({
      meta: { name: "dev-sign-in" },
      setup(_options, nuxt) {
        if (!carriesDevSignIn(nuxt.options.dev)) {
          return;
        }
        addServerHandler({
          route: DEV_SIGN_IN_ROUTE,
          method: "get",
          handler: createResolver(import.meta.url).resolve("./server/dev/sign-in"),
        });
      },
    }),
    // Storybook is built and served at /storybook only in the builds stage.ts names: every non-production
    // Vercel build (#298). It runs inside this build so vercel.json's build command and package.json stay as
    // they are. tests/build/storybook.test.ts checks no production build carries it.
    defineNuxtModule({
      meta: { name: "storybook-on-stage" },
      setup(_options, nuxt) {
        // `nuxt prepare` is Vercel's postinstall, with the same VERCEL_ENV as the build: without the guard
        // Storybook would be built at install time. Not "storybook-static exists": CI builds that for production too.
        if (nuxt.options.dev || nuxt.options._prepare || !buildsStorybook()) {
          return;
        }
        // One command string with a shell, so pnpm.cmd resolves on Windows; it is a constant. A failed Storybook
        // build fails this build: staging without Storybook must not look like a green deploy.
        const built = spawnSync(`pnpm exec storybook build --output-dir ${STORYBOOK_DIR}`, {
          cwd: nuxt.options.rootDir,
          stdio: "inherit",
          shell: true,
        });
        if (built.error || built.status !== 0) {
          throw new Error(`storybook build failed (${built.error?.message ?? `exit code ${built.status}`})`);
        }
        // fallthrough, so Nitro's Vercel preset adds no year-long immutable cache rule for the whole of
        // /storybook: index.html, iframe.html and index.json are not content-hashed. maxAge 0 for the same reason.
        nuxt.options.nitro.publicAssets ||= [];
        nuxt.options.nitro.publicAssets.push({
          dir: resolve(nuxt.options.rootDir, STORYBOOK_DIR),
          baseURL: STORYBOOK_ROUTE,
          maxAge: 0,
          fallthrough: true,
        });
        // Storybook's assets are relative, so the bare path only works when it ends on STORYBOOK_ROUTE/. A Nitro
        // routeRules redirect would match both forms and loop on the node preset (Nitro's router ignores a
        // trailing slash), so the rule goes into Vercel's routes, anchored to the bare path.
        // Typed as the cache-header route of Nitro's VercelBuildConfigV3, which has no redirect member.
        const redirect = {
          src: `^${STORYBOOK_ROUTE}$`,
          status: 308,
          headers: { Location: `${STORYBOOK_ROUTE}/` },
        } as unknown as { src: string; headers: { "cache-control": string }; continue: boolean };
        nuxt.options.nitro.vercel = {
          ...nuxt.options.nitro.vercel,
          config: {
            version: 3,
            routes: [redirect],
          },
        };
      },
    }),
  ],
  eslint: {
    config: {
      // Let @antfu/eslint-config own the general rules and all formatting.
      // This module contributes only the Nuxt-aware parts (auto-import globals,
      // file conventions), so the two configs do not overlap.
      standalone: false,
    },
  },
  // English and German (spec #483, ADR 0008). No address carries a language, and the module's own detection and cookie
  // are off: the Preference decides and tells the module (`app/plugins/preference.ts`). One message file per language
  // in `i18n/locales/`; English is the fallback (`i18n/i18n.config.ts`).
  i18n: {
    strategy: "no_prefix",
    defaultLocale: DEFAULT_LANGUAGE,
    detectBrowserLanguage: false,
    locales: [
      { code: "en", language: "en", file: "en.json" },
      { code: "de", language: "de", file: "de.json" },
    ],
  },
  icon: {
    mode: "svg", // inline SVG required for currentColor
    // Every tabler icon `UiTablerIcon` may draw ships in the client bundle (#568): one first drawn in the browser, such
    // as System's monitor in the cog, never fetches its SVG. And no fallback to the public Iconify API: a visitor's
    // browser, or the server, never asks a third party for an icon.
    clientBundle: {
      icons: Object.values(ICONS),
    },
    fallbackToApi: false,
  },
  // The Preview Cards' fonts, all from the app's own files (app/assets/fonts): Mochiy Pop One, and for a Winnie's name
  // on the Shared View's card (#471) Noto Sans JP for the CJK characters Mochiy's file lacks and Twemoji for emoji.
  // Twemoji is a COLR (v0) font, whose colour glyphs Takumi draws; it draws Noto Color Emoji's COLRv1 glyphs as
  // nothing. The app keeps loading its fonts through fonts.css: no provider but the local one is on, so @nuxt/fonts
  // fetches nothing, at build time or on request. `global` is how @nuxt/fonts hands a family to nuxt-og-image: it puts
  // one @font-face per family on every page, and no stylesheet of the app names the two fallbacks, so with no preload
  // a browser never downloads them. Each is one file without a unicode-range, so nuxt-og-image needs no download of
  // its own for them either.
  fonts: {
    providers: {
      adobe: false,
      bunny: false,
      fontshare: false,
      fontsource: false,
      google: false,
      googleicons: false,
      npm: false,
    },
    local: {
      dirs: ["app/assets/fonts"],
    },
    families: [
      {
        name: "Mochiy Pop One",
        provider: "local",
        weights: [400],
        global: true,
      },
      {
        name: "Noto Sans JP",
        provider: "local",
        weights: [400],
        global: true,
        preload: false,
      },
      {
        name: "Twemoji",
        provider: "local",
        weights: [400],
        global: true,
        preload: false,
      },
    ],
  },
  ogImage: {
    // Emoji come from the colour emoji font: the module's own emoji pictures would be fetched from the Iconify API
    // while a card renders.
    defaults: { ...PREVIEW_CARD_SIZE, emojis: false },
  },
  // The cards' absolute addresses. Built from the variable the app already has: no variable of its own.
  site: { url: env.NUXT_PUBLIC_APP_URL },
  nitro: {
    // The Discord module posts to Discord's own hosts only (#623), and the Claude client asks Anthropic's API only (#712):
    // no shipped build has a stand-in for either. The test build alone replaces these with its stand-ins' origins
    // (`tests/support/test-build.ts`).
    replace: {
      "import.meta.discordStandIn": "undefined",
      "import.meta.claudeStandIn": "undefined",
    },
    // The Landing's card in each language (#641), and only the cards: "/" is the Landing or the Workspace by session, so
    // the page is not prerendered. The files are served as they are, with nuxt-og-image's year-long immutable cache.
    prerender: {
      routes: [...LANDING_CARD_PATHS],
    },
  },
  appConfig: { brand },
  runtimeConfig: {
    public: {
      // Overridden at runtime by NUXT_PUBLIC_APP_URL.
      appUrl: "http://localhost:3000",
      appVersion: pkg.version,
    },
  },

  css: ["~/assets/css/main.css"],
  vite: {
    plugins: [
      tailwindcss(),
    ],
    // An external under <root>/shared/ that rolldown reaches first through a relative specifier is written
    // relative to a base two levels too deep, and Nitro can't resolve it. Absolute is what every green
    // build has (#246).
    $server: {
      build: {
        rolldownOptions: { makeAbsoluteExternalsRelative: false },
      },
    },
  },
  app: {
    head: {
      // <html lang> is the Preference's: `app/plugins/preference.ts` writes it with the theme.
      // One still favicon on every page, staging's a tinted copy (#556): no page sets its own.
      link: [
        { rel: "icon", type: "image/svg+xml", href: brand.favicon },
      ],
      // Before the stylesheets and the module script, so Match system is resolved before the first paint, and a pose
      // that waits for the scripts (the Landing's wordmark) holds from the first paint. Before the body, so the browser
      // never jumps to the section of the address the page loads (#639).
      script: [
        { innerHTML: MATCH_SYSTEM_SCRIPT, tagPriority: "critical", tagPosition: "head" },
        { innerHTML: SCRIPTS_RUN_SCRIPT, tagPriority: "critical", tagPosition: "head" },
        { innerHTML: SECTION_ARRIVAL_SCRIPT, tagPriority: "critical", tagPosition: "head" },
      ],
    },
  },

});
