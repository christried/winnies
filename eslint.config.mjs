// @ts-check
import antfu from "@antfu/eslint-config";
import betterTailwindcss from "eslint-plugin-better-tailwindcss";
import withNuxt from "./.nuxt/eslint.config.mjs";

// A doc block must earn its place: no type tags (TypeScript already has them),
// no restating the name, no empty shells.
const jsdocQuality = {
  // Fixers left on: these scaffold the tag, then the -description rules below
  // make you fill it in. `pnpm lint:fix` writes the placeholders.
  "jsdoc/require-param": "error",
  // require-param's fixer is on by default; require-returns' is not.
  "jsdoc/require-returns": [
    "error",
    { enableFixer: true },
  ],

  "jsdoc/require-param-description": "error",
  "jsdoc/require-returns-description": "error",
  // A block of bare @param/@returns tags says nothing the signature does not.
  "jsdoc/require-description": "error",
  "jsdoc/no-types": "error",
  "jsdoc/informative-docs": "error",
  "jsdoc/no-blank-blocks": "error",
};

// antfu ships these, but only for TS files. Repeated here for .vue.
const jsdocCorrectness = {
  "jsdoc/check-alignment": "error",
  "jsdoc/check-param-names": "error",
  "jsdoc/check-property-names": "error",
  "jsdoc/check-types": "error",
  "jsdoc/empty-tags": "error",
  "jsdoc/multiline-blocks": "error",
  "jsdoc/no-multi-asterisks": "error",
  "jsdoc/require-param-name": "error",
  "jsdoc/require-property-description": "error",
  "jsdoc/require-property-name": "error",
  "jsdoc/require-returns-check": "error",
  "jsdoc/require-yields-check": "error",
};

// "A text button is UiButton, an icon-only one UiIconButton" (CODING_STANDARDS.md § Design): the UI components are the only
// place a bare <button> or <input> belongs. Each entry is one restriction, so a file's override can drop just one of them.
const bareButton = {
  element: "button",
  message: "A text button is UiButton, an icon-only one UiIconButton (CODING_STANDARDS.md § Design). A bare <button> belongs in app/components/ui/ only.",
};
const bareInput = {
  element: "input",
  message: "A text field is UiTextInput, a name edited in place UiInlineEdit, a toggle UiSwitch (CODING_STANDARDS.md § Design). A bare <input> belongs in app/components/ui/ only.",
};

// A read of `iterations`: `a.effect.getComputedTiming().iterations`, `t["iterations"]`, `const { iterations } = t`. Not an
// options object (`{ iterations: 2 }`), which is how a loop is made, not read (#355, #361). Restricted in the stories and in
// the component tests alike.
const iterationsRead = {
  selector: "MemberExpression[computed=false] > Identifier.property[name=\"iterations\"], MemberExpression[computed=true] > Literal.property[value=\"iterations\"], ObjectPattern > Property[key.name=\"iterations\"], ObjectPattern > Property[key.value=\"iterations\"]",
  message: "Do not read `iterations` in a story or a component test: an infinite animation can be paused, and a paused one is not moving (#355). Ask `runningLoops` or `isLoop` of tests/components/support/motion-play.ts.",
};

