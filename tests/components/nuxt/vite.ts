// The part of the Nuxt app that the component tests (and Storybook, until #818) reproduce so the app's own components
// render without it (#307): the Vue plugin, the auto-imports, the components in templates, the aliases `app/` uses and
// the `import.meta` flags. Nothing here boots Nuxt or any of its modules: the app's plugins would run, and the theme
// plugin would overwrite the variant's `data-theme` (#264). Only this file touches the disk, and only when Vite calls it.
import type { UserConfig } from "vite";
import path from "node:path";
import vue from "@vitejs/plugin-vue";
import Unimport from "unimport/unplugin";
import { componentsPlugin } from "./components.ts";
import { importMetaPlugin } from "./import-meta.ts";
import { importsOptions } from "./imports.ts";

/**
 * A Vite config to merge into the component tests' (or Storybook's).
 *
 * @param root the repository root
 * @returns the plugins and the aliases
 */
export function nuxtConfig(root: string): UserConfig {
  const at = (dir: string) => path.join(root, dir).replaceAll("\\", "/");
  return {
    plugins: [
      importMetaPlugin(root),
      vue(),
      // `enforce: "post"`: both see the compiled SFC.
      Unimport.vite(importsOptions(root)),
      componentsPlugin(root),
    ],
    // `plugin-vue` compiles a `.vue` file's TypeScript with the tsconfig nearest to the file, which for app/ is the root
    // one: it only references `.nuxt/tsconfig.*.json`, and the `components` and `stories` jobs run no `nuxt prepare`.
    // Named here, as the Vitest configs name it for the tests' own `.ts` files. Vite passes the `oxc` object on to the transform, which
    // takes a `tsconfig`; its type for the option leaves it out.
    oxc: {
      tsconfig: path.join(root, "tests/components/tsconfig.json"),
    } as UserConfig["oxc"],
    resolve: {
      alias: [
        { find: /^~\//, replacement: `${at("app")}/` },
        { find: /^~~\//, replacement: `${at("")}/` },
        { find: /^#shared\//, replacement: `${at("shared")}/` },
        {
          find: /^#components$/,
          replacement: at("tests/components/nuxt/components-module.ts"),
        },
      ],
    },
  };
}