export default withNuxt(
  antfu({
    vue: true,
    typescript: true,

    stylistic: {
      semi: true,
      quotes: "double",
    },

    formatters: {
      css: true,
      html: true,
      markdown: "prettier",
    },
    rules: {
      "unicorn/filename-case": [
        "error",
        { case: "kebabCase" },
      ],

      "vue/max-attributes-per-line": [
        "error",
        {
          singleline: { max: 2 },
          multiline: { max: 1 },
        },
      ],

      "node/no-process-env": "error",

      // A test that branches asserts nothing on some of its rows: Before R0's review found a `describe.each` whose
      // tests returned early for three of four Winnies (#251).
      "test/no-conditional-in-test": "error",
      "test/no-conditional-expect": "error",
    },

    ignores: [
      "design/**",
      // Exported design-tool output, kept as reference, not maintained source.
      "docs/design_handoff_winnies/**",
      // Agent-written research notes, read once, not maintained.
      "docs/research/**",
      ".nuxt/**",
      ".output/**",
      // The static Storybook build (`pnpm build-storybook`): generated, never committed.
      "storybook-static/**",
      "**/migrations/**",
      ".pnpm-store/**",
      // Claude Code's own folder.
      ".claude/**",
      // Verbatim copies of the handoff: Prettier must not reformat them.
      "app/assets/css/winnies-tokens.css",
      "app/assets/fonts/fonts.css",
    ],
  }),
  {
    // Test harness: it reports to the console, and tests/support/env.ts is the only place that reads the
    // environment (the Playwright config only asks whether it runs in CI, the story and component configs which
    // Chromium to start).
    name: "tests",
    files: [
      "tests/**",
      "playwright.config.ts",
      "vitest.storybook.config.ts",
      "vitest.components.config.ts",
    ],
    rules: {
      "no-console": "off",
      "node/no-process-env": "off",
    },
  },
  {
    // Stories (`.storybook/main.ts` picks up `../stories/**/*.stories.ts`). `no-restricted-syntax` is ONE rule: antfu sets it
    // for every file, and the options of a later block replace its list instead of adding to it. So the two selectors antfu
    // ships are restated here, and every restriction on stories goes into this array, never into a second block
    // (#361's `iterations` selector is here).
    name: "stories",
    files: ["stories/**/*.stories.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        "TSEnumDeclaration[const=true]",
        "TSExportAssignment",
        {
          // Any "!test" string in a story file: a tag in the meta or in one story, a const the tag is read from, a template
          // literal. A story kept off needs a ticket.
          selector: ":matches(Literal[value=\"!test\"], TemplateElement[value.cooked=\"!test\"])",
          message: "A story kept off needs a ticket, not a \"!test\" tag: fix the story, or open the ticket.",
        },
        iterationsRead,
      ],
    },
  },
  {
    // The component tests (`vitest.components.config.ts`), which take over from the stories (ADR 0015). The same one
    // `no-restricted-syntax` as the stories' block, for the same reason. A test kept off needs a ticket, as a story did: no
    // `it.skip` or `describe.skip`. Which variants a test runs in is its tags' business (tests/components/support/variants.ts).
    name: "component-tests",
    files: ["tests/components/**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        "TSEnumDeclaration[const=true]",
        "TSExportAssignment",
        iterationsRead,
      ],
      "test/no-disabled-tests": "error",
      // A file's one top-level `describe` names the part as its story's title did ("Preview Card/Shared View").
      "test/prefer-lowercase-title": [
        "error",
        { ignoreTopLevelDescribe: true },
      ],
    },
  },
  {
    name: "better-tailwindcss",
    files: ["**/*.vue"],
    plugins: { "better-tailwindcss": betterTailwindcss },
    settings: {
      "better-tailwindcss": {
        entryPoint: "app/assets/css/main.css",
      },
    },
    rules: {
      "better-tailwindcss/enforce-consistent-class-order": "error",
      // Refuses a class the Tailwind entry doesn't define, so no class of the removed look survives.
      "better-tailwindcss/no-unknown-classes": "error",
    },
  },
  {
    // Every Vue file of the app outside the UI components: components, and the pages and layouts too, which are components
    // Nuxt routes to or wraps a page in. The rule reads templates only, so a story's `template:` string is not covered.
    name: "bare-controls",
    files: ["app/**/*.vue"],
    ignores: ["app/components/ui/**"],
    rules: {
      "vue/no-restricted-html-elements": ["error", bareButton, bareInput],
    },
  },
  {
    // "Every word a person reads or hears comes from the message files" (CODING_STANDARDS.md § Copy, spec #483, #549): a
    // template's text and its text attributes, the app's own components' `label`, `hint`, `tooltip` and `subject`
    // included, are a `$t(...)`. Allowed bare: punctuation and symbols (the rule's own list plus the app's), digits (a
    // sample's time, a numeral), and the wordmark's "winnies", which is a name in every language. It cannot see strings in
    // `<script>` or in a `.ts` text module: the message files' completeness check (`shared/utils/message-gaps.ts`) and
    // the review guard those. Left out: the Preview Cards (`OgImage/`), whose Landing card is English by design and whose
    // Shared View card takes its words from `sharedCardLook` in its Owner's language (#611), and a Gone Overlay.
    name: "no-bare-strings",
    files: ["app/**/*.vue"],
    ignores: [
      "app/components/OgImage/**",
      // A Gone Overlay has no Owner whose language it could speak, so it speaks English (spec #483).
      "app/components/overlay/overlay-gone.vue",
    ],
    rules: {
      "vue/no-bare-strings-in-template": [
        "error",
        {
          allowlist: [
            "(",
            ")",
            ",",
            ".",
            "&",
            "+",
            "-",
            "=",
            "*",
            "/",
            "#",
            "%",
            "!",
            "?",
            ":",
            "[",
            "]",
            "{",
            "}",
            "<",
            ">",
            "·",
            "•",
            "‐",
            "–",
            "—",
            "−",
            "|",
            "×",
            "★",
            "✿",
            "…",
            "winnies",
            "/\\d/",
          ],
          attributes: {
            "/.+/": [
              "title",
              "aria-label",
              "aria-placeholder",
              "aria-roledescription",
              "aria-valuetext",
              "label",
              "hint",
              "tooltip",
              "subject",
              "placeholder",
            ],
            "img": ["alt"],
          },
        },
      ],
    },
  },
  {
    // The Preview Cards' templates (#470): nuxt-og-image finds them in `components/OgImage/` and names a card by the
    // part of its component name after that folder's, so the folder keeps the module's name.
    name: "og-image-templates",
    files: ["app/components/OgImage/**"],
    rules: {
      "unicorn/filename-case": "off",
    },
  },
  {

    name: "jsdoc-public-api",
    files: [
      "app/utils/**/*.ts",
      "app/composables/**/*.ts",
      "server/utils/**/*.ts",
      "server/db/**/*.ts",
      "shared/**/*.ts",
    ],
    rules: {
      "jsdoc/require-jsdoc": [
        "error",
        {
          enableFixer: true,
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            ArrowFunctionExpression: true,
            FunctionExpression: true,
          },
          contexts: ["TSTypeAliasDeclaration", "TSInterfaceDeclaration"],
        },
      ],
      ...jsdocQuality,
    },
  },
  {
    name: "jsdoc-vue-props",
    files: ["**/*.vue"],
    rules: {
      "jsdoc/require-jsdoc": [
        "error",
        {
          enableFixer: true,
          contexts: ["TSPropertySignature"],
        },
      ],
      ...jsdocQuality,
      ...jsdocCorrectness,
    },
  },
);
